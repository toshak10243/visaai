const { Client } = require('pg')
const bcrypt = require('bcrypt')

async function main() {
  if (process.env.NODE_ENV !== 'development') throw new Error('Development only')
  const client = new Client({
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT || 5432),
    user: process.env.DB_USERNAME,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
  })
  try {
    await client.connect()
    const hash = await bcrypt.hash('Student@123', 12)
    await client.query(`
      INSERT INTO users (id, "firstName", "lastName", email, "passwordHash", role,
        provider, "isEmailVerified", "isActive", plan, "createdAt", "updatedAt")
      VALUES (gen_random_uuid(), $1, $2, $3, $4, $5, $6, true, true, $7, NOW(), NOW())
      ON CONFLICT (email) DO NOTHING
    `, ['Demo', 'Student', 'student@visaai.in', hash, 'student', 'local', 'free'])
    console.log('Local demo account ready; existing accounts were not modified.')
  } finally {
    await client.end()
  }
}
main().catch(() => { console.error('Local demo setup failed'); process.exitCode = 1 })
