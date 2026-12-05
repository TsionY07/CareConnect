const bcrypt = require('bcrypt')
const { pool } = require('../config/db')

async function findUserByEmail(email) {
	const result = await pool.query(
		'SELECT id, email, password_hash, role, status FROM users WHERE email = $1',
		[email],
	)
	return result.rows[0] || null
}

async function getUser(id) {
	const result = await pool.query(
		`SELECT u.id, u.email, u.role, u.status,
			CASE
				WHEN u.role = 'patient' THEN json_build_object(
					'firstName', p.first_name, 'lastName', p.last_name,
					'phone', p.phone, 'dateOfBirth', p.date_of_birth
				)
				WHEN u.role = 'provider' THEN json_build_object(
					'displayName', pr.display_name, 'specialty', pr.specialty,
					'location', pr.location, 'bio', pr.bio
				)
				ELSE NULL
			END AS profile
		 FROM users u
		 LEFT JOIN patients p ON p.user_id = u.id
		 LEFT JOIN providers pr ON pr.user_id = u.id
		 WHERE u.id = $1 AND u.status = 'active'`,
		[id],
	)
	return result.rows[0] || null
}

async function registerPatient({ email, password, firstName, lastName, phone }) {
	const client = await pool.connect()
	try {
		await client.query('BEGIN')
		const passwordHash = await bcrypt.hash(password, 12)
		const userResult = await client.query(
			`INSERT INTO users (email, password_hash, role)
			 VALUES ($1, $2, 'patient') RETURNING id`,
			[email, passwordHash],
		)
		const userId = userResult.rows[0].id
		await client.query(
			`INSERT INTO patients (user_id, first_name, last_name, phone)
			 VALUES ($1, $2, $3, $4)`,
			[userId, firstName, lastName, phone || null],
		)
		await client.query(
			`INSERT INTO audit_logs (actor_user_id, action, resource_type, resource_id)
			 VALUES ($1, 'patient.registered', 'user', $1)`,
			[userId],
		)
		await client.query('COMMIT')
		return getUser(userId)
	} catch (error) {
		await client.query('ROLLBACK')
		if (error.code === '23505') {
			const conflict = new Error('An account with this email already exists.')
			conflict.status = 409
			throw conflict
		}
		throw error
	} finally {
		client.release()
	}
}

async function verifyCredentials(email, password) {
	const user = await findUserByEmail(email)
	if (!user || user.status !== 'active' || !(await bcrypt.compare(password, user.password_hash))) {
		return null
	}
	return getUser(user.id)
}

async function updatePatientProfile(userId, { firstName, lastName, phone, dateOfBirth }) {
	const client = await pool.connect()
	try {
		await client.query('BEGIN')
		const result = await client.query(
			`UPDATE patients SET first_name = $2, last_name = $3, phone = $4, date_of_birth = $5
			 WHERE user_id = $1 RETURNING user_id`,
			[userId, firstName, lastName, phone || null, dateOfBirth || null],
		)
		if (!result.rowCount) {
			const error = new Error('Patient profile not found.')
			error.status = 404
			throw error
		}
		await client.query('UPDATE users SET updated_at = NOW() WHERE id = $1', [userId])
		await client.query(
			`INSERT INTO audit_logs (actor_user_id, action, resource_type, resource_id)
			 VALUES ($1, 'patient.profile_updated', 'user', $1)`,
			[userId],
		)
		await client.query('COMMIT')
		return getUser(userId)
	} catch (error) {
		await client.query('ROLLBACK')
		throw error
	} finally {
		client.release()
	}
}

module.exports = { getUser, registerPatient, updatePatientProfile, verifyCredentials }
