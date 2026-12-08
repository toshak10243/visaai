const { Client } = require('pg');
const bcrypt = require('bcrypt');

async function main() {
  const client = new Client({
    host: process.env.DB_HOST || 'localhost',
    port: parseInt(process.env.DB_PORT || '5432', 10),
    user: process.env.DB_USERNAME || 'postgres',
    password: process.env.DB_PASSWORD || 'Root@123',
    database: process.env.DB_NAME || 'visaai_db',
  });

  try {
    await client.connect();
    console.log('Connected to PostgreSQL successfully.');

    // Ensure table exists
    const tableRes = await client.query(`
      SELECT to_regclass('public.users') as table_exists;
    `);
    console.log('users table exists:', tableRes.rows[0].table_exists);

    if (tableRes.rows[0].table_exists) {
      const usersRes = await client.query(`
        SELECT id, email, "firstName", "lastName", role, "isEmailVerified" FROM users LIMIT 10;
      `);
      console.log('Current users count:', usersRes.rows.length);
      console.log('Users:', JSON.stringify(usersRes.rows, null, 2));

      // Check if test user exists
      const testEmail = 'student@visaai.in';
      const existing = await client.query('SELECT id FROM users WHERE email = $1', [testEmail]);
      if (existing.rows.length === 0) {
        const hash = await bcrypt.hash('Student@123', 12);
        await client.query(`
          INSERT INTO users (id, "firstName", "lastName", email, "passwordHash", role, provider, "isEmailVerified", "isActive", plan, "createdAt", "updatedAt")
          VALUES (gen_random_uuid(), 'Rohit', 'Sharma', $1, $2, 'student', 'local', true, true, 'free', NOW(), NOW());
        `, [testEmail, hash]);
        console.log('Created demo test user: student@visaai.in / Student@123');
      } else {
        // Reset password to known
        const hash = await bcrypt.hash('Student@123', 12);
        await client.query(`
          UPDATE users SET "passwordHash" = $1, "isEmailVerified" = true, "isActive" = true WHERE email = $2;
        `, [hash, testEmail]);
        console.log('Updated demo test user password: student@visaai.in / Student@123');
      }
    }
  } catch (err) {
    console.error('Database query error:', err.message);
  } finally {
    await client.end();
  }
}

main();

