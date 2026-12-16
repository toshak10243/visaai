// Synthetic workspace viewport/scroll regression; no documents or provider calls.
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

  const browser=await chromium.launch({headless:true,executablePath:path.join(process.env.LOCALAPPDATA,'ms-playwright/chromium-1255/chrome-win64/chrome.exe')});
  const page=await browser.newPage({viewport:{width:1440,height:900}});let checks=0;
  try{
    await page.goto('http://localhost:3000/login');await page.locator('#login-email').fill(email);await page.locator('#login-password').fill(password);
    await page.getByRole('button',{name:'Sign In to Dashboard',exact:true}).click();await page.waitForURL('**/dashboard');
    await page.goto('http://localhost:3000/documents');await page.locator('#vault-upload-type').waitFor();
    await page.evaluate(()=>{const panel=document.createElement('section');panel.id='scroll-fixture';panel.style.height='5000px';panel.style.position='relative';const input=document.createElement('input');input.setAttribute('aria-label','Synthetic bottom focus target');input.style.position='absolute';input.style.bottom='0';panel.append(input);document.querySelector('.workspace-container').append(panel)});
    for(const width of [1440,768,390]){
      await page.setViewportSize({width,height:900});
      await page.locator('.workspace-content').evaluate(el=>{el.style.scrollBehavior='auto';el.scrollTop=el.scrollHeight});
      await page.getByLabel('Synthetic bottom focus target').focus();
      const result=await page.evaluate(()=>{const shell=document.querySelector('.workspace-shell').getBoundingClientRect(),header=document.querySelector('.workspace-header').getBoundingClientRect(),main=document.querySelector('.workspace-content'),sidebar=document.querySelector('.workspace-sidebar');return {shellTop:shell.top,shellBottom:shell.bottom,headerTop:header.top,windowScroll:window.scrollY,rootOverflow:document.documentElement.scrollHeight-window.innerHeight,paneScrolled:main.scrollTop>0,horizontalOverflow:document.documentElement.scrollWidth>innerWidth,sidebarTop:getComputedStyle(sidebar).display==='none'?null:sidebar.getBoundingClientRect().top}});
      assert.equal(result.shellTop,0);assert.equal(result.shellBottom,900);assert.equal(result.headerTop,0);assert.equal(result.windowScroll,0);assert.ok(result.rootOverflow<=1);assert.ok(result.paneScrolled);assert.equal(result.horizontalOverflow,false);if(width>760)assert.equal(result.sidebarTop,0);checks++;
    }
    await page.emulateMedia({media:'print'});const print=await page.locator('.workspace-shell').evaluate(el=>({position:getComputedStyle(el).position,height:el.getBoundingClientRect().height}));assert.equal(print.position,'static');assert.ok(print.height>900);checks++;
    console.log(JSON.stringify({checks,desktopTabletMobileScrollPassed:true,keyboardFocusPassed:true,printFlowPassed:true,syntheticOnly:true}));
  }finally{await browser.close();await db.query('UPDATE users SET "isActive"=false WHERE id=$1',[id]);await db.end();}
}
main().catch(()=>{console.error('Synthetic workspace scroll check failed');process.exitCode=1});
