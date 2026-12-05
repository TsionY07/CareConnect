const authService = require('../services/auth.service')
const { publicUser } = require('../utils/apiResponse')

function validateCredentials(email, password) {
	if (typeof email !== 'string' || !/^\S+@\S+\.\S+$/.test(email.trim())) {
		const error = new Error('Enter a valid email address.')
		error.status = 400
		throw error
	}
	if (typeof password !== 'string' || password.length < 10) {
		const error = new Error('Password must be at least 10 characters.')
		error.status = 400
		throw error
	}
}

async function register(request, response) {
	const { email, password, firstName, lastName, phone } = request.body
	validateCredentials(email, password)
	if (!firstName?.trim() || !lastName?.trim()) {
		return response.status(400).json({ error: 'First and last name are required.' })
	}
	const user = await authService.registerPatient({
		email: email.trim().toLowerCase(),
		password,
		firstName: firstName.trim(),
		lastName: lastName.trim(),
		phone: typeof phone === 'string' ? phone.trim() : '',
	})
	await new Promise((resolve, reject) => {
		request.session.regenerate((error) => (error ? reject(error) : resolve()))
	})
	request.session.user = { id: user.id, role: user.role }
	response.status(201).json({ user: publicUser(user) })
}

async function login(request, response) {
	const { email, password } = request.body
	if (typeof email !== 'string' || typeof password !== 'string') {
		return response.status(400).json({ error: 'Email and password are required.' })
	}
	const user = await authService.verifyCredentials(email.trim().toLowerCase(), password)
	if (!user) {
		return response.status(401).json({ error: 'Email or password is incorrect.' })
	}
	await new Promise((resolve, reject) => {
		request.session.regenerate((error) => (error ? reject(error) : resolve()))
	})
	request.session.user = { id: user.id, role: user.role }
	response.json({ user: publicUser(user) })
}

async function currentUser(request, response) {
	if (!request.session.user) return response.json({ user: null })
	const user = await authService.getUser(request.session.user.id)
	if (!user) {
		request.session.destroy(() => {})
		return response.json({ user: null })
	}
	response.json({ user: publicUser(user) })
}

async function updateProfile(request, response) {
	if (request.session.user.role !== 'patient') {
		return response.status(403).json({ error: 'Only patient accounts can update a patient profile.' })
	}
	const { firstName, lastName, phone, dateOfBirth } = request.body
	if (!firstName?.trim() || !lastName?.trim()) {
		return response.status(400).json({ error: 'First and last name are required.' })
	}
	if (typeof phone === 'string' && phone.length > 40) {
		return response.status(400).json({ error: 'Phone number must be 40 characters or fewer.' })
	}
	const parsedDateOfBirth = typeof dateOfBirth === 'string' ? new Date(`${dateOfBirth}T00:00:00Z`) : null
	if (dateOfBirth && (
		!/^\d{4}-\d{2}-\d{2}$/.test(dateOfBirth) ||
		Number.isNaN(parsedDateOfBirth?.getTime()) ||
		parsedDateOfBirth.toISOString().slice(0, 10) !== dateOfBirth ||
		parsedDateOfBirth >= new Date()
	)) {
		return response.status(400).json({ error: 'Enter a valid date of birth in the past.' })
	}
	const user = await authService.updatePatientProfile(request.session.user.id, {
		firstName: firstName.trim(),
		lastName: lastName.trim(),
		phone: typeof phone === 'string' ? phone.trim() : '',
		dateOfBirth: dateOfBirth || null,
	})
	response.json({ user: publicUser(user) })
}

async function logout(request, response) {
	await new Promise((resolve, reject) => {
		request.session.destroy((error) => (error ? reject(error) : resolve()))
	})
	response.clearCookie('careconnect.sid', { httpOnly: true, sameSite: 'lax' })
	response.status(204).end()
}

module.exports = { currentUser, login, logout, register, updateProfile }
