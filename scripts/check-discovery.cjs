// Local-only integration verification. Synthetic accounts/catalogue; no provider calls.
const { Client } = require("../backend/node_modules/pg"),
  { randomUUID, randomBytes } = require("crypto"),
  { hashPassword } = require("../backend/dist/auth/passwords"),
  assert = require("assert/strict"),
  fs = require("fs/promises");
const { performance } = require("perf_hooks");
async function main() {
  if (
    process.env.NODE_ENV === "production" ||
    !["localhost", "127.0.0.1"].includes(process.env.DB_HOST || "localhost")
  )
    throw Error("Local tests only");
  const db = new Client({
    host: process.env.DB_HOST || "localhost",
    port: Number(process.env.DB_PORT || 5432),
    user: process.env.DB_USERNAME,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
  });
  await db.connect();
  let checks = 0;
  const ids = [randomUUID(), randomUUID(), randomUUID()],
    slug = "specimen-" + randomUUID(),
    tokens = [],
    password = randomBytes(24).toString("base64url") + " Aa1!";
  const timings = [];
  async function call(actor, path, method = "GET", body, status = 200) {
    const started = performance.now();
    const r = await fetch("http://localhost:4000/api/v1" + path, {
      method,
      headers: {
        Origin: "http://localhost:3000",
        "Content-Type": "application/json",
        ...(tokens[actor] ? { Authorization: "Bearer " + tokens[actor] } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const data = await r.json();
    assert.equal(r.status, status, path + ": unexpected HTTP status");
    if (path.startsWith("/discovery")) {
      assert.match(r.headers.get("cache-control") || "", /no-store/);
      timings.push(performance.now() - started);
    }
    checks++;
    return data;
  }
  try {
    const policies = await (
      await fetch("http://localhost:4000/api/v1/auth/policies")
    ).json();
    for (let i = 0; i < ids.length; i++) {
      await db.query(
        `INSERT INTO users(id,"firstName","lastName",email,"passwordHash",role,provider,"isEmailVerified","isActive","notificationPreferences")VALUES($1,'Synthetic','Discovery',$2,$3,$4,'local',true,true,'{"email":false,"inApp":false}')`,
        [
          ids[i],
          "discovery-" + ids[i] + "@example.test",
          await hashPassword(password),
          i === 2 ? "admin" : "student",
        ],
      );
      await db.query(
        "INSERT INTO auth_account_controls(user_id,consents)VALUES($1,$2)",
        [
          ids[i],
          JSON.stringify({
            termsVersion: policies.termsVersion,
            privacyVersion: policies.privacyVersion,
            acceptedAt: new Date().toISOString(),
            marketing: false,
          }),
        ],
      );
      tokens[i] = (
        await call(
          i,
          "/auth/login",
          "POST",
          { email: "discovery-" + ids[i] + "@example.test", password },
          200,
        )
      ).accessToken;
      assert.ok(tokens[i]);
    }
    await call(0, "/discovery/management/maintenance", "GET", undefined, 403);
    await call(2, "/discovery/management/maintenance/sync", "POST", {}, 201);
    const maintenance = await call(
      2,
      "/discovery/management/maintenance",
      "GET",
      undefined,
      200,
    );
    assert.equal(maintenance.config.enabled, false);
    assert.ok(maintenance.counts.sources > 0);
    assert.equal(maintenance.counts.approved, 0);
    const syntheticSource = (
      await db.query(
        "INSERT INTO discovery_sources(url)VALUES($1)RETURNING id",
        ["https://synthetic-" + slug + ".example.edu/course"],
      )
    ).rows[0].id;
    try {
      await call(
        2,
        "/discovery/management/sources/" + syntheticSource + "/permission",
        "PUT",
        { approved: true, note: "", intervalHours: 168 },
        400,
      );
      await call(
        0,
        "/discovery/management/sources/" + syntheticSource + "/permission",
        "PUT",
        {
          approved: true,
          note: "Synthetic only; no HTTP enabled",
          intervalHours: 168,
        },
        403,
      );
      await call(
        2,
        "/discovery/management/sources/" + syntheticSource + "/permission",
        "PUT",
        {
          approved: true,
          note: "Synthetic only; no HTTP enabled",
          intervalHours: 168,
        },
        200,
      );
      await call(
        2,
        "/discovery/management/sources/" + syntheticSource + "/permission",
        "PUT",
        {
          approved: false,
          note: "Synthetic permission revoked after regression",
          intervalHours: 168,
        },
        200,
      );
      const review = (
        await db.query(
          "INSERT INTO discovery_source_reviews(source_id,kind,evidence)VALUES($1,'content_changed','{\"synthetic\":true}')RETURNING id",
          [syntheticSource],
        )
      ).rows[0].id;
      await call(
        2,
        "/discovery/management/source-reviews/" + review + "/acknowledge",
        "POST",
        { note: "Synthetic observation only; facts unchanged" },
        201,
      );
      await call(
        2,
        "/discovery/management/source-reviews/" + review + "/acknowledge",
        "POST",
        { note: "Duplicate acknowledgement rejected" },
        409,
      );
    } finally {
      await db.query(
        "DELETE FROM discovery_source_reviews WHERE source_id=$1",
        [syntheticSource],
      );
      await db.query("DELETE FROM discovery_sources WHERE id=$1", [
        syntheticSource,
      ]);
    }
    const url = "https://catalogue.university.edu/course",
      day = new Date().toISOString().slice(0, 10);
    const facts = {
      title: "Synthetic Computing MSc",
      level: "postgraduate",
      subject: "Computer Science",
      qualification: "MSc",
      durationMonths: 12,
      programmeUrl: url,
      applyUrl: url,
      verifiedOn: day,
      staleAfterDays: 30,
      requirementsComplete: true,
      requirements: [
        {
          key: "degree",
          field: "qualification",
          accepted: ["Bachelor"],
          label: "Bachelor",
          source: url,
        },
        {
          key: "grade",
          field: "grade",
          minimum: 70,
          scale: "percentage",
          label: "Minimum percentage 70",
          source: url,
        },
      ],
      english: [{ test: "IELTS", overall: 6.5, source: url }],
      tuition: {
        amount: 12000,
        currency: "GBP",
        basis: "annual",
        academicYear: "2027",
        international: true,
        source: url,
      },
      intakes: [
        { month: "2027-09", deadline: "2027-06-01", source: url },
        { month: "2028-09", source: url },
      ],
      sources: [
        {
          url,
          note: "SYNTHETIC regression fixture, never real catalogue data",
          retrievedOn: day,
        },
      ],
    };
    const record = {
      slug,
      university: {
        slug,
        name: "Synthetic Discovery University",
        country: "GB",
        website: "https://catalogue.university.edu",
      },
      campus: { name: "Synthetic campus", city: "Specimen City" },
      facts,
    };
    await call(0, "/discovery/management", "GET", undefined, 403);
    await call(
      0,
      "/discovery/management/import",
      "POST",
      { records: [record] },
      403,
    );
    await call(2, "/discovery/preferences", "GET", undefined, 403);
    const preview = await call(
      2,
      "/discovery/management/preview",
      "POST",
      { records: [record] },
      201,
    );
    assert.equal(preview[0].valid, true);
    const csv =
      'record_json\r\n"' + JSON.stringify(record).replace(/"/g, '""') + '"\r\n';
    const csvPreview = await call(
      2,
      "/discovery/management/csv",
      "POST",
      { csv, previewOnly: true },
      201,
    );
    assert.equal(csvPreview[0].valid, true);
    await call(
      0,
      "/discovery/management/csv",
      "POST",
      { csv, previewOnly: true },
      403,
    );
    await call(0, "/discovery/management/metrics", "GET", undefined, 403);
    await call(
      2,
      "/discovery/management/csv",
      "POST",
      { csv: 'record_json\n"broken', previewOnly: false },
      400,
    );
    const double = await call(
      2,
      "/discovery/management/preview",
      "POST",
      { records: [record, record] },
      201,
    );
    assert.equal(double[1].valid, false);
    const invalid = await call(
      2,
      "/discovery/management/preview",
      "POST",
      {
        records: [
          { ...record, facts: { ...facts, programmeUrl: "http://localhost" } },
        ],
      },
      201,
    );
    assert.equal(invalid[0].valid, false);
    await call(
      0,
      "/discovery/catalogue?university=invalid",
      "GET",
      undefined,
      400,
    );
    await call(
      2,
      "/discovery/management/import",
      "POST",
      {
        records: [
          { ...record, university: { ...record.university, name: 123 } },
        ],
      },
      400,
    );
    const imported = await call(
        2,
        "/discovery/management/import",
        "POST",
        { records: [record] },
        201,
      ),
      pid = imported.ids[0];
    assert.ok(imported.batchId);
    const metrics = await call(2, "/discovery/management/metrics");
    assert.ok(
      metrics.imports.some(
        (b) => b.id === imported.batchId && b.record_count === 1,
      ),
    );
    assert.ok(
      metrics.destinations.some(
        (r) => r.country === "GB" && r.state === "draft",
      ),
    );
    await call(
      2,
      "/discovery/management/import",
      "POST",
      {
        records: [
          {
            ...record,
            slug: "aaa-" + slug,
            facts: { ...facts, title: "Synthetic transaction rollback MSc" },
          },
          record,
        ],
      },
      409,
    );
    assert.equal(
      (
        await db.query(
          "SELECT count(*)::int AS n FROM discovery_programmes WHERE slug=$1",
          ["aaa-" + slug],
        )
      ).rows[0].n,
      0,
    );
    await call(
      2,
      "/discovery/management/import",
      "POST",
      { records: [{ ...record, slug: slug + "-alias" }] },
      409,
    );
    const cleanPreview = await call(
      2,
      "/discovery/management/csv",
      "POST",
      {
        csv:
          'record_json\n"' +
          JSON.stringify({
            ...record,
            slug: slug + "-csv",
            facts: { ...facts, title: "Synthetic CSV MSc" },
          }).replace(/"/g, '""') +
          '"',
        previewOnly: true,
      },
      201,
    );
    assert.equal(cleanPreview[0].valid, true);
    await call(0, "/discovery/programmes/" + pid, "GET", undefined, 404);
    await call(
      2,
      `/discovery/management/${pid}/state`,
      "POST",
      { revision: 1, state: "published", sourcesVerified: false },
      400,
    );
    await call(
      2,
      `/discovery/management/${pid}/state`,
      "POST",
      { revision: 1, state: "published", sourcesVerified: true },
      201,
    );
    await call(
      2,
      `/discovery/management/${pid}/state`,
      "POST",
      { revision: 1, state: "archived", sourcesVerified: false },
      409,
    );
    const detail = await call(0, "/discovery/programmes/" + pid);
    assert.equal(detail.revision, 2);
    const template = await call(2, "/discovery/management/" + pid + "/edit");
    assert.equal(template.slug, slug);
    await call(
      0,
      "/discovery/management/" + pid + "/edit",
      "GET",
      undefined,
      403,
    );
    const config = await call(2, "/discovery/management/configuration");
    assert.equal(
      Object.values(config.weights).reduce((a, b) => a + b, 0),
      100,
    );
    await call(0, "/discovery/management/configuration", "GET", undefined, 403);
    const catalogue = await call(
      0,
      "/discovery/catalogue?search=Synthetic&page=1&country=GB",
    );
    assert.ok(catalogue.items.some((p) => p.id === pid));
    assert.ok(catalogue.items.length <= 12);
    const firstPage = await call(0, "/discovery/catalogue?page=1");
    const secondPage = await call(0, "/discovery/catalogue?page=2");
    assert.equal(firstPage.items.length, 12);
    assert.equal(secondPage.items.length, 12);
    assert.ok(
      secondPage.items.every(
        (p) => !firstPage.items.some((q) => q.id === p.id),
      ),
    );
    const fees = await call(
      0,
      "/discovery/catalogue?country=GB&maxTuition=13000&currency=GBP&feeBasis=annual",
    );
    assert.ok(fees.items.some((p) => p.id === pid));
    const wrongFeeYear = await call(
      0,
      "/discovery/catalogue?search=Synthetic&intake=2028-09&maxTuition=13000&currency=GBP&feeBasis=annual",
    );
    assert.equal(wrongFeeYear.items.length, 0);
    await call(
      0,
      "/discovery/catalogue?maxTuition=13000",
      "GET",
      undefined,
      400,
    );
    const englishFiltered = await call(
      0,
      "/discovery/catalogue?search=Synthetic&englishTest=IELTS&maxDuration=12",
    );
    assert.ok(englishFiltered.items.some((p) => p.id === pid));
    await call(0, "/discovery/catalogue?search=%20%20");
    await call(0, "/discovery/catalogue?country[]=GB", "GET", undefined, 400);
    await call(0, "/discovery/catalogue?page=-1", "GET", undefined, 400);
    await call(0, "/discovery/catalogue?country=DE", "GET", undefined, 400);
    await call(
      0,
      "/discovery/catalogue?incomplete=english",
      "GET",
      undefined,
      400,
    );
    const gaps = await call(2, "/discovery/management?incomplete=english");
    assert.ok(gaps.items.every((p) => p.facts.english.length === 0));
    await call(
      2,
      "/discovery/management?incomplete=invalid",
      "GET",
      undefined,
      400,
    );
    const priorFacts = (
      await db.query("SELECT facts FROM discovery_programmes WHERE id=$1", [
        pid,
      ])
    ).rows[0].facts;
    try {
      const options = {
        ...priorFacts,
        tuitionOptions: [
          { intake: "2027-09", fee: { ...priorFacts.tuition, amount: 18000 } },
        ],
        durationOptions: [{ intake: "2027-09", months: 16, source: url }],
      };
      await db.query("UPDATE discovery_programmes SET facts=$2 WHERE id=$1", [
        pid,
        JSON.stringify(options),
      ]);
      assert.ok(
        !(
          await call(
            0,
            "/discovery/catalogue?search=Synthetic&intake=2027-09&maxDuration=12",
          )
        ).items.some((p) => p.id === pid),
      );
      assert.ok(
        (
          await call(
            0,
            "/discovery/catalogue?search=Synthetic&intake=2027-09&maxDuration=16",
          )
        ).items.some((p) => p.id === pid),
      );
      assert.ok(
        !(
          await call(
            0,
            "/discovery/catalogue?search=Synthetic&intake=2027-09&maxTuition=13000&currency=GBP&feeBasis=annual",
          )
        ).items.some((p) => p.id === pid),
      );
      assert.ok(
        (
          await call(
            0,
            "/discovery/catalogue?search=Synthetic&intake=2027-09&maxTuition=18000&currency=GBP&feeBasis=annual",
          )
        ).items.some((p) => p.id === pid),
      );
      assert.ok(
        !(
          await call(
            0,
            "/discovery/catalogue?search=Synthetic&maxTuition=18000&currency=GBP&feeBasis=annual",
          )
        ).items.some((p) => p.id === pid),
      );
    } finally {
      await db.query("UPDATE discovery_programmes SET facts=$2 WHERE id=$1", [
        pid,
        JSON.stringify(priorFacts),
      ]);
    }
    await call(0, "/profiles/me");
    const preference = {
      destinations: ["GB"],
      level: "postgraduate",
      subject: "Computer Science",
      currency: "GBP",
      budgetBasis: "annual",
      tuitionBudget: 15000,
      intake: "2027-09",
    };
    await call(0, "/discovery/preferences", "PUT", {
      preferences: preference,
      revision: 0,
    });
    await call(
      0,
      "/discovery/preferences",
      "PUT",
      { preferences: preference, revision: 0 },
      409,
    );
    const incomplete = await call(
      0,
      "/discovery/recommendations",
      "POST",
      undefined,
      201,
    );
    const item = incomplete.results.find((p) => p.id === pid);
    assert.ok(item);
    assert.equal(item.assessment.category, "potential");
    assert.ok(item.assessment.checks.some((c) => c.status === "missing"));
    await db.query(
      `INSERT INTO student_profile_education(id,"userId",position,qualification,institution,country,programme,status,"gradingSystem",score,"maximumScore")VALUES($1,$2,0,'Bachelor','Synthetic institution','Test country','Computer Science','Completed','Percentage',80,100)`,
      [randomUUID(), ids[0]],
    );
    await db.query(
      `INSERT INTO student_profile_language(id,"userId",position,"testType",status,overall)VALUES($1,$2,0,'IELTS','Completed',7)`,
      [randomUUID(), ids[0]],
    );
    await db.query(
      'UPDATE student_profiles SET "portfolioRevision"="portfolioRevision"+1 WHERE "userId"=$1',
      [ids[0]],
    );
    const runs = await Promise.all([
      call(0, "/discovery/recommendations", "POST", undefined, 201),
      call(0, "/discovery/recommendations", "POST", undefined, 201),
    ]);
    assert.equal(runs[0].id, runs[1].id);
    const ranks = runs[0].results.map((r) =>
      ["strong", "potential", "ambitious", "not_currently_matched"].indexOf(
        r.assessment.category,
      ),
    );
    assert.deepEqual(
      ranks,
      [...ranks].sort((a, b) => a - b),
    );
    assert.notEqual(runs[0].id, incomplete.id);
    assert.equal(
      runs[0].results.find((p) => p.id === pid).assessment.category,
      "strong",
    );
    checks += 4;
    await call(
      1,
      "/discovery/recommendations/" + runs[0].id,
      "GET",
      undefined,
      404,
    );
    const h = await call(0, "/discovery/recommendations");
    assert.equal(h.length, 2);
    await call(
      0,
      "/discovery/saved",
      "POST",
      { programmeId: pid, notes: "Synthetic private preference", priority: 3 },
      201,
    );
    await call(0, "/discovery/saved", "POST", { programmeId: pid }, 201);
    const list = await call(0, "/discovery/saved");
    assert.equal(list.length, 1);
    assert.equal(list[0].saved.notes, "Synthetic private preference");
    assert.equal(list[0].saved.priority, 3);
    const foreign = await call(1, "/discovery/saved");
    assert.equal(foreign.length, 0);
    await call(1, "/discovery/saved/" + pid, "DELETE", undefined, 404);
    const real = (await call(0, "/discovery/catalogue?country=GB")).items.find(
      (p) => p.id !== pid,
    );
    assert.ok(real);
    await call(0, "/discovery/saved", "POST", { programmeId: real.id }, 201);
    const comparison = await call(
      0,
      "/discovery/compare",
      "POST",
      { ids: [pid, real.id] },
      201,
    );
    assert.equal(comparison.length, 2);
    await call(1, "/discovery/compare", "POST", { ids: [pid, real.id] }, 404);
    const dup = await call(
      2,
      "/discovery/management/preview",
      "POST",
      { records: [record] },
      201,
    );
    assert.equal(dup[0].duplicate, true);
    await call(
      2,
      "/discovery/management/import",
      "POST",
      { records: [record] },
      409,
    );
    await call(
      2,
      "/discovery/management/import",
      "POST",
      {
        records: [
          {
            ...record,
            revision: 2,
            facts: { ...facts, title: "Synthetic updated programme" },
          },
        ],
      },
      201,
    );
    const histories = await call(2, `/discovery/management/${pid}/revisions`);
    assert.equal(histories.length, 3);
    // Exercise actual CSV mutation without creating an additional fixture programme.
    const edit = await call(2, `/discovery/management/${pid}/edit`);
    const csvMutation = await call(
      2,
      "/discovery/management/csv",
      "POST",
      {
        csv: 'record_json\n"' + JSON.stringify(edit).replace(/"/g, '""') + '"',
        previewOnly: false,
      },
      201,
    );
    assert.equal(csvMutation.ids[0], pid);
    const batchHistory = await call(2, "/discovery/management/metrics");
    assert.ok(
      batchHistory.imports.some(
        (b) => b.id === csvMutation.batchId && b.format === "csv",
      ),
    );
    const historical = await call(
      0,
      "/discovery/recommendations/" + runs[0].id,
    );
    assert.equal(
      historical.results.find((p) => p.id === pid).title,
      "Synthetic Computing MSc",
    );
    const saved = await call(0, "/discovery/saved");
    assert.equal(saved.find((p) => p.id === pid).archived, true);
    assert.equal(saved.find((p) => p.id === pid).versionChanged, true);
    await call(
      2,
      `/discovery/management/${pid}/state`,
      "POST",
      { revision: 4, state: "archived", sourcesVerified: false },
      201,
    );
    await call(0, "/discovery/programmes/" + pid, "GET", undefined, 404);
    await call(0, "/discovery/saved/" + pid, "DELETE");
    await call(
      2,
      "/discovery/management/weights",
      "PUT",
      { weights: { academic: 100 } },
      400,
    );
    const plans = await db.query(
      `EXPLAIN (ANALYZE,BUFFERS,FORMAT JSON) SELECT id FROM discovery_programmes WHERE state='published' AND search_vector @@ plainto_tsquery('simple','computing') LIMIT 12`,
    );
    const plan = plans.rows[0]["QUERY PLAN"][0];
    const cardinality = (
      await db.query(
        "SELECT count(*)::int AS programmes FROM discovery_programmes WHERE state='published'",
      )
    ).rows[0];
    timings.sort((a, b) => a - b);
    const evidence = {
      syntheticOnly: true,
      checks,
      completed: true,
      requestsMeasured: timings.length,
      publishedCatalogueSize: cardinality.programmes,
      latencyMs: {
        p50: timings[Math.floor(timings.length * 0.5)],
        p95: timings[Math.floor(timings.length * 0.95)],
      },
      query: {
        planningMs: plan["Planning Time"],
        executionMs: plan["Execution Time"],
        note: "Current small local catalogue; not representative production capacity or 10,000-user evidence.",
      },
    };
    await fs.writeFile(
      "docs/testing/results/" +
        (process.env.DISCOVERY_EVIDENCE_PHASE || "phase51") +
        "-http.json",
      JSON.stringify(evidence, null, 2) + "\n",
    );
    console.log(JSON.stringify(evidence));
  } finally {
    for (const id of ids) {
      await db.query("DELETE FROM discovery_shortlists WHERE user_id=$1", [id]);
      await db.query("DELETE FROM discovery_runs WHERE user_id=$1", [id]);
      await db.query("DELETE FROM discovery_preferences WHERE user_id=$1", [
        id,
      ]);
      await db.query('UPDATE users SET "isActive"=false WHERE id=$1', [id]);
    }
    await db.query(
      "DELETE FROM discovery_revisions WHERE programme_id IN(SELECT id FROM discovery_programmes WHERE slug=$1)",
      [slug],
    );
    await db.query(
      "DELETE FROM discovery_shortlists WHERE programme_id IN(SELECT id FROM discovery_programmes WHERE slug=$1)",
      [slug],
    );
    await db.query("DELETE FROM discovery_programmes WHERE slug=$1", [slug]);
    await db.query(
      "DELETE FROM discovery_campuses WHERE university_id IN(SELECT id FROM discovery_universities WHERE slug=$1)",
      [slug],
    );
    await db.query("DELETE FROM discovery_universities WHERE slug=$1", [slug]);
    await db.end();
  }
}
main().catch((e) => {
  console.error(
    "Discovery synthetic verification failed: " +
      String(e.message).slice(0, 300),
  );
  process.exitCode = 1;
});
