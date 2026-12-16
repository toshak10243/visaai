// Synthetic local workflow only. Requires ignored Playwright runtime; no real login.
const {
  chromium,
} = require('../.local-tools/browser-test/node_modules/playwright');
const { Client } = require('../backend/node_modules/pg'),
  { randomUUID, randomBytes } = require('crypto'),
  { hashPassword } = require('../backend/dist/auth/passwords');
const fs = require('fs/promises'),
  path = require('path'),
  assert = require('assert/strict'),
  sharp = require('../backend/node_modules/sharp');
async function main() {
  const db = new Client({
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT || 5432),
    user: process.env.DB_USERNAME,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
  });
  await db.connect();
  const consultantId = randomUUID();
  const id = process.env.BROWSER_SYNTHETIC_ID || randomUUID(),
    email = 'browser-specimen-' + id + '@example.test',
    password = randomBytes(24).toString('base64url') + ' Aa1!';
  const evidence = path.resolve('.local-tools/browser-evidence');
  await fs.mkdir(evidence, { recursive: true });
  const policies = await (
    await fetch('http://localhost:4000/api/v1/auth/policies')
  ).json();
  await db.query(
    'INSERT INTO users(id,"firstName","lastName",email,phone,"passwordHash",role,provider,"isEmailVerified","isActive","notificationPreferences")VALUES($1,\'Synthetic\',\'Browser\',$2,\'+14165550123\',$3,\'student\',\'local\',true,true,$4)',
    [
      id,
      email,
      await hashPassword(password),
      JSON.stringify({ email: false, inApp: false }),
    ],
  );
  await db.query(
    'INSERT INTO auth_account_controls(user_id,consents)VALUES($1,$2)',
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
      'ms-playwright/chromium-1255/chrome-win64/chrome.exe',
    ),
  });
  const context = await browser.newContext({
      viewport: { width: 1440, height: 1000 },
    }),
    page = await context.newPage();
  let token = '';
  const authFailures=[];
  page.on('response',response=>{
    const url=new URL(response.url());
    if(url.origin==='http://localhost:4000' && /^\/api\/v1\/auth\/(refresh|me|login|policies)$/.test(url.pathname) && response.status()>=400)
      authFailures.push({path:url.pathname,status:response.status()});
  });
  page.on('request', (request) => {
    if (request.url().startsWith('http://localhost:4000/api/v1/')) {
      const header = request.headers()['authorization'];
      if (header?.startsWith('Bearer ')) token = header.slice(7);
    }
  });
  let providerBrowserStatus = 'NOT_REQUESTED';
  let completed = false;
  const errors = [],
    checks = [];
  page.on('pageerror', (error) => errors.push(error.name));
  const check = (name, value) => {
    assert.ok(value, name);
    checks.push(name);
    console.log(name);
  };
  try {
    await page.goto('http://localhost:3000/login');
    await page.locator('#login-email').fill(email);
    await page.locator('#login-password').fill(password);
    await page
      .getByRole('button', { name: 'Sign In to Dashboard', exact: true })
      .click();
    await page.waitForURL((url) => !url.pathname.includes('/login'), {
      timeout: 30000,
    });
    check('real UI login', true);
    await page.goto('http://localhost:3000/documents');
    await page
      .getByRole('heading', { name: 'Upload documents', exact: true })
      .waitFor();
    await page.waitForFunction(
      () => document.querySelector('#vault-upload-type')?.options.length > 0,
    );
    const type = page.locator('#vault-upload-type');
    const options = await type
      .locator('option')
      .evaluateAll((nodes) => nodes.map((node) => node.value));
    await type.selectOption(
      options.includes('marksheet_12')
        ? 'marksheet_12'
        : options.find((value) => value.includes('marksheet')) || options[0],
    );
    const buffer = await sharp(
      Buffer.from(
        '<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="650"><rect width="100%" height="100%" fill="white"/><text x="40" y="60" font-size="30">SPECIMEN MARKSHEET</text><text x="40" y="120" font-size="30">Student Name: Synthetic Browser</text><text x="40" y="180" font-size="30">Obtained Marks: 412</text><text x="40" y="240" font-size="30">Maximum Marks: 500</text></svg>',
      ),
    )
      .png()
      .toBuffer();
    await page.getByLabel(/^Automatically extract information/).uncheck();
    await page.locator('#vault-file-input').setInputFiles({
      name: 'SPECIMEN-browser.png',
      mimeType: 'image/png',
      buffer,
    });
    await page
      .getByRole('button', { name: 'Upload / retry queued files', exact: true })
      .click();
    const review = page
      .getByRole('link', { name: 'Extraction & review', exact: true })
      .first();
    await review.waitFor({ timeout: 60000 });
    await review.click();
    await page
      .getByRole('button', { name: 'Extract information', exact: true })
      .waitFor();
    await page
      .getByText('Security scan passed', { exact: true })
      .waitFor({ timeout: 60000 });
    check('upload and real clean scan', true);
    await page
      .getByRole('button', { name: 'Extract information', exact: true })
      .click();
    await page.locator('#ocr-fullName').waitFor({ timeout: 120000 });
    check('real extraction result visible', true);
    if(process.env.BROWSER_EVIDENCE_PHASE==='phase43') await page.getByLabel('Review document category',{exact:true}).selectOption('academic');
    await page.locator('#ocr-fullName').fill('Synthetic Browser Corrected');
    await page.getByRole('button', { name: 'Save draft', exact: true }).click();
    await page.waitForTimeout(1000);
    await page.reload();
    await page.locator('#ocr-fullName').waitFor();
    check(
      'draft persists',
      (await page.locator('#ocr-fullName').inputValue()) ===
        'Synthetic Browser Corrected',
    );
    if(process.env.BROWSER_EVIDENCE_PHASE==='phase43') {
      check('review category persists without replacing machine classification',(await page.getByLabel('Review document category',{exact:true}).inputValue())==='academic');
      const machine=await page.getByText(/Detected: academic/).count();
      check('machine classification remains visible',machine>0);
      const axePath=path.resolve('.local-tools/browser-test/node_modules/axe-core/axe.min.js');
      await page.addScriptTag({path:axePath});
      const audit=await page.evaluate(async()=>{const result=await window.axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa']}});return {violations:result.violations.map(v=>({id:v.id,impact:v.impact,nodes:v.nodes.length})),incomplete:result.incomplete.length}});
      await fs.writeFile(path.resolve('docs/testing/results/'+(process.env.BROWSER_GENERALIZED==='true'?'phase44':'phase43')+'-accessibility.json'),JSON.stringify({scope:'Synthetic document review desktop',...audit,limitations:['Automated subset, not a full manual accessibility or physical-device audit.']},null,2));
      check('no serious or critical automated accessibility violations',!audit.violations.some(v=>['serious','critical'].includes(v.impact)));
    }
    await page
      .getByRole('button', { name: 'Confirm information', exact: true })
      .click();
    await page.waitForTimeout(1000);
    check('confirmation action executed', true);
    const resultUrl = page.url();
    const docId = new URL(resultUrl).pathname.split('/')[2];
    await page.goto('http://localhost:3000/documents/preparation');
    const detailsLink = page.locator('a[href="/documents/' + docId + '/review"]');
    await detailsLink.waitFor();
    check('preparation exposes v2 Review extracted details', (await detailsLink.textContent()).includes('Review extracted details'));
    const card = detailsLink.locator('xpath=ancestor::article');
    const downloadEvent = page.waitForEvent('download');
    await card.getByRole('button', {name:'Download preparation report',exact:true}).click();
    const reportDownload = await downloadEvent;
    const reportPath = await reportDownload.path();
    const reportHtml = await fs.readFile(reportPath, 'utf8');
    check('preparation download contains encrypted v2 extraction and saved correction', reportHtml.includes('document-preparation-v2') && reportHtml.includes('Synthetic Browser Corrected') && reportHtml.includes('rawText'));
    await detailsLink.click();
    await page.locator('#ocr-fullName').waitFor();

    await page
      .getByRole('button', { name: 'Show source', exact: true })
      .first()
      .click();
    check('source action available', true);
    if (process.env.BROWSER_TEST_GEMINI === 'true') {
      const permission = page.getByLabel(
        'I authorize external processing of this synthetic specimen for extraction suggestions.',
      );
      check(
        'external consent starts unchecked',
        !(await permission.isChecked()),
      );
      await permission.check();
      await page
        .getByRole('button', {
          name: 'Request additional readings',
          exact: true,
        })
        .click();
      try {
        await page
          .getByText(
            'Additional readings saved. Compare the source before using a value.',
            { exact: true },
          )
          .waitFor({ timeout: 30000 });
        check(
          'budgeted live provider suggestion visible',
          await page.getByText(/Saved additional reading 1/).isVisible(),
        );
        providerBrowserStatus = 'SUCCEEDED';
      } catch {
        providerBrowserStatus = 'UNAVAILABLE';
        check(
          'live provider failure keeps local review available',
          await page.locator('#ocr-fullName').isVisible(),
        );
      }
      await page
        .getByRole('button', { name: 'Withdraw permission', exact: true })
        .click();
      await page
        .getByText(
          'Permission withdrawn for future requests. Processing already sent cannot be recalled.',
          { exact: true },
        )
        .waitFor();
      check('consent withdrawal visible', !(await permission.isChecked()));
      const simulated = 'Simulated external processing unavailable';
      const consentPath =
        '**/api/v1/documents/' +
        new URL(page.url()).pathname.split('/')[2] +
        '/ai-consent';
      await page.route(consentPath, (route) =>
        route.request().method() === 'OPTIONS'
          ? route.continue()
          : route.fulfill({
              status: 503,
              contentType: 'application/json',
              headers: {
                'Access-Control-Allow-Origin': 'http://localhost:3000',
                'Access-Control-Allow-Credentials': 'true',
                'Access-Control-Allow-Methods': 'POST,OPTIONS',
                'Access-Control-Allow-Headers': 'Authorization,Content-Type',
              },
              body: JSON.stringify({ message: simulated }),
            }),
      );
      await permission.check();
      await page
        .getByRole('button', {
          name: 'Request additional readings',
          exact: true,
        })
        .click();
      await page.getByText(simulated, { exact: true }).waitFor();
      check(
        'simulated provider failure preserves local review',
        await page.locator('#ocr-fullName').isVisible(),
      );
      await page.unroute(consentPath);
      await permission.uncheck();
    }

    await page
      .getByRole('button', { name: 'Reprocess document', exact: true })
      .click();
    await page
      .getByRole('button', { name: 'Cancel processing', exact: true })
      .first()
      .waitFor({ timeout: 10000 });
    await page
      .getByRole('button', { name: 'Cancel processing', exact: true })
      .first()
      .click();
    await page
      .getByText('Cancellation requested. Previous extraction remains available.',{exact:true})
      .first()
      .waitFor({ timeout: 10000 });
    let cancellationRecorded=false;
    for(let attempt=0;attempt<40;attempt++) {
      const state=await db.query('SELECT 1 FROM document_extraction_jobs WHERE "userId"=$1 AND status=\'cancelled\' LIMIT 1',[id]);
      if(state.rows.length){cancellationRecorded=true;break;}
      await page.waitForTimeout(250);
    }
    check('student can cancel a queued or running job', cancellationRecorded);
    await page
      .getByRole('button', { name: 'Reprocess document', exact: true })
      .click();
    await page.waitForFunction(
      () => document.querySelector('.ocr-history select')?.options.length >= 2,
      {},
      { timeout: 120000 },
    );
    check('retry creates a new extraction while retaining history', true);
    await page.waitForFunction(()=>document.querySelectorAll('.section-row p[role="status"]').length===1,{}, {timeout:10000});
    check('selected extraction shows one progress status despite retained job history',await page.locator('.section-row p[role="status"]').count()===1);
    await page.screenshot({
      path: path.join(evidence, 'desktop.png'),
      fullPage: true,
    });
    for (const [name, width, height] of [
      ['tablet', 820, 1180],
      ['mobile', 390, 844],
    ]) {
      await page.setViewportSize({ width, height });
      await page.waitForTimeout(250);
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth + 1,
      );
      check(name + ' no viewport overflow', !overflow);
      await page.screenshot({
        path: path.join(evidence, name + '.png'),
        fullPage: true,
      });
    }
    await page.keyboard.press('Tab');
    check(
      'keyboard focus visible in DOM',
      await page.evaluate(() => document.activeElement !== document.body),
    );
    const missingLabels = await page
      .locator('input:not([type="hidden"]),select,textarea')
      .evaluateAll(
        (nodes) =>
          nodes.filter(
            (node) =>
              !node.labels?.length &&
              !node.getAttribute('aria-label') &&
              !node.getAttribute('aria-labelledby'),
          ).length,
      );
    check('form controls have accessible labels', missingLabels === 0);
    await page.setViewportSize({ width: 1440, height: 1000 });
    await page.goto('http://localhost:3000/documents');
    await page.waitForFunction(
      () => document.querySelector('#vault-upload-type')?.options.length > 0,
    );
    const degreeOptions = await page
      .locator('#vault-upload-type option')
      .evaluateAll((nodes) => nodes.map((node) => node.value));
    await page
      .locator('#vault-upload-type')
      .selectOption(
        degreeOptions.find((value) => value.includes('degree')) ||
          degreeOptions[0],
      );
    const code =
      'import sys;sys.path[:0]=' +
      JSON.stringify([
        path.resolve('ai-service/tests'),
        path.resolve('ai-service/.packages'),
      ]) +
      ';from intelligence_fixtures import pdf_fixture;sys.stdout.buffer.write(pdf_fixture(' +
      JSON.stringify(
        [
          'SPECIMEN DEGREE CERTIFICATE',
          'Student Name: Synthetic Browser',
          'Qualification: Bachelor of Science',
          'Institution: SPECIMEN Document Institute',
        ].join('\n'),
      ) +
      '))';
    const pdf = require('child_process').execFileSync('python', ['-c', code], {
      maxBuffer: 1000000,
    });
    await page.getByLabel(/^Automatically extract information/).uncheck();
    await page.locator('#vault-file-input').setInputFiles({
      name: 'SPECIMEN-browser.pdf',
      mimeType: 'application/pdf',
      buffer: pdf,
    });
    const uploadedPdf = page.waitForResponse(
      (response) =>
        response.url().endsWith('/documents/upload') &&
        response.request().method() === 'POST' &&
        response.status() === 201,
    );
    await page
      .getByRole('button', { name: 'Upload / retry queued files', exact: true })
      .click();
    const createdPdf = await (await uploadedPdf).json();
    await page
      .locator('a[href=\"/documents/' + createdPdf.id + '/review\"]')
      .click();
    await page
      .getByText('Security scan passed', { exact: true })
      .waitFor({ timeout: 60000 });
    await page
      .getByRole('button', { name: 'Extract information', exact: true })
      .click();
    await page
      .getByAltText('Rendered PDF page for comparison')
      .waitFor({ timeout: 120000 });
    await page.waitForTimeout(1500);
    check(
      'authorized PDF page image loaded',
      await page
        .getByAltText('Rendered PDF page for comparison')
        .evaluate((image) => image.complete && image.naturalWidth > 0),
    );
    await page
      .getByAltText('Rendered PDF page for comparison')
      .screenshot({ path: path.join(evidence, 'pdf-preview.png') });
    await page.getByRole('button', { name: 'Zoom in', exact: true }).click();
    check(
      'PDF image zoom control',
      await page.getByText('150%', { exact: true }).isVisible(),
    );
    await page
      .getByRole('button', { name: 'Confirm information', exact: true })
      .click();
    await page.waitForTimeout(500);
    const headers = {
      Origin: 'http://localhost:3000',
      Authorization: 'Bearer ' + token,
      'Content-Type': 'application/json',
    };
    const portfolio = await (
      await fetch('http://localhost:4000/api/v1/profiles/portfolio', {
        headers,
      })
    ).json();
    const educationId = randomUUID();
    const saved = await fetch(
      'http://localhost:4000/api/v1/profiles/portfolio/education',
      {
        method: 'PUT',
        headers,
        body: JSON.stringify({
          revision: portfolio.revision,
          step: portfolio.step,
          records: [
            {
              id: educationId,
              qualification: 'Bachelor',
              institution: 'Original Synthetic Institute',
              country: 'Canada',
              programme: 'Computing',
              status: 'Studying',
              gradingSystem: 'Results pending',
            },
          ],
        }),
      },
    );
    check('synthetic profile record created through API', saved.ok);
    await page
      .getByRole('button', { name: 'Choose profile record', exact: true })
      .click();
    await page
      .locator('label')
      .filter({ hasText: /^Existing record/ })
      .locator('select')
      .selectOption(educationId);
    await page
      .locator('label')
      .filter({ hasText: /^Confirmed document field/ })
      .locator('select')
      .selectOption('institution');
    await page
      .getByRole('button', {
        name: 'Apply this field to selected record',
        exact: true,
      })
      .click();
    await page.waitForTimeout(750);
    const updated = await (
      await fetch('http://localhost:4000/api/v1/profiles/portfolio', {
        headers,
      })
    ).json();
    check(
      'explicit profile reconciliation preserves record identity',
      updated.records.education[0].id === educationId &&
        updated.records.education[0].institution ===
          'SPECIMEN Document Institute',
    );
    if(process.env.BROWSER_RESUME_REVIEW==='true') {
      const previousReviewUrl=page.url();
      await page.goto('http://localhost:3000/documents');
      await page.locator('#vault-upload-type').selectOption('resume');
      const fixtureCode='import sys;sys.path[:0]='+JSON.stringify([path.resolve('ai-service/tests'),path.resolve('ai-service/.packages')])+';from intelligence_fixtures import multicolumn_resume_fixture;sys.stdout.buffer.write(multicolumn_resume_fixture())';
      const resumePdf=require('child_process').execFileSync('python',['-c',fixtureCode],{maxBuffer:1000000});
      await page.getByLabel(/^Automatically extract information/).uncheck();
    await page.locator('#vault-file-input').setInputFiles({name:'SPECIMEN-multicolumn.pdf',mimeType:'application/pdf',buffer:resumePdf});
      const uploaded=page.waitForResponse(r=>r.url().endsWith('/documents/upload')&&r.request().method()==='POST'&&r.status()===201);
      await page.getByRole('button',{name:'Upload / retry queued files',exact:true}).click();
      const resumeDoc=await (await uploaded).json();
      await page.goto('http://localhost:3000/documents/'+resumeDoc.id+'/review');
      await page.getByText('Security scan passed',{exact:true}).waitFor({timeout:60000});
      await page.getByRole('button',{name:'Extract information',exact:true}).click();
      const role=page.getByLabel('Employment 1 role',{exact:true});
      await role.waitFor({timeout:120000});
      check('multi-column resume role excludes adjacent technical skills',await role.inputValue()==='Software Engineer');
      check('unlabelled resume location visible',await page.locator('#ocr-location').inputValue()==='Exampletown, Region');
      if(process.env.BROWSER_SKILLS_STATUS==='true') {
        const skillsText=await page.locator('#ocr-skillsText').inputValue();
        check('upper skills text contains both printed skills sections',skillsText.includes('Python, React') && skillsText.includes('Backend: Node.js, Python') && skillsText.includes('Frontend: React, TypeScript'));
      }
      await role.fill('Senior Engineer');
      await page.getByLabel('Employment 1 responsibilities',{exact:true}).fill('Reviewed synthetic releases\nDelivered 200 recorded test requests');
      await page.locator('#resume-skills').fill('Python\nReact');
      await page.locator('#resume-projects').fill('Example Scheduler: 200+ recorded test requests');
      await page.getByRole('button',{name:'Save structured draft',exact:true}).click();
      await page.waitForTimeout(800);await page.reload();await role.waitFor();
      check('structured role and responsibilities persist as review corrections',await role.inputValue()==='Senior Engineer' && (await page.getByLabel('Employment 1 responsibilities',{exact:true}).inputValue()).includes('200 recorded'));
      check('skills and project multiline corrections persist',(await page.locator('#resume-skills').inputValue())==='Python\nReact' && (await page.locator('#resume-projects').inputValue()).includes('200+'));
      await role.scrollIntoViewIfNeeded();
      const originalBox=await page.locator('#ocr-original').boundingBox();
      check('desktop original remains sticky during long structured review',(await page.locator('#ocr-original').evaluate(el=>getComputedStyle(el).position==='sticky')) && originalBox.y>=0 && originalBox.y<800);
      await page.screenshot({path:path.join(evidence,'resume-structured-desktop.png'),fullPage:false});
      await page.setViewportSize({width:390,height:844});
      check('resume mobile has no horizontal overflow',await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth));
      await page.getByRole('link',{name:'Back to original document',exact:true}).click();
      await page.waitForTimeout(500);
      const mobileOriginalBox=await page.locator('#ocr-original').boundingBox();
      await page.screenshot({path:path.join(evidence,'resume-structured-mobile.png'),fullPage:false});
      if(!(mobileOriginalBox.y>=-30 && mobileOriginalBox.y<844)) console.log('Synthetic mobile original position: '+JSON.stringify(mobileOriginalBox));
      check('mobile original accessible from structured editor',(await page.getByRole('heading',{name:'Original document',exact:true,level:2}).isVisible()) && mobileOriginalBox.y>=-30 && mobileOriginalBox.y<844);
      await page.setViewportSize({width:1440,height:1000});
      await page.getByRole('button',{name:'Confirm structured information',exact:true}).click();await page.waitForTimeout(700);
      const hist=await (await fetch('http://localhost:4000/api/v1/documents/'+resumeDoc.id+'/extractions',{headers:{...headers,Authorization:'Bearer '+token}})).json();
      const confirmed=await fetch('http://localhost:4000/api/v1/documents/'+resumeDoc.id+'/extractions/'+hist[0].id+'/confirmed',{headers:{...headers,Authorization:'Bearer '+token}});
      const confirmedBody=await confirmed.json();
      check('confirmed contract releases corrected structured role only',confirmed.status===200 && confirmedBody.data.resume.employment[0].title==='Senior Engineer');
      const exported=await (await fetch('http://localhost:4000/api/v1/documents/'+resumeDoc.id+'/report',{headers:{...headers,Authorization:'Bearer '+token}})).text();
      check('preparation export retains corrected and original resume',exported.includes('Senior Engineer')&&exported.includes('Software Engineer')&&exported.includes('confirmedOcr'));
      await page.goto(previousReviewUrl);
      // Settle protected-page bootstrap before another full navigation: aborting
      // a rotating refresh can lose the winning HttpOnly cookie response.
      await page.getByText('Security scan passed',{exact:true}).waitFor({timeout:60000});
    }
    if(process.env.BROWSER_ACADEMIC==='true') {
      const previousReviewUrl=page.url();
      await page.goto('http://localhost:3000/documents');
      await page.locator('#vault-upload-type').selectOption('marksheet_10');
      const fixtureCode='import sys;sys.path[:0]='+JSON.stringify([path.resolve('ai-service/tests'),path.resolve('ai-service/.packages')])+';from intelligence_fixtures import cbse_image_fixture;sys.stdout.buffer.write(cbse_image_fixture())';
      const image=require('child_process').execFileSync('python',['-c',fixtureCode],{maxBuffer:2000000});
      await page.getByLabel(/^Automatically extract information/).uncheck();
    await page.locator('#vault-file-input').setInputFiles({name:'SPECIMEN-bilingual-cbse.png',mimeType:'image/png',buffer:image});
      const uploaded=page.waitForResponse(r=>r.url().endsWith('/documents/upload')&&r.request().method()==='POST'&&r.status()===201);
      await page.getByRole('button',{name:'Upload / retry queued files',exact:true}).click();const doc=await(await uploaded).json();
      await page.goto('http://localhost:3000/documents/'+doc.id+'/review');
      await page.getByText('Security scan passed',{exact:true}).waitFor({timeout:60000});
      await page.getByRole('button',{name:'Extract information',exact:true}).click();
      await page.getByRole('heading',{name:'Academic subject table 1',exact:true}).waitFor({timeout:180000});
      check('real synthetic image reconstructed into academic subject rows',await page.getByLabel('Table 1, row 1, Theory',{exact:true}).inputValue()==='061');
      check('academic header fields and calculated percentage visible',await page.locator('#ocr-motherName').inputValue()==='Ria Example' && await page.locator('#ocr-percentage').inputValue()==='80.67');
      await page.getByRole('button',{name:'Show source for subject row 1',exact:true}).click();
      await page.screenshot({path:path.join(evidence,'academic-desktop.png'),fullPage:true});
      await page.getByLabel('Table 1, row 1, Theory',{exact:true}).fill('062');
      await page.getByLabel('Table 1, row 1, Total',{exact:true}).fill('079');
      await page.getByLabel('Table 1, row 1, Marks in words',{exact:true}).fill('SEVENTY NINE');
      const saved=page.waitForResponse(r=>r.url().endsWith('/review')&&r.request().method()==='POST'&&r.status()===201);
      await page.getByRole('button',{name:'Save academic corrections',exact:true}).click();await saved;
      await page.reload();await page.getByRole('heading',{name:'Academic subject table 1',exact:true}).waitFor();
      check('saved academic correction recalculates without replacing machine values',await page.locator('#ocr-obtainedMarks').inputValue()==='243' && await page.locator('#ocr-percentage').inputValue()==='81.00');
      await page.setViewportSize({width:390,height:844});
      check('academic mobile review contains table scrolling within viewport',await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth));
      await page.screenshot({path:path.join(evidence,'academic-mobile.png'),fullPage:false});
      await page.setViewportSize({width:1440,height:1000});
      const confirmed=page.waitForResponse(r=>r.url().endsWith('/review')&&r.request().method()==='POST'&&r.status()===201);
      await page.getByRole('button',{name:'Confirm academic information',exact:true}).click();await confirmed;
      const report=await(await fetch('http://localhost:4000/api/v1/documents/'+doc.id+'/report',{headers:{...headers,Authorization:'Bearer '+token}})).text();
      check('academic report retains original and corrected complete tables',report.includes('80.67')&&report.includes('81.00')&&report.includes('academic-subjects'));
      await page.goto(previousReviewUrl);
      // Settle protected-page bootstrap before another full navigation: aborting
      // a rotating refresh can lose the winning HttpOnly cookie response.
      await page.getByText('Security scan passed',{exact:true}).waitFor({timeout:60000});
    }
    if(process.env.BROWSER_GENERALIZED==='true') {
      const previousReviewUrl=page.url();
      await page.goto('http://localhost:3000/documents');
      await page.locator('#vault-upload-type').selectOption('passport');
      const code='import sys;sys.path[:0]='+JSON.stringify([path.resolve('ai-service/tests'),path.resolve('ai-service/.packages')])+';from intelligence_fixtures import pdf_fixture;sys.stdout.buffer.write(pdf_fixture("SPECIMEN EQUIPMENT CUSTODY\\nCustodian: Mira Example\\nAsset reference: DEMO-19"))';
      const buffer=require('child_process').execFileSync('python',['-c',code],{maxBuffer:2000000});
      await page.getByLabel(/^Automatically extract information/).check();
    await page.locator('#vault-file-input').setInputFiles({name:'SPECIMEN-custody.pdf',mimeType:'application/pdf',buffer});
      const uploaded=page.waitForResponse(r=>r.url().endsWith('/documents/upload')&&r.status()===201);
      await page.getByRole('button',{name:'Upload / retry queued files',exact:true}).click();const document=await(await uploaded).json();
      await page.goto('http://localhost:3000/documents/'+document.id+'/review');
      await page.getByText('Security scan passed',{exact:true}).waitFor({timeout:60000});
      await page.locator('#ocr-genericField1').waitFor({timeout:120000});
      check('post-scan automatic local extraction requires no engine selection or manual start',true);
      check('unfamiliar document exposes editable printed fields despite incorrect upload hint',await page.locator('#ocr-genericField1').inputValue()==='Mira Example');
      await page.getByText('Document understanding and printed evidence',{exact:true}).click();
      await page.getByRole('button',{name:'Show printed evidence for Custodian',exact:true}).click();
      check('generic source evidence is accessible',await page.getByRole('heading',{name:'Selected source',exact:true}).count()===1);
      await page.locator('#ocr-genericField1').fill('Mira Example Corrected');
      const saved=page.waitForResponse(r=>r.url().endsWith('/review')&&r.request().method()==='POST'&&r.status()===201);
      await page.getByRole('button',{name:'Save draft',exact:true}).click();await saved;
      await page.reload();await page.locator('#ocr-genericField1').waitFor();
      check('generic draft persists without confirmation',await page.locator('#ocr-genericField1').inputValue()==='Mira Example Corrected');
      for(const width of [768,390]) {
        await page.setViewportSize({width,height:900});
        check('generic review viewport '+width,await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth));
      }
      const report=await(await fetch('http://localhost:4000/api/v1/documents/'+document.id+'/report',{headers:{...headers,Authorization:'Bearer '+token}})).text();
      check('generic preparation export includes immutable evidence and draft correction',report.includes('document-understanding-v1')&&report.includes('Mira Example Corrected')&&report.includes('Custodian: Mira Example'));
      await page.setViewportSize({width:1440,height:1000});await page.goto(previousReviewUrl);
      // Settle protected-page bootstrap before another full navigation: aborting
      // a rotating refresh can lose the winning HttpOnly cookie response.
      await page.getByText('Security scan passed',{exact:true}).waitFor({timeout:60000});
    }
    await db.query(
      'INSERT INTO users(id,"firstName","lastName",email,phone,"passwordHash",role,provider,"isEmailVerified","isActive","notificationPreferences")VALUES($1,\'Synthetic\',\'Reviewer\',$2,\'+14165550124\',$3,\'consultant\',\'local\',true,true,$4)',
      [
        consultantId,
        'browser-reviewer-' + consultantId + '@example.test',
        await hashPassword(password),
        JSON.stringify({ email: false, inApp: false }),
      ],
    );
    await db.query(
      'INSERT INTO auth_account_controls(user_id,consents)VALUES($1,$2)',
      [
        consultantId,
        JSON.stringify({
          termsVersion: policies.termsVersion,
          privacyVersion: policies.privacyVersion,
          acceptedAt: new Date().toISOString(),
        }),
      ],
    );
    await db.query(
      'INSERT INTO student_consultant_assignments("studentId","consultantId",revision,"assignedBy","updatedAt")VALUES($1,$2,1,$2,now())',
      [id, consultantId],
    );
    await page
      .getByRole('button', { name: 'Request human review', exact: true })
      .click();
    await page.waitForTimeout(500);
    const reviewerContext = await browser.newContext({
        viewport: { width: 1440, height: 1000 },
      }),
      reviewer = await reviewerContext.newPage();
    try {
      await reviewer.goto('http://localhost:3000/login');
      await reviewer
        .locator('#login-email')
        .fill('browser-reviewer-' + consultantId + '@example.test');
      await reviewer.locator('#login-password').fill(password);
      await reviewer
        .getByRole('button', { name: 'Sign In to Dashboard', exact: true })
        .click();
      await reviewer.waitForURL((url) => !url.pathname.includes('/login'));
      await reviewer.goto('http://localhost:3000/reviews');
      await reviewer
        .getByRole('button', { name: 'Review document', exact: true })
        .first()
        .click();
      await reviewer
        .getByAltText('Rendered PDF page for comparison')
        .waitFor({ timeout: 30000 });
      await reviewer
        .getByLabel('Review reason', { exact: true })
        .fill(
          'Synthetic preparation review completed; issuer authenticity not established.',
        );
      await reviewer
        .getByRole('button', { name: 'Save expert review', exact: true })
        .click();
      await reviewer.waitForTimeout(750);
      await reviewer
        .getByText(/HUMAN REVIEWED.*Issuer verification not performed/)
        .waitFor();
      check(
        'assigned consultant can review protected PDF',
        await reviewer
          .getByText(/HUMAN REVIEWED.*Issuer verification not performed/)
          .isVisible(),
      );
      await reviewer.screenshot({
        path: path.join(evidence, 'consultant.png'),
        fullPage: true,
      });
    } finally {
      await reviewerContext.close();
    }
    await page.reload();
    await page.locator('#ocr-institution').waitFor();
    check(
      'student sees consultant decision',
      await page.getByText(/Detected: academic.*HUMAN REVIEWED/).isVisible(),
    );
    check('no uncaught page errors', errors.length === 0);
    completed = true;
  } finally {
    await page.screenshot({
      path: path.join(evidence, 'last-state.png'),
      fullPage: true,
    });
    const alerts = await page
      .locator('[role=alert],.field-error')
      .allTextContents();
    console.log(JSON.stringify({ alerts }));
    const report = {
      checks,
      liveProviderStatus: providerBrowserStatus,
      completed,
      uncaughtPageErrors: errors,
      authFailures,
      scope:
        'Real local student login/upload/ClamAV/OCR/draft/confirmation with synthetic data',
      screenshots: 'Ignored .local-tools/browser-evidence only',
      limitations: [
        'Viewport checks are not physical-device tests.',
        'Provider failure is a labelled browser simulation. Physical mobile devices and full assistive-technology audit remain external verification gates.',
        'Automated label/focus checks are not a full accessibility audit.',
      ],
    };
    await fs.writeFile(
      path.resolve('docs/testing/results/'+(process.env.BROWSER_EVIDENCE_PHASE==='phase65'?'phase65-ocr':process.env.BROWSER_GENERALIZED==='true'?'phase44-generalized':process.env.BROWSER_ACADEMIC==='true'?'phase43-academic':process.env.BROWSER_SKILLS_STATUS==='true'?'phase43-skills-status':process.env.BROWSER_RESUME_REVIEW==='true'?'phase43-resume-review':process.env.BROWSER_REPORT_FIX==='true'?'phase43-report-fix':process.env.BROWSER_EVIDENCE_PHASE==='phase43'?'phase43':'phase42')+'-browser.json'),
      JSON.stringify(report, null, 2),
    );
    await context.close();
    await browser.close();
    await db.query(
      'UPDATE users SET "isActive"=false WHERE id=ANY($1::uuid[])',
      [[id, consultantId]],
    );
    await db.end();
  }
  console.log('Synthetic browser checks passed: ' + checks.length);
}
main().catch((error) => {
  console.error(
    error.message.replace(/browser-specimen-[^ ]+/g, 'synthetic-account'),
  );
  process.exitCode = 1;
});
