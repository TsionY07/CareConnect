const fs = require('node:fs/promises')
const path = require('node:path')
const { pool } = require('./db')

async function initializeDatabase(databasePool = pool) {
  const schema = await fs.readFile(path.resolve(__dirname, '../../db/schema.sql'), 'utf8')
  await databasePool.query(schema)
}

module.exports = { initializeDatabase }