const path = require('node:path')
const { once } = require('node:events')

require('dotenv').config({ path: path.resolve(__dirname, '../.env') })

const app = require('./app')
const { pool } = require('./config/db')
const { initializeDatabase } = require('./config/initializeDatabase')

const port = Number(process.env.PORT || 4000)

async function startServer() {
	await initializeDatabase()
	console.log('CareConnect database schema initialized.')
	const server = app.listen(port, '0.0.0.0')
	await once(server, 'listening')
	console.log(`CareConnect API listening on port ${port}`)
}

startServer().catch(async (error) => {
	console.error('CareConnect startup failed:', error.message)
	await pool.end()
	process.exitCode = 1
})
