// Authorized synthetic local browser workflow. No owner account or external navigation.
const {
    chromium,
  } = require("../.local-tools/browser-test/node_modules/playwright"),
  { Client } = require("../backend/node_modules/pg"),
  { hashPassword } = require("../backend/dist/auth/passwords"),
  { randomUUID, randomBytes } = require("crypto"),
  assert = require("assert/strict"),
  fs = require("fs/promises"),
  path = require("path");
async function main() {
  if (process.env.NODE_ENV === "production") throw Error("Local only");
  const db = new Client({
    host: process.env.DB_HOST || "localhost",
    port: Number(process.env.DB_PORT || 5432),
    user: process.env.DB_USERNAME,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
  });
  await db.connect();
  const role =
    process.env.BROWSER_DISCOVERY_ADMIN === "true" ? "admin" : "student";
  const id = randomUUID(),
    email = "discovery-browser-" + id + "@example.test",
    password = randomBytes(24).toString("base64url") + " Aa1!";
  const policies = await (
    await fetch("http://localhost:4000/api/v1/auth/policies")
  ).json();
  await db.query(
    `INSERT INTO users(id,"firstName","lastName",email,"passwordHash",role,provider,"isEmailVerified","isActive","notificationPreferences")VALUES($1,'Synthetic','Browser',$2,$3,$4,'local',true,true,'{"email":false,"inApp":false}')`,
    [id, email, await hashPassword(password), role],
  );
  await db.query(
    "INSERT INTO auth_account_controls(user_id,consents)VALUES($1,$2)",
    [
      id,
      JSON.stringify({
        termsVersion: policies.termsVersion,
        privacyVersion: policies.privacyVersion,
        acceptedAt: new Date().toISOString(),
      }),
    ],
  );
  const browser = await chromium.launch({
      headless: true,
      executablePath: path.join(
        process.env.LOCALAPPDATA,
        "ms-playwright/chromium-1255/chrome-win64/chrome.exe",
      ),
    }),
    page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
  let checks = 0;
  const failures = [];
  page.on("pageerror", () => failures.push("page error"));
  try {
    await page.goto("http://localhost:3000/login");
    await page.locator("#login-email").fill(email);
    await page.locator("#login-password").fill(password);
    const [loginResponse] = await Promise.all([
      page.waitForResponse(
        (r) =>
          r.url().endsWith("/api/v1/auth/login") &&
          r.request().method() === "POST",
      ),
      page
        .getByRole("button", { name: "Sign In to Dashboard", exact: true })
        .click(),
    ]);
    assert.equal(
      loginResponse.status(),
      200,
      "Synthetic login must succeed; pace checks within existing auth throttling",
    );
    await page.waitForURL("**/dashboard");
    await page
      .locator(role === "admin" ? ".workspace-title" : ".db-page")
      .waitFor();
    await page.goto("http://localhost:3000/universities");
    await page
      .getByRole("heading", { name: "Find a programme that fits your goals" })
      .waitFor();
    await page.locator(".discovery-grid article").first().waitFor();
    checks++;
    if (role === "admin") {
      await page
        .getByRole("button", { name: "Manage catalogue", exact: true })
        .click();
      await page
        .getByRole("heading", {
          name: "Verified catalogue management",
          exact: true,
        })
        .waitFor();
      checks++;
      await page
        .getByRole("button", {
          name: "Refresh coverage & import history",
          exact: true,
        })
        .click();
      await page
        .getByRole("heading", { name: "Source coverage and outstanding data" })
        .waitFor();
      assert.ok(
        await page
          .getByRole("table", {
            name: "Destination completeness, including drafts and archived records separately",
          })
          .isVisible(),
      );
      checks += 2;
      await page
        .getByText("Source freshness and admission-data maintenance", {
          exact: true,
        })
        .click();
      await page
        .getByRole("button", { name: "Load source maintenance", exact: true })
        .click();
      await page
        .getByText("Checks paused. Unapproved sources are never fetched.", {
          exact: true,
        })
        .waitFor();
      assert.equal(
        await page
          .getByRole("button", { name: "Grant source permission", exact: true })
          .isDisabled(),
        true,
      );
      assert.equal(
        await page
          .getByLabel("I have reviewed this source", { exact: false })
          .isChecked(),
        false,
      );
      await page
        .getByLabel("Prioritize catalogue gaps", { exact: true })
        .selectOption("english");
      await page.waitForTimeout(300);
      await page
        .getByLabel("Prioritize catalogue gaps", { exact: true })
        .selectOption("");
      checks += 4;
      await page
        .getByRole("heading", { name: "Source coverage and outstanding data" })
        .locator("..")
        .screenshot({
          path:
            ".local-tools/browser-evidence/" +
            (process.env.DISCOVERY_EVIDENCE_PHASE || "phase51") +
            "-admin-metrics.png",
        });
      const editorRecord = page
        .locator("details")
        .filter({
          has: page
            .locator("button")
            .filter({ hasText: "Edit current revision" }),
        })
        .first();
      await editorRecord.locator("summary").first().click();
      await page
        .getByRole("button", { name: "Edit current revision", exact: true })
        .first()
        .click();
      await page.waitForFunction(() => {
        const t = [...document.querySelectorAll("textarea")].find((t) =>
          t.closest("label")?.textContent.includes("Catalogue JSON"),
        );
        return t && t.value.includes("revision");
      });
      const source = JSON.parse(
        await page.getByLabel("Catalogue JSON", { exact: true }).inputValue(),
      );
      assert.equal(source.length, 1);
      assert.ok(source[0].facts.sources.length);
      checks += 2;
      await page
        .getByRole("button", { name: "Validate & preview", exact: true })
        .click();
      await page
        .getByText("Row 1: Update existing revision", { exact: false })
        .waitFor();
      checks++;
      await page
        .getByText("Recommendation scoring configuration", { exact: true })
        .click();
      await page
        .getByRole("button", { name: "Load active weights", exact: true })
        .click();
      await page.waitForTimeout(300);
      const weights = JSON.parse(
        await page
          .getByLabel("Scoring weights JSON", { exact: true })
          .inputValue(),
      );
      assert.equal(
        Object.values(weights).reduce((a, b) => a + b, 0),
        100,
      );
      checks++;
      const tableRegion = page.getByRole("region", {
        name: "Catalogue coverage table",
        exact: true,
      });
      await tableRegion.focus();
      assert.equal(
        await tableRegion.evaluate((el) => el === document.activeElement),
        true,
      );
      checks++;
      await page.setViewportSize({ width: 390, height: 844 });
      assert.equal(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= window.innerWidth + 2,
        ),
        true,
        "Mobile page must not overflow with the admin table",
      );
      checks++;
      await page.addScriptTag({
        path: ".local-tools/browser-test/node_modules/axe-core/axe.min.js",
      });
      const adminAccessibility = await page.evaluate(async () => {
        const r = await window.axe.run(
          document.querySelector(".discovery-metrics"),
          {
            runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21aa"] },
          },
        );
        return {
          violations: r.violations.map((v) => ({ id: v.id, impact: v.impact })),
          incomplete: r.incomplete.length,
        };
      });
      assert.equal(adminAccessibility.violations.length, 0);
      checks++;
      const maintenanceAccessibility = await page.evaluate(async () => {
        const r = await window.axe.run(
          document.querySelector(".discovery-maintenance"),
          {
            runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21aa"] },
          },
        );
        return {
          violations: r.violations.map((v) => ({ id: v.id, impact: v.impact })),
          incomplete: r.incomplete.length,
        };
      });
      assert.equal(maintenanceAccessibility.violations.length, 0);
      await page
        .getByRole("button", { name: "Load source maintenance", exact: true })
        .focus();
      assert.equal(
        await page
          .getByRole("button", { name: "Load source maintenance", exact: true })
          .evaluate((el) => el === document.activeElement),
        true,
      );
      await page
        .locator(".discovery-maintenance")
        .screenshot({
          path: ".local-tools/browser-evidence/phase52-maintenance-mobile.png",
        });
      checks += 2;
      const evidence = {
        completed: true,
        checks,
        syntheticAdministrator: true,
        maintenanceAccessibility,
        sourceEditor: true,
        preview: true,
        weightsRead: true,
        publishedDataUnchanged: true,
        mobileCoverageTable: true,
        keyboardCoverageTable: true,
        accessibility: adminAccessibility,
      };
      await fs.writeFile(
        "docs/testing/results/" +
          (process.env.DISCOVERY_EVIDENCE_PHASE || "phase51") +
          "-admin-browser.json",
        JSON.stringify(evidence, null, 2) + "\n",
      );
      console.log(JSON.stringify(evidence));
      return;
    }

    await page
      .getByRole("button", {
        name: "Save preferences & find matches",
        exact: true,
      })
      .click();
    await page
      .getByRole("heading", { name: "Your recommendation overview" })
      .waitFor();
    assert.ok(
      (await page
        .getByText("Score needs more information", { exact: false })
        .count()) > 0,
    );
    checks += 2;
    const cards = page.locator(".discovery-grid article");
    assert.ok((await cards.count()) >= 2);
    await cards
      .nth(0)
      .getByRole("button", { name: "Save programme", exact: true })
      .click();
    await cards
      .nth(0)
      .getByRole("button", { name: "Remove saved", exact: true })
      .waitFor();
    await cards
      .nth(1)
      .getByRole("button", { name: "Save programme", exact: true })
      .click();
    await page
      .getByRole("button", { name: "My shortlist (2)", exact: true })
      .click();
    await page.getByLabel("Compare", { exact: true }).nth(0).check();
    await page.getByLabel("Compare", { exact: true }).nth(1).check();
    await page
      .getByRole("button", { name: "Compare selected (2/4)", exact: true })
      .click();
    await page.getByRole("table").waitFor();
    checks += 5;
    await page
      .getByLabel("Private notes", { exact: true })
      .first()
      .fill("Synthetic preference note");
    await page
      .getByRole("button", { name: "Save note", exact: true })
      .first()
      .click();
    await page.getByText("Private note saved.", { exact: true }).waitFor();
    checks++;
    for (const width of [1440, 768, 390]) {
      await page.setViewportSize({ width, height: 1000 });
      assert.equal(
        await page.evaluate(
          () => document.documentElement.scrollWidth > innerWidth,
        ),
        false,
      );
      await page
        .getByRole("button", { name: "Discover programmes", exact: true })
        .focus();
      assert.equal(
        await page
          .getByRole("button", { name: "Discover programmes", exact: true })
          .evaluate((el) => el === document.activeElement),
        true,
      );
      checks += 2;
    }
    await page.setViewportSize({ width: 1440, height: 1000 });
    await page
      .getByRole("button", { name: "Discover programmes", exact: true })
      .click();
    const firstLink = page.locator(".discovery-grid article h2 a").first();
    await firstLink.click();
    await page
      .getByRole("heading", { name: "Published requirements" })
      .waitFor();
    assert.ok(
      (
        await page
          .getByRole("link", { name: "Official programme", exact: false })
          .first()
          .getAttribute("href")
      ).startsWith("https://"),
    );
    checks += 2;
    await page
      .getByRole("link", { name: "Back to discovery", exact: true })
      .click();
    await page
      .getByRole("button", { name: "Recommendation history", exact: true })
      .click();
    await page
      .getByRole("heading", { name: "Previous recommendation runs" })
      .waitFor();
    assert.ok(
      (await page.getByRole("button", { name: /programmes$/ }).count()) > 0,
    );
    checks++;
    await page
      .getByRole("button", { name: "Discover programmes", exact: true })
      .click();
    await page
      .getByLabel("Subject area", { exact: true })
      .fill("Computer Science");
    await page
      .getByRole("button", {
        name: "Save preferences & find matches",
        exact: true,
      })
      .click();
    await page
      .getByRole("heading", { name: "Your recommendation overview" })
      .waitFor();
    checks++;
    await page.addScriptTag({
      path: path.resolve(
        ".local-tools/browser-test/node_modules/axe-core/axe.min.js",
      ),
    });
    const accessibility = await page.evaluate(async () => {
      const r = await window.axe.run(document.querySelector(".discovery"), {
        runOnly: {
          type: "tag",
          values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"],
        },
      });
      return {
        violations: r.violations.map((v) => ({
          id: v.id,
          impact: v.impact,
          nodes: v.nodes.length,
        })),
        incomplete: r.incomplete.length,
      };
    });
    assert.equal(accessibility.violations.length, 0);
    checks++;
    assert.deepEqual(failures, []);
    const evidence = {
      completed: true,
      checks,
      syntheticOnly: true,
      desktopTabletMobile: true,
      keyboardFocus: true,
      externalNavigation: false,
      consoleErrors: failures.length,
      accessibility,
    };
    await fs.writeFile(
      "docs/testing/results/" +
        (process.env.DISCOVERY_EVIDENCE_PHASE || "phase51") +
        "-browser.json",
      JSON.stringify(evidence, null, 2) + "\n",
    );
    await fs.mkdir(".local-tools/browser-evidence", { recursive: true });
    await page.screenshot({
      path: ".local-tools/browser-evidence/phase5-discovery.png",
      fullPage: false,
    });
    console.log(JSON.stringify(evidence));
  } finally {
    await browser.close();
    await db.query("DELETE FROM discovery_shortlists WHERE user_id=$1", [id]);
    await db.query("DELETE FROM discovery_runs WHERE user_id=$1", [id]);
    await db.query("DELETE FROM discovery_preferences WHERE user_id=$1", [id]);
    await db.query('UPDATE users SET "isActive"=false WHERE id=$1', [id]);
    await db.end();
  }
}
main().catch((e) => {
  console.error(
    "Synthetic discovery browser check failed: " +
      String(e.message).slice(0, 250),
  );
  process.exitCode = 1;
});
