// Read-only localhost metadata/approved raster-asset regression.
const assert = require("assert/strict"),
  fs = require("fs/promises"),
  sharp = require("../backend/node_modules/sharp");
(async () => {
  const base = "http://localhost:3000",
    checks = [];
  const get = async (p) => {
    const r = await fetch(base + p);
    assert.equal(r.status, 200, p);
    return r;
  };
  const html = await (await get("/login")).text();
  assert(html.includes("DigiAbroad"));
  assert(html.includes("PlusJakartaSans-Variable.ttf"));
  assert(html.includes("https://digiabroad.com"));
  assert(!html.includes("AbroadOS"));
  checks.push(
    "brand title, domain, self-hosted font and no old visible product name",
  );
  const manifest = await (
    await get("/branding/digiabroad/web/site.webmanifest")
  ).json();
  assert.equal(manifest.name, "DigiAbroad");
  assert.equal(manifest.theme_color, "#1B3A6B");
  assert.equal(manifest.background_color, "#F5F7FB");
  checks.push("manifest brand and palette");
  for (const icon of manifest.icons) {
    const b = Buffer.from(await (await get(icon.src)).arrayBuffer());
    const m = await sharp(b).metadata();
    assert.equal(m.width + "x" + m.height, icon.sizes);
    checks.push("manifest icon " + icon.sizes + " " + icon.purpose);
  }
  for (const p of [
    "/favicon.ico",
    "/apple-icon.png",
    "/fonts/plus-jakarta-sans/PlusJakartaSans-Variable.ttf",
    "/branding/digiabroad/logos/education-symbol.png",
    "/branding/digiabroad/logos/wordmark.png",
    "/branding/digiabroad/logos/horizontal-with-domain.png",
  ]) {
    assert((await (await get(p)).arrayBuffer()).byteLength > 0);
    checks.push("asset " + p);
  }
  const result = {
    checks: checks.length,
    passed: checks,
    externalNavigation: false,
    physicalPwaInstall: false,
  };
  await fs.writeFile(
    "docs/testing/results/stabilization-assets.json",
    JSON.stringify(result, null, 2) + "\n",
  );
  console.log(JSON.stringify(result));
})().catch((e) => {
  console.error("Local asset verification failed: " + e.message);
  process.exitCode = 1;
});
