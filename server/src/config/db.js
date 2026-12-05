const { Pool } = require('pg')

const pool = new Pool(
	process.env.DATABASE_URL
		? { connectionString: process.env.DATABASE_URL, ssl: process.env.DATABASE_SSL === 'true' ? { rejectUnauthorized: true } : undefined }
		: {
				host: process.env.PGHOST || 'localhost',
				port: Number(process.env.PGPORT || 5432),
				database: process.env.PGDATABASE || 'careconnect',
				user: process.env.PGUSER || 'postgres',
				password: process.env.PGPASSWORD,
			},
)

module.exports = { pool }
