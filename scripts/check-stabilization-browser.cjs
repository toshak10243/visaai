const FRONTEND = process.env.ACCEPTANCE_FRONTEND_URL || "http://localhost:3001";
// Local synthetic-only UI inventory. Screenshots remain ignored; no owner accounts or provider calls.
const {
  chromium,
} = require("../.local-tools/browser-test/node_modules/playwright");
const { Client } = require("../backend/node_modules/pg");
const { hashPassword } = require("../backend/dist/auth/passwords");
const { randomUUID, randomBytes } = require("crypto");
const fs = require("fs/promises"),
  path = require("path");
const assert = require("assert/strict");
const baseline = false,
  navOnly = false;
const widths = baseline
  ? [1440, 390]
  : [360, 390, 430, 768, 1024, 1280, 1440, 1920];
const groups = {
  student: [
    "/dashboard",
    "/onboarding",
    "/profile",
    "/checklist",
    "/checklist/preparation",
    "/documents",
    "/documents/preparation",
    "/financial",
    "/eligibility",
    "/universities",
    "/universities/legacy",
    "/visa-preparation",
    "/applications",
    "/interviews",
    "/sop-lor",
    "/experts",
    "/education-loan",
    "/gic",
    "/university-fees",
    "/accommodation",
    "/international-sim",
    "/academic-support",
    "/career-support",
    "/notifications",
    "/plans",
    "/support",
    "/settings",
    "/settings/security",
    "/support",
  ],
  admin: [
    "/dashboard",
    "/admin/accounts",
    "/consultants",
    "/reviews",
    "/documents/policies",
    "/universities",
    "/eligibility/rules",
    "/visa-preparation",
    "/notifications",
    "/settings",
    "/settings/security",
    "/support",
  ],
  consultant: [
    "/dashboard",
    "/consultants",
    "/reviews",
    "/universities",
    "/eligibility/rules",
    "/visa-preparation",
    "/notifications",
    "/settings",
    "/settings/security",
    "/support",
  ],
};
for (const role of Object.keys(groups))
  groups[role] = [...new Set(groups[role])];
if (navOnly) {
  groups.student = ["/dashboard"];
  groups.admin = ["/dashboard", "/universities"];
  groups.consultant = ["/dashboard", "/universities"];
}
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
  const published = await db.query(
    "SELECT id FROM discovery_programmes WHERE state='published' ORDER BY id LIMIT 1",
  );
  if (published.rows[0])
    for (const routes of Object.values(groups))
      routes.push("/universities/" + published.rows[0].id);
  const browser = await chromium.launch({
    headless: true,
    executablePath: path.join(
      process.env.LOCALAPPDATA,
      "ms-playwright/chromium-1255/chrome-win64/chrome.exe",
    ),
  });
  const ids = [],
    results = [],
    errors = [],
    failures = [],
    accessibility = [],
    interactions = [];
  const phase = process.env.PHASE665_ACCEPTANCE==='true'?"phase665":process.env.PHASE664_ACCEPTANCE==='true'?"phase664":process.env.PHASE663_ACCEPTANCE==='true'?"phase663":process.env.PHASE662_ACCEPTANCE==='true'?"phase662":process.env.PHASE661_ACCEPTANCE==='true'?"phase661":process.env.PHASE66_JOURNEY==='true'?"phase66":"stabilization";
  await fs.mkdir(".local-tools/browser-evidence/ui65-" + phase, {
    recursive: true,
  });
  const policies = await (
    await fetch("http://localhost:4000/api/v1/auth/policies")
  ).json();
  try {
    for (const [role, routes] of Object.entries(groups)) {
      const id = randomUUID(),
        email = "ui65-" + id + "@example.test",
        password = randomBytes(24).toString("base64url") + " Aa1!";
      ids.push(id);
      await db.query(
        'INSERT INTO users(id,"firstName","lastName",email,"passwordHash",role,provider,"isEmailVerified","isActive","notificationPreferences")VALUES($1,\'Synthetic\',\'Reviewer\',$2,$3,$4,\'local\',true,true,\'{"email":false,"inApp":false}\')',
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
      const context = await browser.newContext({
          viewport: { width: 1440, height: 1000 },
        }),
        page = await context.newPage();
      page.on("pageerror", (e) =>
        errors.push({ role, message: e.message.slice(0, 180) }),
      );
      page.on("response", (r) => {
        if (r.status() >= 500 && r.url().startsWith("http://localhost"))
          failures.push({
            role,
            status: r.status(),
            path: new URL(r.url()).pathname,
          });
      });
      await page.goto(`${FRONTEND}/login`);
      await page.locator("#login-email").fill(email);
      await page.locator("#login-password").fill(password);
      await page
        .getByRole("button", { name: "Sign In to Dashboard", exact: true })
        .click();
      await page.waitForURL("**/dashboard");
      for (const route of baseline
        ? routes.filter((r) =>
            [
              "/dashboard",
              "/profile",
              "/documents",
              "/universities",
              "/visa-preparation",
              "/admin/accounts",
              "/reviews",
            ].includes(r),
          )
        : routes) {
        await page.goto(FRONTEND + route);
        await page.locator(".workspace-content").waitFor();
        await page.waitForTimeout(250);
        if (route === "/admin/accounts") {
          await page.getByPlaceholder("Search name or email").fill("ui65-");
          await page
            .getByRole("button", { name: "Search", exact: true })
            .click();
          await page.waitForTimeout(250);
        }
        for (const width of widths) {
          await page.setViewportSize({ width, height: 1000 });
          await page.waitForTimeout(40);
          const measurement = await page.evaluate(() => ({
            pageOverflow: document.documentElement.scrollWidth > innerWidth + 2,
            contentOverflow: (() => {
              const e = document.querySelector(".workspace-content");
              return !!e && e.scrollWidth > e.clientWidth + 2;
            })(),
            font: getComputedStyle(document.body).fontFamily,
          }));
          results.push({ role, route, width, ...measurement });
          if (
            [1440, 390].includes(width) &&
            [
              "/dashboard",
              "/profile",
              "/documents",
              "/universities",
              "/visa-preparation",
              "/admin/accounts",
              "/reviews",
            ].includes(route)
          )
            await page.screenshot({
              path:
                ".local-tools/browser-evidence/ui65-" +
                phase +
                "/" +
                role +
                "-" +
                route.replaceAll("/", "_") +
                "-" +
                width +
                ".png",
              fullPage: false,
            });
        }
        if (
          !baseline &&
          [
            "/dashboard",
            "/profile",
            "/documents",
            "/universities",
            "/visa-preparation",
            "/admin/accounts",
            "/reviews",
            "/settings/security",
            "/support",
          ].includes(route)
        ) {
          await page.addScriptTag({
            path: ".local-tools/browser-test/node_modules/axe-core/axe.min.js",
          });
          const a = await page.evaluate(async () => {
            const r = await window.axe.run(
              document.querySelector(".workspace-shell"),
              {
                runOnly: {
                  type: "tag",
                  values: ["wcag2a", "wcag2aa", "wcag21aa"],
                },
              },
            );
            return {
              violations: r.violations.map((v) => ({
                id: v.id,
                nodes: v.nodes.map((n) => ({
                  target: n.target,
                  summary: n.failureSummary,
                })),
              })),
              incomplete: r.incomplete.length,
              incompleteDetails: r.incomplete.map((v) => ({
                id: v.id,
                nodes: v.nodes.map((n) => ({
                  target: n.target,
                  summary: n.failureSummary,
                  checks: [...n.any, ...n.all, ...n.none].map((c) => ({
                    id: c.id,
                    message: c.message,
                    data: c.data,
                  })),
                })),
              })),
            };
          });
          accessibility.push({ role, route, ...a });
        }
      }
      if (!baseline && role === "student") {
        const ok = (value, name) => {
          assert.ok(value, name);
          interactions.push(name);
        };
        await page.setViewportSize({ width: 1440, height: 1000 });
        await page.goto(`${FRONTEND}/dashboard`);
        const collapse = page.getByRole("button", {
          name: "Toggle sidebar compact mode",
          exact: true,
        });
        await collapse.click();
        await page.waitForTimeout(100);
        ok(
          (await collapse.getAttribute("aria-expanded")) === "false",
          "Sidebar collapse state",
        );
        ok(
          (await page
            .locator(".workspace-sidebar")
            .evaluate((e) => e.getBoundingClientRect().width)) <= 80,
          "Compact sidebar width",
        );
        await collapse.click();
        await page.setViewportSize({ width: 390, height: 844 });
        const menu = page.getByRole("button", {
          name: "Workspace menu",
          exact: true,
        });
        await menu.click();
        await page
          .getByRole("dialog", { name: "DigiAbroad workspace", exact: true })
          .waitFor();
        ok(
          (await page.locator("#workspace-navigation-drawer a").count()) > 20,
          "All student modules reachable in drawer",
        );
        await page.keyboard.press("Escape");
        ok(
          await menu.evaluate((e) => document.activeElement === e),
          "Drawer Escape restores focus",
        );
        const account = page.locator(".account-dropdown summary");
        await account.focus();
        await page.keyboard.press("Enter");
        ok(
          await page
            .getByRole("navigation", { name: "Your account", exact: true })
            .isVisible(),
          "Mobile account access",
        );
        await page.keyboard.press("Escape");
        ok(
          await account.evaluate((e) => document.activeElement === e),
          "Account Escape restores focus",
        );
        await page.goto(`${FRONTEND}/universities`);
        await page
          .getByRole("button", { name: "Search & filters", exact: true })
          .click();
        await page
          .getByRole("dialog", { name: "Find programmes", exact: true })
          .waitFor();
        await page
          .getByLabel("Search programmes", { exact: true })
          .fill("computing");
        await page.getByRole("button", { name: "Done", exact: true }).click();
        ok(
          !(await page
            .getByRole("dialog", { name: "Find programmes", exact: true })
            .isVisible()),
          "Mobile filter drawer opens and closes",
        );
        await page.evaluate(() => document.fonts.ready);
        ok(
          await page.evaluate(() =>
            document.fonts.check('14px "Plus Jakarta Sans"'),
          ),
          "Self-hosted reference font loaded",
        );
      }
      await context.close();
    }
    const guest = await browser.newPage();
    for (const route of [
      "/",
      "/login",
      "/register",
      "/verify-email",
      "/forgot-password",
      "/forgot-username",
      "/reset-password",
      "/accept-invitation",
      "/terms",
      "/privacy",
    ]) {
      if (route === "/forgot-username") continue; // This is an API flow, not an implemented page.
      await guest.goto(FRONTEND + route);
      await guest.waitForTimeout(150);
      for (const width of widths) {
        await guest.setViewportSize({ width, height: 1000 });
        results.push({
          role: "guest",
          route,
          width,
          pageOverflow: await guest.evaluate(
            () => document.documentElement.scrollWidth > innerWidth + 2,
          ),
        });
      }
      if (!baseline && route === "/login") {
        const toggle = guest.getByRole("button", {
          name: "Show password",
          exact: true,
        });
        await toggle.focus();
        await guest.keyboard.press("Enter");
        assert.equal(
          await guest.locator("#login-password").getAttribute("type"),
          "text",
        );
        await guest
          .getByRole("button", { name: "Hide password", exact: true })
          .click();
        assert.equal(
          await guest.locator("#login-password").getAttribute("type"),
          "password",
        );
        interactions.push(
          "Password visibility is named and keyboard accessible",
        );
      }
      if (!baseline && route === "/register") {
        assert.equal(
          await guest.locator("input[name=termsAccepted]").isChecked(),
          false,
        );
        assert.equal(
          await guest.locator("input[name=privacyAccepted]").isChecked(),
          false,
        );
        assert.equal(
          await guest.locator("input[name=marketingConsent]").isChecked(),
          false,
        );
        interactions.push("Legal and marketing consent remain unchecked");
      }
      if (
        !baseline &&
        [
          "/login",
          "/register",
          "/forgot-password",
          "/reset-password",
          "/verify-email",
        ].includes(route)
      ) {
        await guest.addScriptTag({
          path: ".local-tools/browser-test/node_modules/axe-core/axe.min.js",
        });
        const a = await guest.evaluate(async () => {
          const r = await window.axe.run(document, {
            runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21aa"] },
          });
          return {
            violations: r.violations.map((v) => ({
              id: v.id,
              nodes: v.nodes.map((n) => ({
                target: n.target,
                summary: n.failureSummary,
              })),
            })),
            incomplete: r.incomplete.length,
            incompleteDetails: r.incomplete.map((v) => ({
              id: v.id,
              nodes: v.nodes.map((n) => ({
                target: n.target,
                summary: n.failureSummary,
                checks: [...n.any, ...n.all, ...n.none].map((c) => ({
                  id: c.id,
                  message: c.message,
                  data: c.data,
                })),
              })),
            })),
          };
        });
        accessibility.push({ role: "guest", route, ...a });
      }
      if (["/login", "/register"].includes(route))
        await guest.screenshot({
          path:
            ".local-tools/browser-evidence/ui65-" +
            phase +
            "/guest-" +
            route.slice(1) +
            "-1920.png",
        });
    }
    await guest.close();
    const report = {
      phase,
      syntheticOnly: true,
      viewports: widths,
      routeRolePairs: new Set(results.map((r) => r.role + r.route)).size,
      checks: results.length,
      overflow: results.filter((r) => r.pageOverflow || r.contentOverflow),
      errors,
      serverFailures: failures,
      accessibility,
      externalGeneration: false,
      interactions,
    };
    await fs.writeFile(
      "docs/testing/results/phase65-" + phase + "-browser.json",
      JSON.stringify(report, null, 2) + "\n",
    );
    console.log(
      JSON.stringify({
        phase,
        checks: report.checks,
        routeRolePairs: report.routeRolePairs,
        overflow: report.overflow,
        errors,
        serverFailures: failures,
        axeViolationScopes: accessibility
          .filter((a) => a.violations.length)
          .map((a) => ({
            role: a.role,
            route: a.route,
            ids: a.violations.map((v) => v.id),
          })),
      }),
    );
    assert.equal(report.overflow.length, 0, "Page containment");
    assert.equal(errors.length, 0, "Page errors");
    assert.equal(failures.length, 0, "Server failures");
    assert.equal(
      accessibility.filter((a) => a.violations.length).length,
      0,
      "Axe violations",
    );
  } finally {
    await browser.close();
    if (ids.length)
      await db.query(
        'UPDATE users SET "isActive"=false WHERE id=ANY($1::uuid[])',
        [ids],
      );
    await db.end();
  }
}
main().catch((e) => {
  console.error(
    "Synthetic UI inventory failed: " + String(e.message).slice(0, 250),
  );
  process.exitCode = 1;
});
