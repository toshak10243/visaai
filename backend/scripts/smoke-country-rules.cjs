// Local disposable accounts only. No provider, university, OCR or email calls.
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { Client } = require('pg');
const bcrypt = require('bcrypt');
async function main() {
  if(process.env.NODE_ENV!=='development'||!['localhost','127.0.0.1'].includes(process.env.DB_HOST||'localhost')) throw Error('Local development only');
  const db=new Client({host:process.env.DB_HOST,port:Number(process.env.DB_PORT||5432),user:process.env.DB_USERNAME,password:process.env.DB_PASSWORD,database:process.env.DB_NAME});
  const ids=[randomUUID(),randomUUID()];let checks=0;
  async function call(path,token='',body,status=200){const r=await fetch('http://127.0.0.1:4000/api/v1'+path,{method:body?'POST':'GET',headers:{Origin:process.env.FRONTEND_URL||'http://localhost:3000','Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},...(body?{body:JSON.stringify(body)}:{})});const text=await r.text();assert.equal(r.status,status,path+': '+text.slice(0,120));checks++;return JSON.parse(text);}
  try {
    await db.connect();const tokens=[];
    for(const id of ids){await db.query('INSERT INTO users(id,"firstName","lastName",email,"passwordHash",role,provider,"isEmailVerified","isActive",plan) VALUES($1,$2,$3,$4,$5,$6,$7,true,true,$8)',[id,'Synthetic','Country',`country-${id}@example.test`,await bcrypt.hash('SmokeTest123!',4),'student','local','free']);tokens.push((await call('/auth/login','',{email:`country-${id}@example.test`,password:'SmokeTest123!'},200)).accessToken);}
    await call('/country-requirements','',undefined,401);
    const rules=await call('/country-requirements',tokens[0]);assert.deepEqual(rules.map(r=>r.country),['CA','AU','DE']);checks++;
    const input={country:'CA',currency:'CAD',applicationDate:'2026-12-10',familySize:1,stayDays:365,route:'available_funds',quebec:false,unpaidTuitionMinor:1000000,travelMinor:200000,otherCostsMinor:0,costsComplete:true,balancesExcludeTransfers:true,funds:[{label:'Savings',reference:'savings',kind:'savings',confirmed:true,amountMinor:4000000}]};
    const snapshot=await call('/country-requirements/assessments',tokens[0],input,201);
    assert.equal(snapshot.result.requiredMinor,3544800);assert.equal(snapshot.result.status,'financial_benchmark_covered');assert.equal(snapshot.result.ruleSnapshot.version,'CA-2026-09-v1');checks+=3;
    const own=await call('/country-requirements/assessments',tokens[0]);assert.equal(own.length,1);assert.equal(own[0].id,snapshot.id);checks+=2;
    assert.equal((await call('/country-requirements/assessments',tokens[1])).length,0);checks++;
    await call('/country-requirements/assessments','',input,401);
    for(const patch of [{country:'IE'},{currency:'EUR'},{familySize:0},{unpaidTuitionMinor:1.5},{applicationDate:'2026-02-30'},{userId:ids[1]},{ruleSnapshot:{version:'forged'}}]) await call('/country-requirements/assessments',tokens[0],{...input,...patch},400);
    const au=await call('/country-requirements/assessments',tokens[0],{...input,country:'AU',currency:'AUD',applyingOffshore:true},201);assert.equal(au.result.livingMinor,2971000);checks++;
    const special=await call('/country-requirements/assessments',tokens[0],{...input,country:'AU',currency:'AUD',familySize:2,applyingOffshore:true},201);assert.equal(special.result.requiredMinor,null);assert.equal(special.result.status,'more_information_needed');checks+=2;
    const de=await call('/country-requirements/assessments',tokens[0],{...input,country:'DE',currency:'EUR',route:'blocked_account'},201);assert.equal(de.result.status,'funding_gap');assert.equal(de.result.blockedAccountShortfallMinor,1190400);checks+=2;
    assert.equal((await db.query('SELECT result FROM country_financial_snapshots WHERE id=$1',[snapshot.id])).rows[0].result.ruleSnapshot.sources.length,2);checks++;
    console.log(`${checks} country rules HTTP/storage checks passed`);
  } finally {await db.query('DELETE FROM users WHERE id=ANY($1::uuid[])',[ids]);await db.end();}
}
// Kept as a separate entry point so test fixtures are always deleted on assertion failure.
main().catch(e=>{console.error(e.message);process.exitCode=1;});
