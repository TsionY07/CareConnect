const path = require('node:path')
require('dotenv').config({ path: path.resolve(__dirname, '../../.env') })

const { pool } = require('../config/db')
const { initializeDatabase } = require('../config/initializeDatabase')

async function setupDatabase() {
  await initializeDatabase()
  console.log('CareConnect database schema is ready.')
}

setupDatabase()
  .catch((error) => {
    console.error('Database setup failed:', error.message)
    process.exitCode = 1
  })
  .finally(() => pool.end())