const authService = require('../services/auth.service')

async function requireAuth(request, _response, next) {
	if (!request.session.user) {
		const error = new Error('Please sign in to continue.')
		error.status = 401
		return next(error)
	}
	try {
		const user = await authService.getUser(request.session.user.id)
		if (!user) {
			request.session.destroy(() => {})
			const error = new Error('Your session has expired. Please sign in again.')
			error.status = 401
			return next(error)
		}
		request.session.user = { id: user.id, role: user.role }
		next()
	} catch (error) {
		next(error)
	}
}

function requireRole(...roles) {
	return (request, _response, next) => {
		if (!request.session.user || !roles.includes(request.session.user.role)) {
			const error = new Error('You do not have permission to perform this action.')
			error.status = request.session.user ? 403 : 401
			return next(error)
		}
		next()
	}
}

module.exports = { requireAuth, requireRole }
