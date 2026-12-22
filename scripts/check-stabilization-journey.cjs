const FRONTEND = process.env.ACCEPTANCE_FRONTEND_URL || "http://localhost:3001";
// One real local browser student across existing phases. Synthetic-only; no SMTP or external AI.
const {
  chromium,
} = require("../.local-tools/browser-test/node_modules/playwright");
const { Client } = require("../backend/node_modules/pg");
const { createDecipheriv, randomUUID, randomBytes } = require("crypto");
const fs = require("fs/promises"),
  path = require("path"),
  assert = require("assert/strict");
const sharp = require("../backend/node_modules/sharp");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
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
  const browser = await chromium.launch({
    headless: true,
    executablePath: path.join(
      process.env.LOCALAPPDATA,
      "ms-playwright/chromium-1255/chrome-win64/chrome.exe",
    ),
  });
  const context = await browser.newContext({
      viewport: { width: 1440, height: 1000 },
    }),
    page = await context.newPage();
  const email = "qa-journey-" + randomUUID() + "@example.test",
    password = randomBytes(24).toString("base64url") + " River 83!",
    checks = [],
    errors = [],
    timings = [],
    network = [];
  let owner,
    token = "",
    completed = false,
    stage = "registration";
  page.on("pageerror", (e) => errors.push(e.message.slice(0, 140)));
  page.on("request", (r) => {
    if (
      r.url().startsWith("http://localhost:4000/api/v1/") &&
      r.headers().authorization?.startsWith("Bearer ")
    )
      token = r.headers().authorization.slice(7);
  });
  page.on("response", (r) => {
    if (r.url().startsWith("http://localhost") && r.status() >= 500)
      network.push({ path: new URL(r.url()).pathname, status: r.status() });
  });
  const mark = (s) => {
    checks.push(s);
    console.log(s);
  };
  const dir = ".local-tools/browser-evidence/stabilization";
  await fs.mkdir(dir, { recursive: true });
  const call = async (method, route, body) => {
    const start = performance.now();
    const r = await context.request.fetch(
      "http://localhost:4000/api/v1" + route,
      {
        method,
        headers: {
          Origin: FRONTEND,
          Authorization: "Bearer " + token,
        },
        data: body,
      },
    );
    assert(r.ok(), method + " " + route + " " + r.status());
    timings.push({
      operation: route.replace(/[0-9a-f-]{36}/g, ":id"),
      ms: performance.now() - start,
    });
    return r.json();
  };
  const savePortfolio = async () => {
    await page
      .getByRole("button", { name: "Save and continue", exact: true })
      .click();
    await page.waitForFunction(() =>
      [...document.querySelectorAll(".profile-actions [role=status]")].some(
        (e) => e.textContent === "Saved",
      ),
    );
  };
  try {
    const health = await (
      await fetch("http://localhost:4000/api/v1/health")
    )
      .json()
      .catch(() => ({}));
    void health;
    await page.goto(`${FRONTEND}/register`);
    for (const [name, value] of Object.entries({
      firstName: "Synthetic",
      lastName: "Journey",
      email,
      phone: "+919876543210",
      password,
      confirmPassword: password,
    }))
      await page.locator('[name="' + name + '"]').fill(value);
    await page.locator("[name=targetCountry]").selectOption("CA");
    await page.locator("[name=termsAccepted]").check();
    await page.locator("[name=privacyAccepted]").check();
    assert(!(await page.locator("[name=marketingConsent]").isChecked()));
    await page
      .getByRole("button", { name: "Create Account", exact: true })
      .click();
    await page.waitForURL("**/verify-email?*");
    const row = await db.query("SELECT id FROM users WHERE email=$1", [email]);
    owner = row.rows[0].id;
    // Authorized test mechanism: read ONLY this synthetic recipient's encrypted outbox.
    // Production verification endpoint still consumes its actual HMAC-protected challenge.
    let code;
    const mail = await db.query(
      "SELECT payload FROM auth_mail_jobs WHERE user_id=$1 AND payload IS NOT NULL ORDER BY created_at DESC LIMIT 1",
      [owner],
    );
    if (mail.rows[0]) {
      const b = Buffer.from(mail.rows[0].payload, "base64"),
        d = createDecipheriv(
          "aes-256-gcm",
          Buffer.from(process.env.AUTH_MAIL_ENCRYPTION_KEY, "hex"),
          b.subarray(0, 12),
        );
      d.setAuthTag(b.subarray(12, 28));
      code = JSON.parse(
        Buffer.concat([d.update(b.subarray(28)), d.final()]).toString(),
      ).text.match(/\b\d{6}\b/)[0];
    } else {
      // The live acceptance worker may already have erased the reserved-recipient mail.
      // Issue a fresh REAL challenge using the existing service with an in-memory mail sink.
      // Advance only this run's synthetic cooldown; no verification flags or digest fabricated.
      const { DataSource } = require("../backend/node_modules/typeorm"),
        { ConfigService } = require("../backend/node_modules/@nestjs/config"),
        {
          AuthSecurityService,
        } = require("../backend/dist/auth/auth-security.service");
      const source = new DataSource({
        type: "postgres",
        host: process.env.DB_HOST || "localhost",
        port: Number(process.env.DB_PORT || 5432),
        username: process.env.DB_USERNAME,
        password: process.env.DB_PASSWORD,
        database: process.env.DB_NAME,
      });
      await source.initialize();
      try {
        await db.query(
          "UPDATE auth_challenges SET created_at=now()-interval '2 minutes' WHERE user_id=$1",
          [owner],
        );
        const security = new AuthSecurityService(
          source,
          new ConfigService({ ...process.env, AUTH_EMAIL_ENABLED: "false" }),
          {},
        );
        const enqueue = security.enqueue.bind(security);
        security.enqueue = async (uid, message, tx, ...args) => {
          assert.equal(uid, owner);
          assert.equal(message.to, email);
          code = message.text.match(/\b\d{6}\b/)[0];
          return enqueue(uid, message, tx, ...args);
        };
        await security.requestCode(email, "synthetic-journey-" + owner);
      } finally {
        await source.destroy();
      }
    }
    assert(code, "Actual synthetic challenge code required");
    await page.locator("#email-code").fill(code);
    await page
      .getByRole("button", { name: "Verify email", exact: true })
      .click();
    await page.waitForURL("**/dashboard");
    mark(
      "real registration, unchecked marketing, actual OTP challenge consumption",
    );
    await db.query(
      'UPDATE users SET "notificationPreferences"=\'{"email":false,"inApp":true}\' WHERE id=$1',
      [owner],
    );
    stage = "onboarding";
    await page.goto(`${FRONTEND}/onboarding`);
    await page
      .getByRole("heading", { name: "Build your study profile" })
      .waitFor();
    const records = [
      { primaryCountry: "Canada" },
      {
        nationality: "Indian",
        residenceCountry: "India",
        city: "Synthetic city",
        contactMethod: "Email",
      },
      {
        qualification: "Bachelor",
        institution: "Synthetic University",
        country: "India",
        programme: "Computer Science",
        status: "Completed",
        gradingSystem: "Percentage",
        score: "74",
        maximumScore: "100",
      },
      { testType: "Not taken", status: "Not taken" },
      { type: "Fresher" },
      {
        qualificationLevel: "Master",
        fieldOfStudy: "Computing",
        intake: "Undecided",
      },
      { currency: "CAD", fundingSource: "Self-funded", overallBudget: "30000" },
      { type: "No prior history", reviewed: true },
    ];
    for (let i = 0; i < records.length; i++) {
      if (
        await page
          .getByRole("button", {
            name: /^(Start this section|Add first record)$/,
          })
          .count()
      )
        await page
          .getByRole("button", {
            name: /^(Start this section|Add first record)$/,
          })
          .click();
      for (const [key, value] of Object.entries(records[i])) {
        const control = page.locator("#portfolio-0-" + key);
        await control.waitFor();
        if (await control.evaluate((e) => e.tagName === "SELECT"))
          await control.selectOption(String(value));
        else if (typeof value === "boolean") await control.setChecked(value);
        else await control.fill(value);
      }
      if (i < 7) await savePortfolio();
      else {
        await page
          .getByRole("button", { name: "Finish onboarding", exact: true })
          .click();
        await page.waitForURL("**/dashboard");
      }
    }
    const portfolio = await call("GET", "/profiles/portfolio");
    assert.equal(portfolio.completion.percentage, 100);
    assert(portfolio.completedAt);
    mark(
      "all eight onboarding sections saved through browser, 100% information completion",
    );
    stage = "academic upload and review";
    await page.goto(`${FRONTEND}/documents`);
    await page.locator("#vault-upload-type").selectOption("marksheet_12");
    await page.getByLabel(/^Automatically extract information/).uncheck();
    const image = await sharp(
      Buffer.from(
        '<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="900"><rect width="100%" height="100%" fill="white"/><g font-size="42"><text x="50" y="80">SPECIMEN MARKSHEET</text><text x="50" y="170">Student Name: Synthetic Journey</text><text x="50" y="260">Institution: Synthetic University</text><text x="50" y="350">Obtained Marks: 370</text><text x="50" y="440">Maximum Marks: 500</text><text x="50" y="530">Percentage: 74%</text></g></svg>',
      ),
    )
      .png()
      .toBuffer();
    await page.locator("#vault-file-input").setInputFiles({
      name: "SPECIMEN-academic.png",
      mimeType: "image/png",
      buffer: image,
    });
    await page
      .getByRole("button", { name: "Upload / retry queued files", exact: true })
      .click();
    await page
      .getByRole("link", { name: "Extraction & review", exact: true })
      .first()
      .click();
    await page
      .getByText("Security scan passed", { exact: true })
      .waitFor({ timeout: 60000 });
    await page
      .getByRole("button", { name: "Extract information", exact: true })
      .click();
    await page.locator("#ocr-fullName").waitFor({ timeout: 120000 });
    const academicId = new URL(page.url()).pathname.split("/")[2];
    await page.locator("#ocr-fullName").fill("Synthetic Journey Reviewed");
    await page.getByRole("button", { name: "Save draft", exact: true }).click();
    await sleep(750);
    await page.reload();
    await page.locator("#ocr-fullName").waitFor();
    assert.equal(
      await page.locator("#ocr-fullName").inputValue(),
      "Synthetic Journey Reviewed",
    );
    await page
      .getByRole("button", { name: "Confirm information", exact: true })
      .click();
    await sleep(750);
    await page
      .getByRole("button", { name: "Choose profile record", exact: true })
      .click();
    await page
      .locator("#reconcile-record")
      .selectOption(portfolio.records.education[0].id);
    await page.locator("#reconcile-field").selectOption("percentage");
    await page
      .getByRole("button", {
        name: "Apply this field to selected record",
        exact: true,
      })
      .click();
    await sleep(750);
    assert.equal(
      Number(
        (await call("GET", "/profiles/portfolio")).records.education[0].score,
      ),
      74,
    );
    mark(
      "actual image upload, clean ClamAV, native OCR, saved correction, explicit confirmation and reconciliation",
    );
    await page.goto(`${FRONTEND}/documents/preparation`);
    const card = page.locator("article").filter({
      has: page.locator('a[href="/documents/' + academicId + '/review"]'),
    });
    const downloadPromise = page.waitForEvent("download");
    await card
      .getByRole("button", { name: "Download preparation report", exact: true })
      .click();
    const download = await downloadPromise;
    assert(
      (await fs.readFile(await download.path(), "utf8")).includes(
        "Synthetic Journey Reviewed",
      ),
    );
    mark(
      "preparation export contains current extraction and persisted correction",
    );
    stage = "recommendations";
    await page.goto(`${FRONTEND}/universities`);
    await page
      .getByRole("button", {
        name: "Save preferences & find matches",
        exact: true,
      })
      .click();
    await page
      .getByRole("heading", { name: "Your recommendation overview" })
      .waitFor();
    const cards = page.locator(".discovery-grid article");
    assert((await cards.count()) >= 2);
    for (let i = 0; i < 2; i++) {
      await cards
        .nth(i)
        .getByRole("button", { name: "Save programme", exact: true })
        .click();
      await cards
        .nth(i)
        .getByRole("button", { name: "Remove saved", exact: true })
        .waitFor();
    }
    await page
      .getByRole("button", { name: "My shortlist (2)", exact: true })
      .click();
    for (let i = 0; i < 2; i++)
      await page.getByLabel("Compare", { exact: true }).nth(i).check();
    await page
      .getByRole("button", { name: "Compare selected (2/4)", exact: true })
      .click();
    await page.getByRole("table").waitFor();
    mark(
      "saved-profile recommendations, shortlist and side-by-side comparison",
    );
    stage = "private request and resume";
    await page.goto(`${FRONTEND}/support`);
    const form = page.locator("form").filter({
      has: page.getByRole("heading", {
        name: "Request a private document upload link",
        exact: true,
      }),
    });
    await form.getByLabel("Document type").selectOption("resume");
    await form
      .getByRole("button", { name: "Create request", exact: true })
      .click();
    await page
      .getByRole("link", { name: "Open private upload page", exact: true })
      .click();
    await page
      .getByRole("heading", { name: "Resume or CV", exact: true })
      .waitFor();
    assert(!new URL(page.url()).hash);
    const codePython =
      "import sys;sys.path[:0]=" +
      JSON.stringify([
        path.resolve("ai-service/tests"),
        path.resolve("ai-service/.packages"),
      ]) +
      ";from intelligence_fixtures import pdf_fixture;sys.stdout.buffer.write(pdf_fixture(" +
      JSON.stringify(
        "SPECIMEN RESUME\nSynthetic Journey\nSoftware Developer\nEmail: synthetic@example.test\nSkills\nPython, React, SQL",
      ) +
      "))";
    const pdf = require("child_process").execFileSync("python", [
      "-c",
      codePython,
    ]);
    await page.locator("input[name=autoExtract]").check();
    await page.locator("input[name=file]").setInputFiles({
      name: "SPECIMEN-resume.pdf",
      mimeType: "application/pdf",
      buffer: pdf,
    });
    await page
      .getByRole("button", { name: "Upload document securely", exact: true })
      .click();
    await page
      .getByRole("heading", { name: "Upload received", exact: true })
      .waitFor();
    const found = await db.query(
      'SELECT id FROM documents WHERE "userId"=$1 AND "documentType"=\'resume\' ORDER BY "createdAt" DESC LIMIT 1',
      [owner],
    );
    const resume = found.rows[0];
    assert(resume);
    await page.goto(`${FRONTEND}/documents/` + resume.id + "/review");
    let recovered = false;
    for (let attempt = 0; attempt < 120; attempt++) {
      if (await page.locator("#ocr-fullName").count()) break;
      const retry = page.getByRole("button", {
        name: "Retry security scan",
        exact: true,
      });
      if ((await retry.count()) && !recovered) {
        await retry.click();
        recovered = true;
      }
      await sleep(2000);
    }
    await page.locator("#ocr-fullName").waitFor({ timeout: 30000 });
    mark(
      "authenticated private-link resume upload follows clean scan and local extraction",
    );
    // Isolated failure fixture changes ONLY this run's synthetic file to a blocked state.
    // The retry must perform a fresh real scan; never fabricate a clean result.
    await db.query(
      "UPDATE document_file_versions SET state='SCAN_FAILED',scan_result=NULL WHERE document_id=$1 AND owner_id=$2 AND state='READY'",
      [resume.id, owner],
    );
    await page.reload();
    await page
      .getByRole("button", { name: "Retry security scan", exact: true })
      .waitFor();
    assert(
      await page
        .getByRole("button", { name: "Reprocess document", exact: true })
        .isDisabled()
        .catch(() => true),
    );
    await page
      .getByRole("button", { name: "Retry security scan", exact: true })
      .click();
    await page
      .getByText("Security scan passed", { exact: true })
      .waitFor({ timeout: 90000 });
    mark(
      "isolated failed-scan fixture recovers through protected retry and real ClamAV",
    );

    stage = "visa";
    if(process.env.PHASE66_JOURNEY==='true')await require('./phase66-journey-extension.cjs')({page,db,owner,call,mark,academicId});
    await page.goto(`${FRONTEND}/visa-preparation`);
    await page
      .getByRole("heading", {
        name: "Visa eligibility & financial assessment",
        exact: true,
      })
      .waitFor();
    const save = async () => {
      const b = page.getByRole("button", { name: "Save draft", exact: true });
      await b.waitFor();
      await page.waitForFunction(
        () =>
          ![...document.querySelectorAll("button")].find(
            (e) => e.textContent === "Save draft",
          )?.disabled,
      );
      await Promise.all([
        page.waitForResponse(
          (r) =>
            r.url().includes("/visa-preparation/cases") &&
            ["POST", "PUT"].includes(r.request().method()) &&
            r.ok(),
        ),
        b.click(),
      ]);
    };
    const step = async (n) =>
      page.getByRole("button", { name: n, exact: true }).click();
    await page.getByLabel("Destination", { exact: false }).selectOption("CA");
    await page
      .getByLabel("institution", { exact: true })
      .fill("Synthetic University");
    await page
      .getByLabel("programme", { exact: true })
      .fill("Synthetic course");
    await save();
    await step("2. Admission & circumstances");
    await page
      .getByLabel("Course duration in months", { exact: true })
      .fill("12");
    await page
      .getByLabel("Studying in Quebec", { exact: false })
      .selectOption("false");
    await save();
    await step("4. Financial plan");
    await page
      .getByLabel("Cost currency", { exact: false })
      .selectOption("CAD");
    await page
      .getByLabel("Tuition basis", { exact: false })
      .selectOption("annual");
    await page.getByLabel("Fee academic year", { exact: true }).fill("2027");
    for (const [label, value] of Object.entries({
      "Tuition obligation for the stated period": "10000",
      "Tuition already paid (including deposits)": "1000",
      "Estimated living expenses": "12000",
      "Travel / return transport": "1000",
    }))
      await page.getByLabel(label, { exact: true }).fill(value);
    await save();
    await step("6. Sponsors & family");
    await page
      .getByLabel("dependants accompanying (enter 0 if none)", { exact: true })
      .fill("0");
    await save();
    await step("5. Funding sources");
    await page
      .getByRole("button", { name: "Add funding source", exact: true })
      .click();
    await page
      .getByLabel("assetRef", { exact: true })
      .fill("synthetic-savings");
    await page.getByLabel("owner", { exact: true }).fill("Synthetic student");
    await page.getByLabel("amount", { exact: true }).fill("10000");
    await page
      .getByLabel("Availability status", { exact: false })
      .selectOption("available");
    await save();
    await page
      .getByRole("button", {
        name: "Run published-requirement assessment",
        exact: true,
      })
      .click();
    await page
      .getByRole("region", { name: "Assessment result", exact: true })
      .waitFor();
    assert(
      await page
        .getByText(
          "Accepted-funding shortfall: requires evidence/acceptability review.",
          { exact: false },
        )
        .isVisible(),
    );
    const visaDownload = page.waitForEvent("download");
    await page
      .getByRole("button", {
        name: "Download private preparation report",
        exact: true,
      })
      .click();
    assert(
      (await fs.readFile(await (await visaDownload).path(), "utf8")).includes(
        "Requirement findings",
      ),
    );
    mark(
      "saved financial plan, declared funding, conservative visa assessment and private report",
    );
    stage = "callback and restoration";
    await page.goto(`${FRONTEND}/dashboard`);
    await page
      .getByRole("button", { name: "Talk to Expert", exact: true })
      .click();
    await page
      .getByRole("dialog", { name: "Talk to a DigiAbroad expert" })
      .waitFor();
    await page.keyboard.press("Escape");
    await page.goto(`${FRONTEND}/support`);
    const cb = page.locator("#callback");
    await cb.locator("[name=phone]").fill("+919876543210");
    await cb.locator("[name=preferredTime]").fill("Tomorrow 14:00 IST");
    assert(!(await cb.locator("[name=consent]").isChecked()));
    await cb.locator("[name=consent]").check();
    await cb
      .getByRole("button", { name: "Request callback", exact: true })
      .click();
    await page
      .getByText(
        "Callback requested. Your preferred time is a request, not a confirmed appointment.",
      )
      .waitFor();
    await page.goto(`${FRONTEND}/settings/security`);
    await page.locator(".account-dropdown summary").click();
    await page
      .getByRole("navigation", { name: "Your account", exact: true })
      .getByRole("button", { name: "Logout", exact: true })
      .click();
    await page.waitForURL("**/login");
    await page.locator("#login-email").fill(email);
    await page.locator("#login-password").fill(password);
    const loginResult = page.waitForResponse(
      (r) => r.url().endsWith("/auth/login") && r.request().method() === "POST",
    );
    await page
      .getByRole("button", { name: "Sign In to Dashboard", exact: true })
      .click();
    token = (await (await loginResult).json()).accessToken;
    await page.waitForURL("**/dashboard");
    const restored = await call("GET", "/profiles/portfolio");
    assert.equal(restored.completion.percentage, 100);
    assert.equal((await call("GET", "/discovery/saved")).length, 2);
    mark(
      "consent callback and logout/login retain portfolio and private shortlist",
    );
    assert.deepEqual(errors, []);
    assert.deepEqual(network, []);
    completed = true;
  } finally {
    await page
      .screenshot({ path: dir + "/journey-last-state.png" })
      .catch(() => {});
    await fs.writeFile(
      process.env.PHASE663_ACCEPTANCE==='true'?"docs/testing/results/phase663-journey.json":process.env.PHASE662_ACCEPTANCE==='true'?"docs/testing/results/phase662-journey.json":process.env.PHASE661_ACCEPTANCE==='true'?"docs/testing/results/phase661-journey.json":process.env.PHASE66_JOURNEY==='true'?"docs/testing/results/phase66-journey.json":"docs/testing/results/stabilization-journey.json",
      JSON.stringify(
        {
          completed,
          stage,
          checks,
          errors,
          serverFailures: network,
          timings,
          syntheticOnly: true,
          externalGeneration: false,
          actualInboxDelivery: false,
        },
        null,
        2,
      ) + "\n",
    );
    await context.close();
    await browser.close();
    if (!owner) {
      const r = await db.query("SELECT id FROM users WHERE email=$1", [email]);
      owner = r.rows[0]?.id;
    }
    if (owner) {
      await db.query(
        "UPDATE auth_mail_jobs SET status='expired',payload=NULL WHERE user_id=$1 AND status='pending'",
        [owner],
      );
      await db.query(
        "UPDATE auth_sessions SET revoked_at=now(),revoke_reason='qa_cleanup' WHERE user_id=$1 AND revoked_at IS NULL",
        [owner],
      );
      await db.query("DELETE FROM expert_callback_requests WHERE owner_id=$1", [
        owner,
      ]);
      await db.query(
        "UPDATE document_requests SET status='cancelled',token_hash=NULL WHERE owner_id=$1",
        [owner],
      );
      await db.query('UPDATE users SET "isActive"=false WHERE id=$1', [owner]);
    }
    await db.end();
  }
  console.log(JSON.stringify({ completed, checks: checks.length }));
}
main().catch((e) => {
  console.error("Synthetic journey failed: " + e.message.slice(0, 220));
  process.exitCode = 1;
});
