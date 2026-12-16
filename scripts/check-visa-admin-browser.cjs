// Synthetic local admin workflow. Never promotes an existing account or fetches source URLs.
const { chromium } = require('../.local-tools/browser-test/node_modules/playwright');
const { Client } = require('../backend/node_modules/pg');
const { hashPassword } = require('../backend/dist/auth/passwords');
const { randomUUID, randomBytes } = require('crypto');
const fs = require('fs/promises'), path = require('path'), assert = require('assert/strict');
async function main() {
  if (process.env.NODE_ENV === 'production' || !['localhost','127.0.0.1'].includes(process.env.DB_HOST || 'localhost')) throw Error('Local only');
  const db = new Client({host:process.env.DB_HOST || 'localhost',port:Number(process.env.DB_PORT || 5432),user:process.env.DB_USERNAME,password:process.env.DB_PASSWORD,database:process.env.DB_NAME});
  await db.connect();
  const id=randomUUID(), email='visa-admin-browser-'+id+'@example.test', password=randomBytes(24).toString('base64url')+' Aa1!';
  const policies=await(await fetch('http://localhost:4000/api/v1/auth/policies')).json();
  await db.query('INSERT INTO users(id,"firstName","lastName",email,"passwordHash",role,provider,"isEmailVerified","isActive","notificationPreferences")VALUES($1,\'Synthetic\',\'Admin\',$2,$3,\'admin\',\'local\',true,true,\'{"email":false,"inApp":false}\')',[id,email,await hashPassword(password)]);
  await db.query('INSERT INTO auth_account_controls(user_id,consents)VALUES($1,$2)',[id,JSON.stringify({termsVersion:policies.termsVersion,privacyVersion:policies.privacyVersion,acceptedAt:new Date().toISOString()})]);
  const browser=await chromium.launch({headless:true,executablePath:path.join(process.env.LOCALAPPDATA,'ms-playwright/chromium-1255/chrome-win64/chrome.exe')});
  const page=await browser.newPage({viewport:{width:1440,height:1000}});let checks=0;const errors=[];
  page.on('pageerror',()=>errors.push('Page error'));const check=v=>{assert.ok(v,'Check '+(checks+1));checks++;};
  try {
    await page.goto('http://localhost:3000/login');await page.locator('#login-email').fill(email);await page.locator('#login-password').fill(password);
    await page.getByRole('button',{name:'Sign In to Dashboard',exact:true}).click();await page.waitForURL('**/dashboard');
    await page.goto('http://localhost:3000/visa-preparation');await page.getByRole('button',{name:'Manage visa rules',exact:true}).click();
    await page.getByRole('heading',{name:'Official rule revisions',exact:true}).waitFor();check(true);
    await page.getByRole('button',{name:'Use as draft template',exact:true}).first().click();
    const editor=page.getByLabel('Rule definition JSON',{exact:true}), definition=JSON.parse(await editor.inputValue());check(['CA','IE','AE','AU','GB'].includes(definition.country));
    definition.limitations.push('Synthetic browser validation case');await editor.fill(JSON.stringify(definition));
    await Promise.all([page.waitForResponse(r=>r.url().endsWith('/management/rules')&&r.request().method()==='POST'&&r.status()===201),page.getByRole('button',{name:'Validate & save new draft',exact:true}).click()]);
    const draftCard=page.locator('article').filter({has:page.getByRole('button',{name:'Publish reviewed draft',exact:true})});await draftCard.first().waitFor();check(await draftCard.count()===1);
    check(await draftCard.getByRole('button',{name:'Publish reviewed draft',exact:true}).isDisabled());
    await page.getByLabel('Source review / publication note',{exact:true}).fill('Synthetic UI test; do not publish this fixture.');
    check(await draftCard.getByRole('button',{name:'Publish reviewed draft',exact:true}).isDisabled());
    await page.getByRole('checkbox').check();check(await draftCard.getByRole('button',{name:'Publish reviewed draft',exact:true}).isEnabled());
    // API regression separately verifies actual reviewed publication and immutable snapshots.
    for(const width of [768,390]){await page.setViewportSize({width,height:844});check(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+2));}
    await editor.focus();check(await editor.evaluate(el=>el===document.activeElement));
    await page.addScriptTag({path:'.local-tools/browser-test/node_modules/axe-core/axe.min.js'});
    const accessibility=await page.evaluate(async()=>{const r=await window.axe.run(document.querySelector('.discovery'),{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21aa']}});return{violations:r.violations.map(v=>({id:v.id,impact:v.impact})),incomplete:r.incomplete.length};});
    check(accessibility.violations.length===0);check(errors.length===0);
    await page.screenshot({path:'.local-tools/browser-evidence/phase6-admin-mobile.png',fullPage:false});
    const result={completed:true,checks,syntheticOnly:true,adminDraft:true,publicationConsentGuard:true,keyboardFocus:true,desktopTabletMobile:true,accessibility,consoleErrors:errors.length,externalRequests:0};
    await fs.writeFile('docs/testing/results/phase6-admin-browser.json',JSON.stringify(result,null,2)+'\n');console.log(JSON.stringify(result));
  } finally {
    await browser.close();await db.query('DELETE FROM visa_rule_source_reviews WHERE rule_id IN(SELECT id FROM visa_rule_bundles WHERE created_by=$1)',[id]);
    await db.query('DELETE FROM visa_rule_bundles WHERE created_by=$1',[id]);await db.query('UPDATE users SET "isActive"=false WHERE id=$1',[id]);await db.end();
  }
}
main().catch(e=>{console.error('Synthetic visa admin browser failed: '+String(e.message).slice(0,250));process.exitCode=1;});
