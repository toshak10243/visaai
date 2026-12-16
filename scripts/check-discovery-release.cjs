// Read-only parity and completeness evidence for reviewed public catalogue facts.
const { Client } = require("../backend/node_modules/pg");
const fs = require("fs");
const assert = require("assert/strict");
async function main() {
  if (
    process.env.NODE_ENV === "production" ||
    !["localhost", "127.0.0.1"].includes(process.env.DB_HOST || "localhost")
  )
    throw Error("Local only");
  const records = [
    "initial-official-programmes.json",
    "expanded-official-programmes.json",
  ].flatMap((file) =>
    JSON.parse(fs.readFileSync("docs/catalogue/" + file, "utf8")),
  );
  for (const update of JSON.parse(
    fs.readFileSync("docs/catalogue/phase52-reviewed-updates.json", "utf8"),
  )) {
    const record = records.find((r) => r.slug === update.slug);
    record.facts = update.facts;
    record.campus = update.campus;
  }
  const db = new Client({
    host: process.env.DB_HOST || "localhost",
    port: Number(process.env.DB_PORT || 5432),
    user: process.env.DB_USERNAME,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
  });
  await db.connect();
  try {
    const actual = (
      await db.query(
        "SELECT p.slug,p.facts,p.state,c.name AS campus,c.city,u.country,u.slug AS university FROM discovery_programmes p JOIN discovery_campuses c ON c.id=p.campus_id JOIN discovery_universities u ON u.id=c.university_id WHERE p.state='published' ORDER BY p.slug",
      )
    ).rows;
    assert.equal(actual.length, records.length);
    for (const r of records) {
      const p = actual.find((p) => p.slug === r.slug);
      assert.deepEqual(p.facts, r.facts);
      assert.equal(p.campus, r.campus.name);
      assert.equal(p.city, r.campus.city);
    }
    const byDestination = Object.fromEntries(
      ["CA", "IE", "AE", "AU", "GB"].map((country) => {
        const rows = actual.filter((p) => p.country === country);
        return [
          country,
          {
            institutions: new Set(rows.map((p) => p.university)).size,
            programmes: rows.length,
          },
        ];
      }),
    );
    const evidence = {
      publishedProgrammes: actual.length,
      institutions: new Set(actual.map((p) => p.university)).size,
      byDestination,
      completeAdmissionRules: actual.filter((p) => p.facts.requirementsComplete)
        .length,
      internationalTuition: actual.filter(
        (p) =>
          p.facts.tuition?.international ||
          p.facts.tuitionOptions?.some((o) => o.fee.international),
      ).length,
      englishThreshold: actual.filter((p) => p.facts.english.length).length,
      datedIntakes: actual.filter((p) => p.facts.intakes.length).length,
      datedDeadline: actual.filter((p) =>
        p.facts.intakes.some((i) => i.deadline),
      ).length,
      admissionNotes: actual.filter((p) => p.facts.admissionNotes?.length)
        .length,
      intakeSpecificTuition: actual.filter(
        (p) => p.facts.tuitionOptions?.length,
      ).length,
      readOnlyParity: records.length,
      limitations:
        "Presence of a sourced fact is not complete rule coverage; existing acceptance and production gates remain open.",
    };
    fs.writeFileSync(
      "docs/testing/results/phase52-release.json",
      JSON.stringify(evidence, null, 2) + "\n",
    );
    console.log(JSON.stringify(evidence));
  } finally {
    await db.end();
  }
}
main().catch(() => {
  console.error(
    "Public catalogue parity failed; no private diagnostics emitted.",
  );
  process.exitCode = 1;
});
