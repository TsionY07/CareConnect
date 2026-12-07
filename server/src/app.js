const cors = require('cors')
const express = require('express')
const helmet = require('helmet')
const session = require('./config/session')
const appointmentRoutes = require('./routes/appointment.routes')
const authRoutes = require('./routes/auth.routes')
const providerRoutes = require('./routes/provider.routes')

const app = express()

app.disable('x-powered-by')
if (process.env.NODE_ENV === 'production') {
	app.set('trust proxy', 1)
}
app.use(helmet())
app.use(
	cors({
		origin: process.env.CLIENT_ORIGIN || 'http://localhost:5173',
		credentials: true,
	}),
)
app.use(express.json({ limit: '1mb' }))
app.use((request, response, next) => {
	if (
		['POST', 'PATCH', 'PUT'].includes(request.method) &&
		request.is('application/json') &&
		(typeof request.body !== 'object' || request.body === null || Array.isArray(request.body))
	) {
		return response.status(400).json({ error: 'Request body must be a JSON object.' })
	}
	next()
})
app.use(session)

app.get('/api/health', (_request, response) => {
	response.json({ status: 'ok' })
})

app.use('/api/auth', authRoutes)
app.use('/api/providers', providerRoutes)
app.use('/api/appointments', appointmentRoutes)

app.use('/api', (_request, response) => {
	response.status(404).json({ error: 'API endpoint not found.' })
})

app.use((error, _request, response, _next) => {
	console.error(error)
	response.status(error.status || 500).json({
		error: error.status ? error.message : 'An unexpected error occurred.',
	})
})

module.exports = app
