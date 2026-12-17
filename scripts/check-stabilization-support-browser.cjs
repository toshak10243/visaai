// Synthetic-only responsive support and private-upload UI acceptance.
const {
    chromium,
  } = require("../.local-tools/browser-test/node_modules/playwright"),
  { Client } = require("../backend/node_modules/pg"),
  { hashPassword } = require("../backend/dist/auth/passwords"),
  { randomUUID, randomBytes } = require("crypto"),
  assert = require("assert/strict"),
  fs = require("fs/promises"),
  path = require("path");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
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
  let diagnosticPage;
  const ids = [],
    checks = [],
    errors = [],
    a11y = [];
  const dir = ".local-tools/browser-evidence/stakeholder";
  await fs.mkdir(dir, { recursive: true });
  const browser = await chromium.launch({
    headless: true,
    executablePath: path.join(
      process.env.LOCALAPPDATA,
      "ms-playwright/chromium-1255/chrome-win64/chrome.exe",
    ),
  });
  const mark = (s) => checks.push(s);
  try {
    const policies = await (
      await fetch("http://localhost:4000/api/v1/auth/policies")
    ).json();
    async function login(role) {
      const id = randomUUID(),
        email = "stakeholder-browser-" + id + "@example.test",
        password = randomBytes(24).toString("base64url") + " Aa1!";
      ids.push(id);
      await db.query(
        `INSERT INTO users(id,"firstName","lastName",email,"passwordHash",role,provider,"isEmailVerified","isActive","notificationPreferences")VALUES($1,'Synthetic','Support',$2,$3,$4,'local',true,true,'{"email":false,"inApp":false}')`,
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
      page.on("pageerror", (e) => errors.push(e.message.slice(0, 120)));
      await page.goto("http://localhost:3000/login");
      await page.locator("#login-email").fill(email);
      await page.locator("#login-password").fill(password);
      for (let attempt = 0; attempt < 4; attempt++) {
        const response = page.waitForResponse(
          (r) =>
            r.url().endsWith("/auth/login") && r.request().method() === "POST",
        );
        await page
          .getByRole("button", { name: "Sign In to Dashboard", exact: true })
          .click();
        const loginResponse = await response;
        if (loginResponse.status() !== 429) {
          assert.equal(loginResponse.status(), 200);
          break;
        }
        await sleep(30000);
      }
      await page.waitForURL("**/dashboard");
      await page.locator(".workspace-content").waitFor();
      return { id, context, page };
    }
    const student = await login("student"),
      page = student.page;
    diagnosticPage = page;
    const trigger = page.getByRole("button", {
      name: "Talk to Expert",
      exact: true,
    });
    await trigger.waitFor();
    await page.waitForTimeout(150);
    assert(
      await trigger.evaluate((button) => {
        const a = button.getBoundingClientRect();
        return ![
          ...document.querySelectorAll(
            ".workspace-content button,.workspace-content a,.workspace-content input,.workspace-content select,.mobile-shortcuts",
          ),
        ].some((e) => {
          const b = e.getBoundingClientRect();
          return (
            b.width > 0 &&
            b.height > 0 &&
            a.left < b.right &&
            a.right > b.left &&
            a.top < b.bottom &&
            a.bottom > b.top
          );
        });
      }),
    );
    mark("support trigger does not overlap visible primary controls");
    await trigger.click();
    const dialog = page.getByRole("dialog", {
      name: "Talk to a DigiAbroad expert",
    });
    await dialog.waitFor();
    const wa = dialog.getByRole("link", { name: "Chat on WhatsApp" });
    await wa.waitFor();
    const url = new URL(await wa.getAttribute("href"));
    assert.equal(url.pathname, "/919024154995");
    assert.equal(
      url.searchParams.get("text"),
      "Hello DigiAbroad, I need assistance with my study abroad journey.",
    );
    mark("neutral approved WhatsApp link");
    await page.screenshot({ path: dir + "/expert-dialog-desktop.png" });
    await page.setViewportSize({ width: 390, height: 1000 });
    await page.screenshot({ path: dir + "/expert-dialog-mobile.png" });
    await page.setViewportSize({ width: 1440, height: 1000 });
    await page.keyboard.press("Escape");
    await dialog.waitFor({ state: "hidden" });
    assert(await trigger.evaluate((e) => document.activeElement === e));
    mark("support dialog keyboard focus restoration");
    await page.goto("http://localhost:3000/support");
    await page
      .getByRole("heading", { name: "Expert support and document requests" })
      .waitFor();
    await page
      .getByRole("link", { name: "Email support", exact: true })
      .waitFor();
    assert.equal(
      await page
        .getByRole("link", { name: "Email support", exact: true })
        .getAttribute("href"),
      "mailto:digiinksolutions2505@gmail.com",
    );
    mark("approved support contacts");
    const callback = page.locator("#callback");
    assert(!(await callback.locator('input[name="consent"]').isChecked()));
    await callback.locator('input[name="phone"]').fill("+919876543210");
    await callback
      .locator('input[name="preferredTime"]')
      .fill("Tomorrow 14:00 IST");
    await callback.locator('input[name="consent"]').check();
    await callback
      .getByRole("button", { name: "Request callback", exact: true })
      .click();
    await page
      .getByText(
        "Callback requested. Your preferred time is a request, not a confirmed appointment.",
      )
      .waitFor();
    mark("callback explicit consent and receipt");
    await page.evaluate(() => {
      const content = document.querySelector(".workspace-content");
      if (content) content.scrollTop = 0;
    });
    for (const width of [390, 768, 1440]) {
      await page.setViewportSize({ width, height: 1000 });
      await page.waitForTimeout(150);
      assert(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth + 1,
        ),
      );
      await page.screenshot({ path: dir + "/support-" + width + ".png" });
      mark("support viewport " + width);
    }
    const axePath = path.resolve(
      ".local-tools/browser-test/node_modules/axe-core/axe.min.js",
    );
    try {
      await fs.access(axePath);
      await page.addScriptTag({ path: axePath });
      const result = await page.evaluate(async () => {
        const r = await axe.run(document.querySelector(".workspace-content"));
        return {
          violations: r.violations.map((v) => v.id),
          incomplete: r.incomplete.length,
        };
      });
      a11y.push(result);
      assert.deepEqual(result.violations, []);
    } catch (e) {
      if (e.code !== "ENOENT") throw e;
    }
    const requestForm = page.locator("form").filter({
      has: page.getByRole("heading", {
        name: "Request a private document upload link",
        exact: true,
      }),
    });
    await requestForm.getByLabel("Document type").selectOption("resume");
    await requestForm
      .getByLabel("Instructions (optional)")
      .fill("Synthetic UI document request.");
    await requestForm
      .getByRole("button", { name: "Create request", exact: true })
      .click();
    const uploadLink = page.getByRole("link", {
      name: "Open private upload page",
      exact: true,
    });
    await uploadLink.waitFor();
    mark("private request created in browser");
    await uploadLink.click();
    await page
      .getByRole("heading", { name: "Private document upload", exact: true })
      .waitFor();
    await page
      .getByRole("heading", { name: "Resume or CV", exact: true })
      .waitFor();
    assert.equal(new URL(page.url()).hash, "");
    mark("fragment token removed from address bar");
    const code =
      "import sys;sys.path[:0]=" +
      JSON.stringify([
        path.resolve("ai-service/tests"),
        path.resolve("ai-service/.packages"),
      ]) +
      ";from intelligence_fixtures import pdf_fixture;sys.stdout.buffer.write(pdf_fixture(" +
      JSON.stringify(
        "SPECIMEN RESUME\nSynthetic Support\nSoftware Developer\nEmail: synthetic@example.test\nSkills\nPython, JavaScript",
      ) +
      "))";
    const pdf = require("child_process").execFileSync("python", ["-c", code], {
      maxBuffer: 1000000,
    });
    await page.locator('input[name="file"]').setInputFiles({
      name: "SPECIMEN-support.pdf",
      mimeType: "application/pdf",
      buffer: pdf,
    });
    await page
      .getByRole("button", { name: "Upload document securely", exact: true })
      .click();
    await page
      .getByRole("heading", { name: "Upload received", exact: true })
      .waitFor();
    assert(
      !(await page.getByRole("alert").allTextContents()).some((t) =>
        /Reopen the private link|Upload failed/.test(t),
      ),
    );
    mark("scoped upload submission and safe receipt");
    await page.setViewportSize({ width: 390, height: 1000 });
    assert(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth + 1,
      ),
    );
    await page.screenshot({ path: dir + "/private-upload-mobile.png" });
    mark("private upload mobile containment");
    const admin = await login("admin");
    await admin.page.goto("http://localhost:3000/support");
    await admin.page
      .getByRole("heading", { name: "Authorized callback queue" })
      .waitFor();
    assert.equal(
      await admin.page
        .getByRole("button", { name: "Talk to Expert", exact: true })
        .count(),
      0,
    );
    mark("staff callback workspace and student-only widget");
    await admin.context.close();
    await student.context.close();
    assert.deepEqual(errors, []);
    await fs.writeFile(
      "docs/testing/results/stabilization-support-browser.json",
      JSON.stringify(
        {
          checks: checks.length,
          passed: checks,
          pageErrors: errors,
          accessibility: a11y,
          syntheticOnly: true,
          externalNavigation: false,
        },
        null,
        2,
      ) + "\n",
    );
    console.log(
      JSON.stringify({
        checks: checks.length,
        pageErrors: errors,
        accessibility: a11y,
      }),
    );
  } finally {
    if (diagnosticPage && checks.length < 12) {
      await diagnosticPage
        .screenshot({ path: dir + "/stabilization-support-failure.png" })
        .catch(() => {});
      console.log(
        JSON.stringify({
          failurePath: new URL(diagnosticPage.url()).pathname,
          headings: await diagnosticPage.locator("h1").allTextContents(),
          pageErrors: errors,
        }),
      );
    }
    await browser.close();
    if (ids.length) {
      await db.query(
        "UPDATE auth_mail_jobs SET payload=NULL,status='expired' WHERE user_id=ANY($1::uuid[]) AND status='pending'",
        [ids],
      );
      await db.query(
        "UPDATE auth_sessions SET revoked_at=now(),revoke_reason='synthetic_cleanup' WHERE user_id=ANY($1::uuid[]) AND revoked_at IS NULL",
        [ids],
      );
      await db.query(
        "DELETE FROM expert_callback_requests WHERE owner_id=ANY($1::uuid[])",
        [ids],
      );
      await db.query(
        "UPDATE document_requests SET status='cancelled',token_hash=NULL WHERE owner_id=ANY($1::uuid[])",
        [ids],
      );
      await db.query(
        'UPDATE users SET "isActive"=false WHERE id=ANY($1::uuid[])',
        [ids],
      );
    }
    await db.end();
  }
})().catch((e) => {
  console.error("Synthetic stakeholder browser failed:", e.message);
  process.exitCode = 1;
});
