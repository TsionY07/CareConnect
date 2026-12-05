const assert = require('node:assert/strict')
const { after, before, test } = require('node:test')
const app = require('../../src/app')
const { initializeDatabase } = require('../../src/config/initializeDatabase')

let server
let baseUrl

before(async () => {
  server = app.listen(0)
  await new Promise((resolve) => server.once('listening', resolve))
  baseUrl = `http://127.0.0.1:${server.address().port}`
})

after(async () => {
  await new Promise((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()))
  })
})

test('health endpoint is available without a database connection', async () => {
  const response = await fetch(`${baseUrl}/api/health`)
  assert.equal(response.status, 200)
  assert.deepEqual(await response.json(), { status: 'ok' })
})

test('anonymous session discovery returns an empty user', async () => {
  const response = await fetch(`${baseUrl}/api/auth/me`)
  assert.equal(response.status, 200)
  assert.deepEqual(await response.json(), { user: null })
})

test('API rejects non-object JSON request bodies', async () => {
  const response = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: '[]',
  })
  assert.equal(response.status, 400)
  assert.deepEqual(await response.json(), { error: 'Request body must be a JSON object.' })
})

test('database initializer submits the idempotent schema', async () => {
  let submittedSchema = ''
  await initializeDatabase({
    query: async (schema) => {
      submittedSchema = schema
    },
  })
  assert.match(submittedSchema, /CREATE TABLE IF NOT EXISTS users/)
  assert.match(submittedSchema, /CREATE TABLE IF NOT EXISTS appointments/)
})