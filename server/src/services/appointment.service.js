const { randomBytes } = require('node:crypto')
const { pool } = require('../config/db')

function badRequest(message) {
	const error = new Error(message)
	error.status = 400
	return error
}

async function assertSlot(client, providerId, startsAt, endsAt, ignoreAppointmentId) {
	const slotStart = new Date(startsAt)
	const slotEnd = new Date(endsAt)
	if (Number.isNaN(slotStart.getTime()) || Number.isNaN(slotEnd.getTime()) || slotEnd <= slotStart || slotStart <= new Date()) {
		throw badRequest('Choose a valid future appointment time.')
	}
	const availability = await client.query(
		`SELECT id, starts_at, ends_at, slot_minutes FROM provider_availability
		 WHERE provider_id = $1 AND starts_at <= $2 AND ends_at >= $3
		 ORDER BY starts_at LIMIT 1`,
		[providerId, slotStart.toISOString(), slotEnd.toISOString()],
	)
	const window = availability.rows[0]
	if (!window) throw badRequest('That time is no longer available.')
	const durationMs = Number(window.slot_minutes) * 60_000
	const offsetMs = slotStart.getTime() - new Date(window.starts_at).getTime()
	if (slotEnd.getTime() - slotStart.getTime() !== durationMs || offsetMs % durationMs !== 0) {
		throw badRequest('Choose one of the listed appointment times.')
	}
	const conflict = await client.query(
		`SELECT 1 FROM appointments
		 WHERE provider_id = $1 AND status IN ('pending', 'confirmed')
			 AND starts_at < $3 AND ends_at > $2
			 AND ($4::uuid IS NULL OR id <> $4::uuid)
		 LIMIT 1`,
		[providerId, slotStart.toISOString(), slotEnd.toISOString(), ignoreAppointmentId || null],
	)
	if (conflict.rowCount) throw badRequest('That time was just booked. Please choose another slot.')
	return { availabilityId: window.id, startsAt: slotStart.toISOString(), endsAt: slotEnd.toISOString() }
}

async function listAppointments(user) {
	const condition = user.role === 'patient' ? 'a.patient_id = $1'
		: user.role === 'provider' ? 'a.provider_id = $1'
			: user.role === 'admin' ? 'TRUE' : 'FALSE'
	const values = user.role === 'admin' || user.role === 'staff' ? [] : [user.id]
	const result = await pool.query(
		`SELECT a.id, a.reference, a.provider_id AS "providerId", a.starts_at AS "startsAt", a.ends_at AS "endsAt",
			a.appointment_type AS "appointmentType", a.notes, a.status,
			p.first_name AS "patientFirstName", p.last_name AS "patientLastName",
			pr.display_name AS "providerName", pr.specialty, pr.location AS "providerLocation"
		 FROM appointments a
		 JOIN patients p ON p.user_id = a.patient_id
		 JOIN providers pr ON pr.user_id = a.provider_id
		 WHERE ${condition}
		 ORDER BY a.starts_at`,
		values,
	)
	return result.rows
}

async function createAppointment(patientId, { providerId, startsAt, endsAt, appointmentType, notes }) {
	if (typeof appointmentType !== 'string' || !appointmentType.trim()) {
		throw badRequest('Choose an appointment type.')
	}
	if (typeof notes === 'string' && notes.length > 500) throw badRequest('Notes must be 500 characters or fewer.')
	const client = await pool.connect()
	try {
		await client.query('BEGIN')
		await client.query('SELECT pg_advisory_xact_lock(hashtext($1))', [providerId])
		const slot = await assertSlot(client, providerId, startsAt, endsAt)
		const reference = `CC-${randomBytes(4).toString('hex').toUpperCase()}`
		const result = await client.query(
			`INSERT INTO appointments
			 (reference, patient_id, provider_id, availability_id, starts_at, ends_at, appointment_type, notes)
			 VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
			 RETURNING id, reference, starts_at AS "startsAt", ends_at AS "endsAt", status`,
			[reference, patientId, providerId, slot.availabilityId, slot.startsAt, slot.endsAt, appointmentType.trim(), notes?.trim() || null],
		)
		await client.query(
			`INSERT INTO audit_logs (actor_user_id, action, resource_type, resource_id)
			 VALUES ($1, 'appointment.booked', 'appointment', $2)`,
			[patientId, result.rows[0].id],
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

async function cancelAppointment(user, appointmentId) {
	const client = await pool.connect()
	try {
		await client.query('BEGIN')
		const lookup = await client.query('SELECT provider_id FROM appointments WHERE id = $1', [appointmentId])
		const appointment = lookup.rows[0]
		if (!appointment) {
			const error = new Error('Appointment not found.')
			error.status = 404
			throw error
		}
		await client.query('SELECT pg_advisory_xact_lock(hashtext($1))', [appointment.provider_id])
		const result = await client.query(
			`UPDATE appointments SET status = 'cancelled', updated_at = NOW()
			 WHERE id = $1 AND ($2 = 'admin' OR patient_id = $3 OR provider_id = $3)
				 AND status IN ('pending', 'confirmed') AND starts_at > NOW()
			 RETURNING id`,
			[appointmentId, user.role, user.id],
		)
		if (!result.rowCount) {
			const error = new Error('This appointment cannot be cancelled.')
			error.status = 409
			throw error
		}
		await client.query(
			`INSERT INTO audit_logs (actor_user_id, action, resource_type, resource_id)
			 VALUES ($1, 'appointment.cancelled', 'appointment', $2)`,
			[user.id, appointmentId],
		)
		await client.query('COMMIT')
	} catch (error) {
		await client.query('ROLLBACK')
		throw error
	} finally {
		client.release()
	}
}

async function rescheduleAppointment(user, appointmentId, { startsAt, endsAt }) {
	const client = await pool.connect()
	try {
		await client.query('BEGIN')
		const lookup = await client.query(
			`SELECT provider_id FROM appointments
			 WHERE id = $1 AND (patient_id = $2 OR provider_id = $2 OR $3 = 'admin')`,
			[appointmentId, user.id, user.role],
		)
		const appointment = lookup.rows[0]
		if (!appointment) {
			const error = new Error('Appointment not found.')
			error.status = 404
			throw error
		}
		await client.query('SELECT pg_advisory_xact_lock(hashtext($1))', [appointment.provider_id])
		const slot = await assertSlot(client, appointment.provider_id, startsAt, endsAt, appointmentId)
		const result = await client.query(
			`UPDATE appointments SET availability_id = $2, starts_at = $3, ends_at = $4, updated_at = NOW()
			 WHERE id = $1 AND status IN ('pending', 'confirmed') AND starts_at > NOW()
			 RETURNING id, reference, starts_at AS "startsAt", ends_at AS "endsAt", status`,
			[appointmentId, slot.availabilityId, slot.startsAt, slot.endsAt],
		)
		if (!result.rowCount) {
			const error = new Error('This appointment cannot be rescheduled.')
			error.status = 409
			throw error
		}
		await client.query(
			`INSERT INTO audit_logs (actor_user_id, action, resource_type, resource_id)
			 VALUES ($1, 'appointment.rescheduled', 'appointment', $2)`,
			[user.id, appointmentId],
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

module.exports = { cancelAppointment, createAppointment, listAppointments, rescheduleAppointment }
