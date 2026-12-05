const session = require('express-session')
const PgSession = require('connect-pg-simple')(session)
const { pool } = require('./db')

const isProduction = process.env.NODE_ENV === 'production'

if (isProduction && !process.env.SESSION_SECRET) {
	throw new Error('SESSION_SECRET must be set in production.')
}

module.exports = session({
	name: 'careconnect.sid',
	store: isProduction
		? new PgSession({ pool, createTableIfMissing: true, tableName: 'user_sessions' })
		: undefined,
	secret: process.env.SESSION_SECRET || 'local-development-secret-change-before-deploy',
	resave: false,
	saveUninitialized: false,
	cookie: {
		httpOnly: true,
		sameSite: 'lax',
		secure: isProduction,
		maxAge: 8 * 60 * 60 * 1000,
	},
})
