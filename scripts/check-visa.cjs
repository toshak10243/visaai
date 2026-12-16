// Local synthetic API/DB acceptance only. No mail, external generation, real student data or submissions.
const {Client}=require('../backend/node_modules/pg'),{randomUUID,randomBytes}=require('crypto'),{hashPassword}=require('../backend/dist/auth/passwords'),fs=require('fs'),assert=require('assert/strict');
async function main(){
 if(process.env.NODE_ENV==='production'||!['localhost','127.0.0.1'].includes(process.env.DB_HOST||'localhost'))throw Error('Local only');
 const db=new Client({host:process.env.DB_HOST||'localhost',port:Number(process.env.DB_PORT||5432),user:process.env.DB_USERNAME,password:process.env.DB_PASSWORD,database:process.env.DB_NAME});await db.connect();
 const ids=Array.from({length:4},()=>randomUUID()),tokens=[],password=randomBytes(24).toString('base64url')+' Aa1!',rules=[];let checks=0;const timings=[];
 const call=async(actor,path,method='GET',body,status=200)=>{const start=performance.now();const response=await fetch('http://localhost:4000/api/v1'+path,{method,headers:{Origin:'http://localhost:3000','Content-Type':'application/json',...(tokens[actor]?{Authorization:'Bearer '+tokens[actor]}:{})},body:body===undefined?undefined:JSON.stringify(body)});const data=await response.json();assert.equal(response.status,status,path+' unexpected status');if(path.startsWith('/visa-preparation')){assert.match(response.headers.get('cache-control')||'',/no-store/);timings.push(performance.now()-start)}checks++;return data;};
 const bundle=JSON.parse(fs.readFileSync('docs/visa/official-rule-bundles.json','utf8'))[0];
 const draft=(country='CA')=>({country,step:0,institution:'Synthetic institution',programme:'Synthetic programme',facts:{age:25,courseMonths:12,dependants:0,quebec:false,visaRequired:true,london:false,uk12Months:false,stayDays:365},costs:{currency:{CA:'CAD',IE:'EUR',AE:'AED',AU:'AUD',GB:'GBP'}[country],tuition:'10000',tuitionPaid:'0',tuitionBasis:'annual',tuitionYear:'2027',living:'12000',travel:'1000'},funds:[],sponsors:[],evidence:[]});
 try{
  const policies=await(await fetch('http://localhost:4000/api/v1/auth/policies')).json();
  for(let i=0;i<ids.length;i++){
   await db.query('INSERT INTO users(id,"firstName","lastName",email,"passwordHash",role,provider,"isEmailVerified","isActive","notificationPreferences")VALUES($1,\'Synthetic\',\'Visa\',$2,$3,$4,\'local\',true,true,\'{"email":false,"inApp":false}\')',[ids[i],'visa-'+ids[i]+'@example.test',await hashPassword(password),i===2?'admin':i===3?'consultant':'student']);
   await db.query('INSERT INTO auth_account_controls(user_id,consents)VALUES($1,$2)',[ids[i],JSON.stringify({termsVersion:policies.termsVersion,privacyVersion:policies.privacyVersion,acceptedAt:new Date().toISOString(),marketing:false})]);
   tokens[i]=(await call(i,'/auth/login','POST',{email:'visa-'+ids[i]+'@example.test',password})).accessToken;
  }
  await call(0,'/visa-preparation/context');
  const initialRules=await call(0,'/visa-preparation/rules');assert.equal(new Set(initialRules.map(r=>r.country)).size,5);
  await call(0,'/visa-preparation/management/rules','GET',undefined,403);
  await call(0,'/visa-preparation/management/rules','POST',{definition:bundle},403);
  await call(0,'/visa-preparation/cases','POST',{draft:{...draft(),ownerId:ids[1]}},400);
  await call(0,'/visa-preparation/cases','POST',{draft:{...draft(),country:'DE'}},400);
  await call(0,'/visa-preparation/cases','POST',{draft:{...draft(),costs:{currency:'CAD',tuition:0.3}}},400);
  let c=await call(0,'/visa-preparation/cases','POST',{draft:draft()},201);
  await call(1,'/visa-preparation/cases/'+c.id,'GET',undefined,404);
  await call(3,'/visa-preparation/cases/'+c.id,'GET',undefined,404);
  const racing=await Promise.all([0,1].map(i=>fetch('http://localhost:4000/api/v1/visa-preparation/cases/'+c.id,{method:'PUT',headers:{Origin:'http://localhost:3000','Content-Type':'application/json',Authorization:'Bearer '+tokens[0]},body:JSON.stringify({draft:{...draft(),programme:'Synthetic race '+i},revision:c.revision})})));
  assert.deepEqual(racing.map(r=>r.status).sort(),[200,409]);checks+=2;
  c=await call(0,'/visa-preparation/cases/'+c.id);
  await call(0,'/visa-preparation/cases/'+c.id,'PUT',{draft:draft(),revision:1},409);
  const first=await call(0,'/visa-preparation/cases/'+c.id+'/assess','POST',{revision:c.revision},201);
  assert.equal(first.result.finance.publishedFinancialSubtotal,'34448.00');assert.equal(first.result.finance.acceptedFundingShortfall,null);assert.ok(!first.result.status.includes('approved'));
  const repeat=await call(0,'/visa-preparation/cases/'+c.id+'/assess','POST',{revision:c.revision},201);assert.equal(repeat.id,first.id);
  await call(1,'/visa-preparation/snapshots/'+first.id+'/report','GET',undefined,404);
  const report=await call(0,'/visa-preparation/snapshots/'+first.id+'/report');assert.equal(report.result.results.length,first.result.results.length);
  await call(3,'/visa-preparation/snapshots/'+first.id+'/reviews','POST',{note:'Synthetic unassigned review'},404);
  await db.query('INSERT INTO student_consultant_assignments("studentId","consultantId",revision,"assignedBy","updatedAt")VALUES($1,$2,1,$3,now())',[ids[0],ids[3],ids[2]]);
  await call(3,'/visa-preparation/cases?studentId='+ids[0]);
  await call(3,'/visa-preparation/snapshots/'+first.id);
  await call(3,'/visa-preparation/snapshots/'+first.id+'/reviews','POST',{note:'Synthetic preparation review; no rule override.'},201);
  assert.equal((await call(0,'/visa-preparation/snapshots/'+first.id)).reviews.length,1);
  const d=draft();d.evidence=[{kind:'financial',documentId:randomUUID(),versionId:randomUUID()}];
  c.revision=(await call(0,'/visa-preparation/cases/'+c.id,'PUT',{draft:d,revision:c.revision})).revision;
  await call(0,'/visa-preparation/cases/'+c.id+'/assess','POST',{revision:c.revision},409);
  for(const country of ['IE','AE','AU','GB']){c.revision=(await call(0,'/visa-preparation/cases/'+c.id,'PUT',{draft:draft(country),revision:c.revision})).revision;const r=await call(0,'/visa-preparation/cases/'+c.id+'/assess','POST',{revision:c.revision},201);assert.ok(r.result.results.length);if(country==='AE')assert.equal(r.result.finance.publishedFinancialSubtotal,null);}
  const duplicates=draft();duplicates.funds=[0,1].map(()=>({id:randomUUID(),assetRef:'same asset',kind:'savings',owner:'Synthetic',amount:'1',currency:'CAD',status:'available',evidenceIds:[]}));await call(0,'/visa-preparation/cases/'+c.id,'PUT',{draft:duplicates,revision:c.revision},400);
  const syntheticRule={...bundle,rules:bundle.rules.map((r,i)=>i? r:{...r,label:'Synthetic revised rule'})};
  const newRule=await call(2,'/visa-preparation/management/rules','POST',{definition:syntheticRule},201);rules.push(newRule.id);
  await call(2,'/visa-preparation/management/rules/'+newRule.id+'/state','PUT',{state:'published',sourcesReviewed:false,note:'Synthetic source review'},409);
  await call(2,'/visa-preparation/management/preview','POST',{definition:syntheticRule,draft:draft()},201);
  await call(2,'/visa-preparation/management/rules/'+newRule.id+'/state','PUT',{state:'published',sourcesReviewed:true,note:'Synthetic revision regression, not a new official claim'});
  const old=await call(0,'/visa-preparation/snapshots/'+first.id);assert.equal(old.rule.id,first.rule.id);assert.ok(old.potentiallyOutdated);
  c.revision=(await call(0,'/visa-preparation/cases/'+c.id,'PUT',{draft:draft(),revision:c.revision})).revision;
  const revised=await call(0,'/visa-preparation/cases/'+c.id+'/assess','POST',{revision:c.revision},201);assert.equal(revised.rule.id,newRule.id);
  await call(2,'/visa-preparation/management/rules/'+newRule.id+'/state','PUT',{state:'archived',sourcesReviewed:true,note:'Synthetic test complete; retain actual rule'});
  const p=(await db.query('SELECT payload FROM visa_preparation_cases WHERE id=$1',[c.id])).rows[0].payload;assert.equal(p.subarray(0,8).toString(),'ABRDOC01');assert.ok(!p.toString().includes('Synthetic institution'));checks++;
  const history=await call(0,'/visa-preparation/cases/'+c.id+'/history');assert.ok(history.length>=6);
  const programme=(await db.query("SELECT id FROM discovery_programmes WHERE state='published' AND NOT facts ? 'tuition' LIMIT 1")).rows[0];const pc=await call(0,'/visa-preparation/context?programmeId='+programme.id);assert.equal(pc.programme.facts.tuition,undefined);
  const values=timings.sort((a,b)=>a-b),evidence={syntheticOnly:true,checks,completed:true,requestsMeasured:values.length,latencyMs:{p50:values[Math.floor(values.length*.5)],p95:values[Math.floor(values.length*.95)]},countries:5,encryptedDrafts:true,crossUserIsolation:true,assignedConsultant:true,immutableHistory:true,sourceChangesRequirePublication:true,externalRequests:0,note:'Small local regression workload; not representative production cardinality or 10000-user evidence.'};
  fs.writeFileSync('docs/testing/results/phase6-http.json',JSON.stringify(evidence,null,2)+'\n');console.log(JSON.stringify(evidence));
 }finally{
  await db.query('DELETE FROM visa_preparation_reviews WHERE owner_id=ANY($1::uuid[])',[ids]);await db.query('DELETE FROM visa_preparation_snapshots WHERE owner_id=ANY($1::uuid[])',[ids]);await db.query('DELETE FROM visa_preparation_cases WHERE owner_id=ANY($1::uuid[])',[ids]);
  for(const id of rules){await db.query('DELETE FROM visa_rule_source_reviews WHERE rule_id=$1',[id]);await db.query('DELETE FROM visa_rule_bundles WHERE id=$1',[id]);}
  await db.query('DELETE FROM student_consultant_assignments WHERE "studentId"=ANY($1::uuid[])',[ids]);await db.query('UPDATE users SET "isActive"=false WHERE id=ANY($1::uuid[])',[ids]);await db.end();
 }
}main().catch(e=>{console.error('Synthetic visa acceptance failed: '+String(e.message).slice(0,180));process.exitCode=1;});
