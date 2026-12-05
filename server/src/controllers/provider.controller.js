const providerService = require('../services/provider.service')

async function list(request, response) {
	const search = typeof request.query.search === 'string'
		? request.query.search
		: typeof request.query.specialty === 'string' ? request.query.specialty : ''
	response.json({ providers: await providerService.listProviders(search.slice(0, 120)) })
}

async function availability(request, response) {
	if (!request.query.startsAt || !request.query.endsAt) {
		return response.status(400).json({ error: 'Local-day start and end times are required.' })
	}
	response.json({
		slots: await providerService.listAvailability(
			request.params.providerId,
			request.query.startsAt,
			request.query.endsAt,
		),
	})
}

async function addAvailability(request, response) {
	const providerId = request.session.user.role === 'provider'
		? request.session.user.id
		: request.body.providerId
	if (!providerId) {
		return response.status(400).json({ error: 'A provider account is required.' })
	}
	const slot = await providerService.addAvailability(providerId, request.body)
	response.status(201).json({ slot })
}

module.exports = { addAvailability, availability, list }
