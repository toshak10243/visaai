// Frontend component fixture only: real synthetic login, intercepted document
// responses. No upload/scan/index journey, real documents or security bypass.
const {chromium}=require('../.local-tools/browser-test/node_modules/playwright');
const {Client}=require('../backend/node_modules/pg');
const {hashPassword}=require('../backend/dist/auth/passwords');
const {randomUUID,randomBytes}=require('crypto');
const fs=require('fs/promises'),path=require('path'),assert=require('assert/strict');

async function main(){
 if(process.env.NODE_ENV==='production'||!['localhost','127.0.0.1'].includes(process.env.DB_HOST||'localhost'))throw Error('Local fixture only');
 const db=new Client({host:process.env.DB_HOST||'localhost',port:Number(process.env.DB_PORT||5432),user:process.env.DB_USERNAME,password:process.env.DB_PASSWORD,database:process.env.DB_NAME});await db.connect();
 const uid=randomUUID(),did=randomUUID(),vid=randomUUID(),rid=randomUUID(),password=randomBytes(24).toString('base64url')+' Aa1!',email='review665-'+uid+'@example.test';
 const policies=await(await fetch('http://localhost:4000/api/v1/auth/policies')).json();
 let browser;const errors=[],rows=[];
 try{
  await db.query('INSERT INTO users(id,"firstName","lastName",email,"passwordHash",role,provider,"isEmailVerified","isActive","notificationPreferences")VALUES($1,\'Synthetic\',\'Reviewer\',$2,$3,\'student\',\'local\',true,true,\'{"email":false,"inApp":false}\')',[uid,email,await hashPassword(password)]);
  await db.query('INSERT INTO auth_account_controls(user_id,consents)VALUES($1,$2)',[uid,JSON.stringify({termsVersion:policies.termsVersion,privacyVersion:policies.privacyVersion,acceptedAt:new Date().toISOString()})]);
  browser=await chromium.launch({headless:true,executablePath:path.join(process.env.LOCALAPPDATA,'ms-playwright/chromium-1255/chrome-win64/chrome.exe')});
  const page=await browser.newPage({viewport:{width:1440,height:1000}});page.setDefaultTimeout(60000);page.on('pageerror',e=>errors.push(e.message));
  // Component fixture setup authenticates through the real API and real
  // refresh cookie. Login-form behavior is covered by the ordinary inventory;
  // this fixture does not replace that test or fabricate an access token.
  const login=await page.request.post('http://localhost:4000/api/v1/auth/login',{
    headers:{Origin:'http://localhost:3001'},data:{email,password,rememberMe:false}});
  assert.equal(login.status(),200,'Synthetic authenticated fixture setup');
  const long='Complete synthetic native paragraph. '.repeat(65)+'TAIL-EVIDENCE';
  const source={page:null,span:null,text:long,bbox:null,confidence:null,method:'docx-text'};
  const result={id:rid,versionId:vid,mime:'application/vnd.openxmlformats-officedocument.wordprocessingml.document',currentVersion:true,revision:1,reviewStatus:'AWAITING_REVIEW',createdAt:new Date().toISOString(),review:{corrections:{},tableCorrections:{},resumeCorrections:{},action:'DRAFT'},data:{schemaVersion:'ocr-v2',detectedType:'academic',selectedType:'academic',rawText:long,pageCount:null,status:'PARTIAL',fields:[{key:'summary',label:'Summary',original:long,normalized:long,dataType:'text',source,origin:'extracted',reviewRequired:true}],pages:[{number:1,method:'docx-text',text:long,width:null,height:null,quality:{}},{number:2,method:'rapidocr',text:'Synthetic crop',width:300,height:100,quality:{regionRecovery:{attemptedRegions:1,automaticReplacement:false,coordinateFrame:'prepared-selected-orientation',observations:[{tokenIndex:0,original:{text:'Unit7',confidence:.99},originalRegion:[1,2,80,40],reason:'POSSIBLE_FUSED_IDENTIFIER',alternatives:[{operation:'crop-upscale-autocontrast',tokens:[{text:'Unit 7',confidence:.98}]}]}]}}}],tables:[{page:null,headers:['Subject','Maximum','Obtained'],rows:[{cells:['Logic','100','82']}],method:'docx-table',reviewRequired:true}],findings:[],limitations:['Synthetic component fixture; no actual extraction or issuer verification.'],profileComparisons:[],crossDocumentComparisons:[],aiFallback:{enabled:false,status:'DISABLED'}}};
  await page.route(`**/api/v1/documents/${did}/**`,async route=>{
   const u=new URL(route.request().url()),suffix=u.pathname.split(`/documents/${did}/`)[1];let data;
   if(suffix==='details')data={title:'Synthetic Word review fixture',currentVersionId:vid,versions:[{id:vid,state:'READY',scan_result:'clean',mime:result.mime}]};
   else if(suffix==='extractions')data=[{id:rid,version_id:vid,review_revision:1,review_status:'AWAITING_REVIEW',created_at:result.createdAt}];
   else if(suffix===`extractions/${rid}`)data=result;
   else if(suffix==='processing')data=[];
   else if(suffix==='knowledge')data={availability:'DISABLED'};
   else if(suffix==='ai-status')data={enabled:false};
   else data=[];
   await route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(data)});
  });
  await page.goto(`http://localhost:3001/documents/${did}/review`);
  await page.getByRole('heading',{name:'Uncertain local readings',exact:true}).waitFor();
  for(const width of [1440,768,390]){
   await page.setViewportSize({width,height:1000});
   const summary=page.locator('summary').filter({hasText:'Original reading: Unit7'});
   await summary.focus();await page.keyboard.press('Enter');
   assert.ok(await page.getByText('crop-upscale-autocontrast: Unit 7',{exact:true}).isVisible());
   assert.ok(await page.getByText(/Primary values remain unchanged/).isVisible());
   assert.ok((await page.locator('textarea').first().inputValue()).endsWith('TAIL-EVIDENCE'));
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+2),false);
   await page.addScriptTag({path:'.local-tools/browser-test/node_modules/axe-core/axe.min.js'});
   const axe=await page.evaluate(async()=>{const r=await window.axe.run(document.querySelector('.workspace-content'),{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21aa']}});return {violations:r.violations.map(v=>v.id),incomplete:r.incomplete.length};});
   assert.deepEqual(axe.violations,[]);rows.push({width,keyboardDetails:true,completeTextarea:true,overflow:false,...axe});
   await page.keyboard.press('Enter');
  }
  await fs.mkdir('.local-tools/browser-evidence/phase665',{recursive:true});
  const captureSummary=page.locator('summary').filter({hasText:'Original reading: Unit7'});
  await captureSummary.focus();
  if(!await captureSummary.evaluate(el=>el.parentElement.open))await page.keyboard.press('Enter');
  await captureSummary.scrollIntoViewIfNeeded();
  let screenshotCaptured=false;
  try{
   await page.screenshot({path:'.local-tools/browser-evidence/phase665/review-fixture-mobile.png',fullPage:false,animations:'disabled',timeout:15000});
   screenshotCaptured=true;
  }catch{/* Capture failure is explicit below; it is not a passing visual review. */}
  assert.deepEqual(errors,[]);
  await fs.writeFile('docs/testing/results/phase665-review-ui.json',JSON.stringify({syntheticOnly:true,componentFixtureOnly:true,realApiLoginAndCookie:true,loginFormNotExercisedHere:true,documentResponsesIntercepted:true,realDocumentsAccessed:false,indexCreated:false,notEndToEndPersistence:true,screenshotCaptured,manualVisualReview:false,errors,rows},null,2)+'\n');
  console.log(JSON.stringify({viewports:rows.length,errors,componentFixtureOnly:true}));
 }finally{if(browser)await browser.close();await db.query('UPDATE users SET "isActive"=false WHERE id=$1',[uid]);await db.end();}
}
main().catch(e=>{console.error('Synthetic review fixture failed: '+String(e.message).slice(0,200));process.exitCode=1;});
