const path = require('node:path')
require('dotenv').config({ path: path.resolve(__dirname, '../../.env') })

const bcrypt = require('bcrypt')
const { pool } = require('../config/db')

const demoProviders = [
  { email: 'hana.bekele@careconnect.test', legacyEmail: 'maya.chen@careconnect.test', displayName: 'Dr. Hana Bekele', specialty: 'Family medicine', location: 'Bole, Addis Ababa', bio: 'Family medicine and preventive care for the community.' },
  { email: 'dawit.tesfaye@careconnect.test', legacyEmail: 'james.patel@careconnect.test', displayName: 'Dr. Dawit Tesfaye', specialty: 'Cardiology', location: 'Kazanchis, Addis Ababa', bio: 'Heart health, prevention, and ongoing cardiac care.' },
  { email: 'selamawit.mekonnen@careconnect.test', legacyEmail: 'sofia.okafor@careconnect.test', displayName: 'Dr. Selamawit Mekonnen', specialty: 'Dermatology', location: 'Lideta, Addis Ababa', bio: 'Medical dermatology and practical skin-health guidance.' },
]
const demoAdmin = { email: 'admin@careconnect.test' }

async function seedDemo() {
  if (process.env.NODE_ENV === 'production') {
    throw new Error('Demo accounts cannot be seeded in production.')
  }
  const demoPassword = process.env.DEMO_PASSWORD
  if (!demoPassword || demoPassword.length < 12) {
    throw new Error('Set a private DEMO_PASSWORD of at least 12 characters in server/.env before seeding.')
  }
  const passwordHash = await bcrypt.hash(demoPassword, 12)
  await pool.query(
    `INSERT INTO users (email, password_hash, role)
     VALUES ($1, $2, 'admin')
     ON CONFLICT (email) DO UPDATE SET password_hash = EXCLUDED.password_hash, role = 'admin'`,
    [demoAdmin.email, passwordHash],
  )
  for (const provider of demoProviders) {
    let user = await pool.query(
      `UPDATE users SET email = $1, password_hash = $2, role = 'provider'
       WHERE email = $3 RETURNING id`,
      [provider.email, passwordHash, provider.legacyEmail],
    )
    if (!user.rowCount) {
      user = await pool.query(
      `INSERT INTO users (email, password_hash, role)
       VALUES ($1, $2, 'provider')
       ON CONFLICT (email) DO UPDATE SET password_hash = EXCLUDED.password_hash, role = 'provider'
       RETURNING id`,
      [provider.email, passwordHash],
      )
    }
    const providerId = user.rows[0].id
    await pool.query(
      `INSERT INTO providers (user_id, display_name, specialty, location, bio)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (user_id) DO UPDATE SET display_name = EXCLUDED.display_name,
         specialty = EXCLUDED.specialty, location = EXCLUDED.location, bio = EXCLUDED.bio`,
      [providerId, provider.displayName, provider.specialty, provider.location, provider.bio],
    )
    const existing = await pool.query(
      'SELECT 1 FROM provider_availability WHERE provider_id = $1 AND ends_at > NOW() LIMIT 1',
      [providerId],
    )
    if (!existing.rowCount) {
      const addisDate = new Intl.DateTimeFormat('en-CA-u-ca-gregory', {
        timeZone: 'Africa/Addis_Ababa',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
      }).format(new Date())
      const firstDay = new Date(`${addisDate}T12:00:00Z`)
      if (new Date(`${addisDate}T09:00:00+03:00`) <= new Date()) firstDay.setUTCDate(firstDay.getUTCDate() + 1)
      for (let day = 0; day < 14; day += 1) {
        const startsAt = new Date(firstDay)
        startsAt.setUTCDate(startsAt.getUTCDate() + day)
        const date = startsAt.toISOString().slice(0, 10)
        const weekday = new Date(`${date}T12:00:00+03:00`).getUTCDay()
        if (weekday === 0 || weekday === 6) continue
        const opensAt = new Date(`${date}T09:00:00+03:00`)
        const closesAt = new Date(`${date}T17:00:00+03:00`)
        await pool.query(
          `INSERT INTO provider_availability (provider_id, starts_at, ends_at, slot_minutes)
           VALUES ($1, $2, $3, 30)`,
          [providerId, opensAt.toISOString(), closesAt.toISOString()],
        )
      }
    }
  }
  console.log('Demo users seeded with the private local DEMO_PASSWORD.')
}

seedDemo()
  .catch((error) => {
    console.error('Demo seed failed:', error.message)
    process.exitCode = 1
  })
  .finally(() => pool.end())