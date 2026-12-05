const appointmentService = require('../services/appointment.service')

async function list(request, response) {
	response.json({ appointments: await appointmentService.listAppointments(request.session.user) })
}

async function create(request, response) {
	if (request.session.user.role !== 'patient') {
		return response.status(403).json({ error: 'Only patient accounts can book appointments.' })
	}
	const appointment = await appointmentService.createAppointment(request.session.user.id, request.body)
	response.status(201).json({ appointment })
}

async function cancel(request, response) {
	await appointmentService.cancelAppointment(request.session.user, request.params.appointmentId)
	response.status(204).end()
}

async function reschedule(request, response) {
	const appointment = await appointmentService.rescheduleAppointment(
		request.session.user,
		request.params.appointmentId,
		request.body,
	)
	response.json({ appointment })
}

module.exports = { cancel, create, list, reschedule }
