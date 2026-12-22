// Explicit local additive schema installation; no extension/system privileges.
const { Client } = require("pg"),
  fs = require("fs"),
  path = require("path");
(async () => {
  if (
    process.env.NODE_ENV === "production" ||
    !["localhost", "127.0.0.1"].includes(process.env.DB_HOST || "localhost")
  )
    throw Error("Local migration only");
  const db = new Client({
    host: process.env.DB_HOST || "localhost",
    port: Number(process.env.DB_PORT || 5432),
    user: process.env.DB_USERNAME,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
  });
  await db.connect();
  try {
    const info = await db.query(
      "SELECT current_setting('server_version') AS version,EXISTS(SELECT 1 FROM pg_available_extensions WHERE name='vector') AS vector_available",
    );
    await db.query(
      fs.readFileSync(
        path.join(__dirname, "migrations/20261222-knowledge.sql"),
        "utf8",
      ),
    );
    console.log(
      JSON.stringify({
        additiveSchema: "applied",
        postgres: info.rows[0].version,
        pgvectorAvailable: info.rows[0].vector_available,
        privilegedChanges: false,
      }),
    );
  } finally {
    await db.end();
  }
})().catch(() => {
  console.error("Knowledge schema check failed; connection details redacted.");
  process.exitCode = 1;
});
