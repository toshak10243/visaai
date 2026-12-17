// Synthetic localhost-only browser restart and remembered-session test.
const {chromium}=require('../.local-tools/browser-test/node_modules/playwright');
const {Client}=require('../backend/node_modules/pg');
const {hashPassword}=require('../backend/dist/auth/passwords');
const {randomUUID,randomBytes}=require('crypto');
const fs=require('fs/promises'),path=require('path'),assert=require('assert/strict');
(async()=>{
 if(process.env.NODE_ENV==='production'||!['localhost','127.0.0.1'].includes(process.env.DB_HOST||'localhost'))throw Error('Local only');
 const db=new Client({host:process.env.DB_HOST||'localhost',port:Number(process.env.DB_PORT||5432),user:process.env.DB_USERNAME,password:process.env.DB_PASSWORD,database:process.env.DB_NAME});await db.connect();
 const id=randomUUID(),email='session-test-'+id+'@example.test',password=randomBytes(24).toString('base64url')+' Aa1!';
 const dir=path.resolve('.local-tools/browser-evidence/remembered-'+id);
 const options={headless:true,executablePath:path.join(process.env.LOCALAPPDATA,'ms-playwright/chromium-1255/chrome-win64/chrome.exe')};let context;
 try {
  const policies=await(await fetch('http://localhost:4000/api/v1/auth/policies')).json();
  await db.query(`INSERT INTO users(id,"firstName","lastName",email,"passwordHash",role,provider,"isEmailVerified","isActive","notificationPreferences")VALUES($1,'Synthetic','Session',$2,$3,'student','local',true,true,'{"email":false,"inApp":false}')`,[id,email,await hashPassword(password)]);
  await db.query('INSERT INTO auth_account_controls(user_id,consents)VALUES($1,$2)',[id,JSON.stringify({termsVersion:policies.termsVersion,privacyVersion:policies.privacyVersion,acceptedAt:new Date().toISOString()})]);
  context=await chromium.launchPersistentContext(dir,options);let page=await context.newPage();await page.goto('http://localhost:3000/login');
  assert(await page.locator('input[name="rememberMe"]').isChecked());
  await page.locator('#login-email').fill(email);await page.locator('#login-password').fill(password);await page.getByRole('button',{name:'Sign In to Dashboard',exact:true}).click();await page.waitForURL('**/dashboard');await page.locator('.workspace-content').waitFor();
  const cookie=(await context.cookies('http://localhost:4000/api/v1/auth/refresh')).find(c=>c.name==='refresh_token');assert(cookie&&cookie.httpOnly&&cookie.expires*1000-Date.now()>29*86400000);
  await context.close();context=null;
  // Advance only this synthetic session's last-activity timestamp, preserving its actual fixed expiry.
  await db.query("UPDATE auth_sessions SET last_activity_at=now()-interval '2 days' WHERE user_id=$1",[id]);
  context=await chromium.launchPersistentContext(dir,options);page=await context.newPage();await page.goto('http://localhost:3000/dashboard');await page.locator('.workspace-content').waitFor();assert(new URL(page.url()).pathname==='/dashboard');
  const {rows}=await db.query('SELECT remember_me,expires_at,idle_expires_at FROM auth_sessions WHERE user_id=$1 AND revoked_at IS NULL',[id]);assert(rows.some(r=>r.remember_me&&new Date(r.idle_expires_at)-Date.now()>29*86400000));
  const output={syntheticOnly:true,persistentBrowserRestart:true,httpOnlyCookie:true,defaultRemembered:true,rememberedIdleBeyondOneDay:true,externalProviderCalls:false};
  await fs.writeFile('docs/testing/results/remembered-browser.json',JSON.stringify(output,null,2)+'\n');console.log(JSON.stringify(output));
 } finally {
  if(context)await context.close();await db.query("UPDATE auth_sessions SET revoked_at=now(),revoke_reason='synthetic_cleanup' WHERE user_id=$1 AND revoked_at IS NULL",[id]);await db.query('UPDATE users SET "isActive"=false WHERE id=$1',[id]);await db.end();
 }
})().catch(e=>{console.error('Synthetic remembered browser check failed:',e.message);process.exitCode=1});
