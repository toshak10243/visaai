// Explicit, local-only provisioning. Never promotes an existing account.
const { Client } = require('pg')
const bcrypt = require('bcrypt')
async function main() {
  if (
    process.env.NODE_ENV !== 'development' ||
    !['localhost', '127.0.0.1'].includes(process.env.DB_HOST || 'localhost')
  )
    throw Error('Local development only')
  const email = process.env.LOCAL_RULE_ADMIN_EMAIL
  const password = process.env.LOCAL_RULE_ADMIN_PASSWORD
  if (
    !email ||
    !password ||
    password.length < 12 ||
    Buffer.byteLength(password) > 72
  )
    throw Error(
      'Set LOCAL_RULE_ADMIN_EMAIL and LOCAL_RULE_ADMIN_PASSWORD (12+ characters) in the shell',
    )
  const db = new Client({
    host: process.env.DB_HOST,
    port: Number(process.env.DB_PORT || 5432),
    user: process.env.DB_USERNAME,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
  })
  try {
    await db.connect()
    const result = await db.query(
      'INSERT INTO users (id,"firstName","lastName",email,"passwordHash",role,provider,"isEmailVerified","isActive",plan) VALUES(gen_random_uuid(),$1,$2,$3,$4,$5,$6,true,true,$7) ON CONFLICT(email) DO NOTHING RETURNING id',
      [
        'Local',
        'Rule Admin',
        email.toLowerCase().trim(),
        await bcrypt.hash(password, 12),
        'admin',
        'local',
        'free',
      ],
    )
    console.log(
      result.rowCount
        ? 'Local rule administrator created. Sign in using the supplied credentials, then open /eligibility/rules.'
        : 'Account already exists; no password or role was changed.',
    )
  } finally {
    await db.end()
  }
}
main().catch((e) => {
  console.error(e.message)
  process.exitCode = 1
})
