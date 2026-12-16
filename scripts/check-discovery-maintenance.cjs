// Isolated PostgreSQL schema + offline source transport. Never accesses external websites.
const { Client } = require("../backend/node_modules/pg");
const { DataSource } = require("../backend/node_modules/typeorm");
const { randomUUID } = require("crypto");
const fs = require("fs");
const assert = require("assert/strict");
const source = require("../backend/dist/modules/discovery/discovery.source");
const {
  DiscoveryMaintenance,
} = require("../backend/dist/modules/discovery/discovery.maintenance");
async function main() {
  if (
    process.env.NODE_ENV === "production" ||
    !["localhost", "127.0.0.1"].includes(process.env.DB_HOST || "localhost")
  )
    throw Error("Local only");
  const options = {
    host: process.env.DB_HOST || "localhost",
    port: Number(process.env.DB_PORT || 5432),
    user: process.env.DB_USERNAME,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
  };
  const c = new Client(options);
  await c.connect();
  const schema = "specimen_discovery_" + randomUUID().replaceAll("-", "");
  await c.query("CREATE SCHEMA " + schema);
  const db = new DataSource({
    type: "postgres",
    ...options,
    username: options.user,
    extra: { options: "-c search_path=" + schema },
  });
  const oldFetch = source.fetchPublicSource,
    oldTimeout = global.setTimeout;
  let checks = 0;
  const check = (value) => {
    assert.ok(value, "isolated check " + (checks + 1));
    checks++;
  };
  try {
    await db.initialize();
    await db.query("CREATE TABLE users(id uuid PRIMARY KEY)");
    await db.query(
      'CREATE TABLE audit_logs(id uuid DEFAULT gen_random_uuid(),"userId" uuid,action text,"resourceType" text,"resourceId" varchar(100),details jsonb)',
    );
    for (const file of [
      "20261216-discovery.sql",
      "20261216-discovery-expansion.sql",
      "20261216-discovery-maintenance.sql",
    ])
      await db.query(
        fs.readFileSync("backend/scripts/migrations/" + file, "utf8"),
      );
    const user = { id: randomUUID(), role: "admin" };
    await db.query("INSERT INTO users(id)VALUES($1)", [user.id]);
    const u = (
      await db.query(
        "INSERT INTO discovery_universities(slug,name,country,website)VALUES('synthetic','Synthetic','GB','https://example.edu')RETURNING id",
      )
    )[0];
    const campus = (
      await db.query(
        "INSERT INTO discovery_campuses(university_id,name,city)VALUES($1,'Synthetic','Synthetic')RETURNING id",
        [u.id],
      )
    )[0];
    const facts = {
      verifiedOn: "2026-12-16",
      staleAfterDays: 30,
      sources: [{ url: "https://example.edu/course" }],
    };
    const p = (
      await db.query(
        "INSERT INTO discovery_programmes(slug,campus_id,title,level,subject,facts,state)VALUES('synthetic',$1,'Synthetic','postgraduate','Computing',$2,'published')RETURNING id",
        [campus.id, JSON.stringify(facts)],
      )
    )[0];
    const service = new DiscoveryMaintenance(db);
    await service.sync(user);
    await service.sync(user);
    let inventory = await service.inventory(user);
    check(inventory.counts.sources === 1);
    check(inventory.counts.approved === 0);
    check(inventory.config.enabled === false);
    const id = inventory.sources[0].id;
    await service.approve(
      user,
      id,
      true,
      "Offline synthetic transport only",
      24,
    );
    await service.configuration(user, true);
    let page = {
        status: 200,
        body: "<h1>Tuition</h1><p>100</p>",
        type: "text/html",
      },
      calls = 0;
    source.fetchPublicSource = async (url) => {
      calls++;
      return url.endsWith("/robots.txt")
        ? { status: 200, body: "User-agent: *\nAllow: /", type: "text/plain" }
        : page;
    };
    global.setTimeout = (fn, ms, ...args) =>
      oldTimeout(fn, ms === 30000 ? 0 : ms, ...args);
    const tick = async () => {
      await db.query(
        "UPDATE discovery_maintenance_configuration SET last_dispatch_at=NULL",
      );
      await db.query(
        "UPDATE discovery_sources SET next_due=now()-interval '1 hour'",
      );
      await service.tick();
      return (
        await db.query(
          "SELECT kind,evidence FROM discovery_source_reviews ORDER BY created_at DESC LIMIT 1",
        )
      )[0];
    };
    check((await tick()).kind === "baseline");
    const reviewCount = (
      await db.query("SELECT count(*)::int AS n FROM discovery_source_reviews")
    )[0].n;
    await tick();
    check(
      (
        await db.query(
          "SELECT count(*)::int AS n FROM discovery_source_reviews",
        )
      )[0].n === reviewCount,
    );
    page = { ...page, body: "<h1>Tuition</h1><p>200</p>" };
    const changed = await tick();
    check(changed.kind === "content_changed");
    check(changed.evidence.changedSections.includes("tuition"));
    page = { ...page, status: 404 };
    check((await tick()).kind === "unavailable");
    page = {
      ...page,
      status: 200,
      body: "<p>Programme is no longer offered</p>",
    };
    check((await tick()).kind === "archival_candidate");
    assert.deepEqual(
      (
        await db.query("SELECT facts FROM discovery_programmes WHERE id=$1", [
          p.id,
        ])
      )[0].facts,
      facts,
    );
    checks++;
    const before = calls;
    await service.tick();
    check(calls === before); // globally paced across worker instances
    await service.configuration(user, false);
    await tick();
    check(calls === before);
    await service.approve(user, id, false, "Synthetic permission revoked", 24);
    inventory = await service.inventory(user);
    check(inventory.counts.approved === 0);
    const review = inventory.reviews[0];
    await service.acknowledge(
      user,
      review.id,
      "Synthetic review; no facts updated",
    );
    await assert.rejects(service.acknowledge(user, review.id, "Duplicate"));
    checks++;
    check(
      (await db.query("SELECT count(*)::int AS n FROM audit_logs"))[0].n >= 6,
    );
    console.log(
      JSON.stringify({
        checks,
        isolatedPostgres: true,
        offlineTransport: true,
        externalRequests: 0,
        programmeFactsUnchanged: true,
      }),
    );
    fs.writeFileSync(
      "docs/testing/results/phase52-maintenance.json",
      JSON.stringify(
        {
          checks,
          isolatedPostgres: true,
          offlineTransport: true,
          externalRequests: 0,
          programmeFactsUnchanged: true,
        },
        null,
        2,
      ) + "\n",
    );
  } finally {
    source.fetchPublicSource = oldFetch;
    global.setTimeout = oldTimeout;
    if (db.isInitialized) await db.destroy();
    await c.query("DROP SCHEMA " + schema + " CASCADE");
    await c.end();
  }
}
main().catch((e) => {
  console.error(
    "Isolated discovery maintenance verification failed: " +
      String(e.message).slice(0, 180),
  );
  process.exitCode = 1;
});
