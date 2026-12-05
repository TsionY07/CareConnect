const { pool } = require('../config/db')

async function listProviders(search = '') {
  const searchTerms = search.trim().toLowerCase().split(/\s+/).filter(Boolean).slice(0, 8)
  const result = await pool.query(
    `SELECT pr.user_id AS id, pr.display_name AS "displayName",
      pr.specialty, pr.location, pr.bio
     FROM providers pr
     JOIN users u ON u.id = pr.user_id
     WHERE pr.status = 'active' AND u.status = 'active'
       AND NOT EXISTS (
         SELECT 1 FROM unnest($1::text[]) AS term
         WHERE concat_ws(' ', pr.display_name, pr.specialty, pr.location, pr.bio)
           NOT ILIKE '%' || term || '%'
       )
     ORDER BY pr.display_name`,
    [searchTerms],
  )
  return result.rows
}

async function listAvailability(providerId, startsAt, endsAt) {
  const dayStart = new Date(startsAt)
  const dayEnd = new Date(endsAt)
  if (
    Number.isNaN(dayStart.getTime()) || Number.isNaN(dayEnd.getTime()) ||
    dayEnd <= dayStart || dayEnd.getTime() - dayStart.getTime() > 25 * 60 * 60 * 1000
  ) {
    const error = new Error('Choose a valid date.')
    error.status = 400
    throw error
  }
  const result = await pool.query(
    `SELECT id, starts_at, ends_at, slot_minutes
     FROM provider_availability
     WHERE provider_id = $1 AND starts_at < $3 AND ends_at > $2
     ORDER BY starts_at`,
    [providerId, dayStart.toISOString(), dayEnd.toISOString()],
  )
  const booked = await pool.query(
    `SELECT starts_at, ends_at FROM appointments
     WHERE provider_id = $1 AND status IN ('pending', 'confirmed')
       AND starts_at < $3 AND ends_at > $2`,
    [providerId, dayStart.toISOString(), dayEnd.toISOString()],
  )
  const busy = booked.rows.map((row) => [new Date(row.starts_at).getTime(), new Date(row.ends_at).getTime()])
  const now = Date.now()
  const slots = []
  for (const window of result.rows) {
    const windowStart = new Date(window.starts_at).getTime()
    const windowEnd = new Date(window.ends_at).getTime()
    const duration = Number(window.slot_minutes) * 60_000
    for (let startsAt = windowStart; startsAt + duration <= windowEnd; startsAt += duration) {
      const endsAt = startsAt + duration
      if (startsAt > now && !busy.some(([busyStart, busyEnd]) => startsAt < busyEnd && endsAt > busyStart)) {
        slots.push({
          availabilityId: window.id,
          startsAt: new Date(startsAt).toISOString(),
          endsAt: new Date(endsAt).toISOString(),
        })
      }
    }
  }
  return slots
}

async function addAvailability(providerId, { startsAt, endsAt, slotMinutes }) {
  const hasTimezone = (value) => typeof value === 'string' && /(?:Z|[+-]\d{2}:\d{2})$/i.test(value)
  const start = new Date(startsAt)
  const end = new Date(endsAt)
  if (
    !hasTimezone(startsAt) || !hasTimezone(endsAt) ||
    Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) ||
    end <= start || start <= new Date() ||
    !Number.isInteger(slotMinutes) || slotMinutes < 10 || slotMinutes > 120
  ) {
    const error = new Error('Enter a future availability window and a slot duration from 10 to 120 minutes.')
    error.status = 400
    throw error
  }
  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    await client.query('SELECT pg_advisory_xact_lock(hashtext($1))', [providerId])
    const overlap = await client.query(
      `SELECT 1 FROM provider_availability
       WHERE provider_id = $1 AND starts_at < $3 AND ends_at > $2 LIMIT 1`,
      [providerId, start.toISOString(), end.toISOString()],
    )
    if (overlap.rowCount) {
      const error = new Error('This availability window overlaps an existing one.')
      error.status = 409
      throw error
    }
    const result = await client.query(
      `INSERT INTO provider_availability (provider_id, starts_at, ends_at, slot_minutes)
       VALUES ($1, $2, $3, $4) RETURNING id, starts_at AS "startsAt", ends_at AS "endsAt", slot_minutes AS "slotMinutes"`,
      [providerId, start.toISOString(), end.toISOString(), slotMinutes],
    )
    await client.query('COMMIT')
    return result.rows[0]
  } catch (error) {
    await client.query('ROLLBACK')
    throw error
  } finally {
    client.release()
  }
}

module.exports = { addAvailability, listAvailability, listProviders }