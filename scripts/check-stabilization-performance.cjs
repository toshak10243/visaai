// Small actual localhost API baseline; synthetic account, no capacity certification.
const { Client } = require("../backend/node_modules/pg"),
  { hashPassword } = require("../backend/dist/auth/passwords"),
  { randomUUID, randomBytes } = require("crypto"),
  assert = require("assert/strict"),
  fs = require("fs/promises");
async function main() {
  if (
    process.env.NODE_ENV === "production" ||
    !["localhost", "127.0.0.1"].includes(process.env.DB_HOST || "localhost")
  )
    throw Error("Local only");
  const db = new Client({
    host: process.env.DB_HOST || "localhost",
    port: Number(process.env.DB_PORT || 5432),
    user: process.env.DB_USERNAME,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
  });
  await db.connect();
  const id = randomUUID(),
    email = "qa-performance-" + id + "@example.test",
    password = randomBytes(24).toString("base64url") + " Aa1!";
  let token;
  const samples = [],
    plans = [];
  const stats = (values) => {
    const x = [...values].sort((a, b) => a - b);
    return {
      samples: x.length,
      p50Ms: x[Math.ceil(x.length * 0.5) - 1],
      p95Ms: x[Math.ceil(x.length * 0.95) - 1],
      maxMs: x.at(-1),
    };
  };
  async function call(route, method = "GET", body) {
    const start = performance.now();
    const r = await fetch("http://localhost:4000/api/v1" + route, {
      method,
      headers: {
        Origin: "http://localhost:3000",
        "Content-Type": "application/json",
        ...(token ? { Authorization: "Bearer " + token } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    const json = await r.json();
    assert.equal(r.status, 200, route);
    samples.push({ route, ms: performance.now() - start });
    return json;
  }
  try {
    const p = await call("/auth/policies");
    await db.query(
      `INSERT INTO users(id,"firstName","lastName",email,"passwordHash",role,provider,"isEmailVerified","isActive","notificationPreferences")VALUES($1,'Synthetic','Performance',$2,$3,'student','local',true,true,'{"email":false,"inApp":false}')`,
      [id, email, await hashPassword(password)],
    );
    await db.query(
      "INSERT INTO auth_account_controls(user_id,consents)VALUES($1,$2)",
      [
        id,
        JSON.stringify({
          termsVersion: p.termsVersion,
          privacyVersion: p.privacyVersion,
          acceptedAt: new Date().toISOString(),
        }),
      ],
    );
    token = (await call("/auth/login", "POST", { email, password }))
      .accessToken;
    const routes = [
      "/profiles/dashboard",
      "/profiles/portfolio",
      "/documents/library",
      "/documents/planning-checklist",
      "/discovery/catalogue",
      "/visa-preparation/context",
      "/document-workflow/requests",
    ];
    for (let round = 0; round < 6; round++)
      for (let start = 0; start < routes.length; start += 3)
        await Promise.all(routes.slice(start, start + 3).map((r) => call(r)));
    for (const [label, query, args] of [
      [
        "owner-documents",
        'SELECT id FROM documents WHERE "userId"=$1 ORDER BY "updatedAt" DESC LIMIT 20',
        [id],
      ],
      [
        "pending-requests",
        "SELECT id FROM document_requests WHERE owner_id=$1 AND status='pending' ORDER BY created_at DESC LIMIT 20",
        [id],
      ],
      [
        "published-catalogue",
        "SELECT id FROM discovery_programmes WHERE state='published' ORDER BY id LIMIT 20",
        [],
      ],
    ]) {
      const r = await db.query(
        "EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON) " + query,
        args,
      );
      const q = r.rows[0]["QUERY PLAN"][0];
      plans.push({
        label,
        planningMs: q["Planning Time"],
        executionMs: q["Execution Time"],
        rootNode: q.Plan["Node Type"],
        actualRows: q.Plan["Actual Rows"],
        estimatedRows: q.Plan["Plan Rows"],
        sharedHits: q.Plan["Shared Hit Blocks"],
      });
    }
    const report = {
      syntheticOnly: true,
      concurrency: 3,
      requests: samples.length,
      operations: routes.map((route) => ({
        route,
        ...stats(samples.filter((x) => x.route === route).map((x) => x.ms)),
      })),
      overall: stats(samples.map((x) => x.ms)),
      queryPlans: plans,
      externalRequests: 0,
      limitations: [
        "Six samples per route on one development host; background OCR and other checks may compete for CPU.",
        "Empty synthetic owner and actual small catalogue are not representative production cardinalities.",
        "Read-only API burst does not establish upload/worker throughput or 10000-user capacity.",
      ],
    };
    await fs.writeFile(
      "docs/testing/results/stabilization-performance.json",
      JSON.stringify(report, null, 2) + "\n",
    );
    console.log(JSON.stringify(report));
  } finally {
    await db.query(
      "UPDATE auth_sessions SET revoked_at=now(),revoke_reason='qa_cleanup' WHERE user_id=$1 AND revoked_at IS NULL",
      [id],
    );
    await db.query('UPDATE users SET "isActive"=false WHERE id=$1', [id]);
    await db.end();
  }
}
main().catch((e) => {
  console.error("Synthetic performance check failed: " + e.message);
  process.exitCode = 1;
});
