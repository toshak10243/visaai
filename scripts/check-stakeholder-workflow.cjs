// Local synthetic owner/assignment/upload workflow. No private documents or external generation.
const {Client}=require('../backend/node_modules/pg');
const {hashPassword}=require('../backend/dist/auth/passwords');
const {randomUUID,randomBytes}=require('crypto');
const fs=require('fs'),path=require('path'),assert=require('assert/strict');
const {execFileSync}=require('child_process');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function main(){
 if(process.env.NODE_ENV==='production'||!['localhost','127.0.0.1'].includes(process.env.DB_HOST||'localhost'))throw Error('Local only');
 const db=new Client({host:process.env.DB_HOST||'localhost',port:Number(process.env.DB_PORT||5432),user:process.env.DB_USERNAME,password:process.env.DB_PASSWORD,database:process.env.DB_NAME});await db.connect();
 const users=[],checks=[];let calls=0;
 async function http(actor,method,route,body,status=200){calls++;const multipart=body instanceof FormData;const res=await fetch('http://localhost:4000/api/v1'+route,{method,headers:{Origin:'http://localhost:3000',...(actor?{Authorization:'Bearer '+actor.token}:{}),...(!multipart?{'Content-Type':'application/json'}:{})},body:body===undefined?undefined:multipart?body:JSON.stringify(body)});if(res.status===429&&status!==429){await sleep(Math.min(120,Math.max(1,Number(res.headers.get('retry-after'))||61))*1000);return http(actor,method,route,body,status)}let data;try{data=await res.json()}catch{data={}}assert.equal(res.status,status,method+' '+route.replace(/\?.*/,''));return data;}
 const mark=s=>checks.push(s);
 try{
  const policies=await http(null,'GET','/auth/policies');
  async function user(role){const id=randomUUID(),email='stakeholder-'+id+'@example.test',password=randomBytes(24).toString('base64url')+' Aa1!';users.push(id);await db.query(`INSERT INTO users(id,"firstName","lastName",email,"passwordHash",role,provider,"isEmailVerified","isActive","notificationPreferences")VALUES($1,'Synthetic','Workflow',$2,$3,$4,'local',true,true,'{"email":false,"inApp":true}')`,[id,email,await hashPassword(password),role]);await db.query('INSERT INTO auth_account_controls(user_id,consents)VALUES($1,$2)',[id,JSON.stringify({termsVersion:policies.termsVersion,privacyVersion:policies.privacyVersion,acceptedAt:new Date().toISOString()})]);const login=await http(null,'POST','/auth/login',{email,password});return {id,role,token:login.accessToken,email,password};}
  const a=await user('student'),b=await user('student'),staff=await user('consultant'),admin=await user('admin');
  await db.query('INSERT INTO student_consultant_assignments("studentId","consultantId",revision,"assignedBy","updatedAt")VALUES($1,$2,1,$3,now())',[a.id,staff.id,admin.id]);
  const contacts=await http(a,'GET','/document-workflow/contacts');assert.equal(contacts.whatsapp,'919024154995');assert.equal(contacts.email,'digiinksolutions2505@gmail.com');mark('approved contacts');
  await http(null,'GET','/document-workflow/requests',undefined,401);await http(b,'GET','/document-workflow/requests?ownerId='+a.id,undefined,403);await http(staff,'GET','/document-workflow/requests?ownerId='+b.id,undefined,403);mark('authentication and cross-owner assignment denial');
  const [{rows:programmes}]=await Promise.all([db.query("SELECT p.id,u.country FROM discovery_programmes p JOIN discovery_campuses c ON c.id=p.campus_id JOIN discovery_universities u ON u.id=c.university_id WHERE p.state='published' ORDER BY p.id LIMIT 1")]);
  const country=programmes[0].country,names={CA:'Canada',IE:'Ireland',AE:'UAE',AU:'Australia',GB:'United Kingdom'},currencies={CA:'CAD',IE:'EUR',AE:'AED',AU:'AUD',GB:'GBP'};
  await http(a,'PUT','/profiles/portfolio/destinations',{revision:0,step:2,records:[{id:randomUUID(),primaryCountry:names[country]}]});
  const planning=await http(a,'GET','/documents/planning-checklist');assert.equal(planning.country,names[country]);mark('saved destination drives current checklist');
  await http(a,'PUT','/discovery/preferences',{revision:0,preferences:{destinations:[country],currency:currencies[country],budgetBasis:'annual'}});
  await http(a,'POST','/discovery/saved',{programmeId:programmes[0].id},201);
  const context=await http(a,'POST','/document-workflow/context',{programmeId:programmes[0].id},201);assert(context.programme.assessment);mark('published shortlist context and live requirement assessment');
  await db.query(`UPDATE users SET "notificationPreferences"='{"email":true,"inApp":true}' WHERE id=$1`,[a.id]);
  const request=await http(a,'POST','/document-workflow/requests',{type:'resume',condition:'confirmed',instructions:'Synthetic local resume only.'},201);
  assert(request.url&&request.emailQueued);const token=request.url.split('#')[1];assert(/^[a-f0-9]{64}$/.test(token));
  const [{rows:[stored]}]=await Promise.all([db.query('SELECT * FROM document_requests WHERE id=$1',[request.id])]);assert(stored.token_hash!==token);assert(!stored.payload.toString().includes('Synthetic local resume'));mark('scoped hashed expiring link and encrypted instructions');
  const {rows:[mail]}=await db.query('SELECT payload,document_request_token_hash FROM auth_mail_jobs WHERE document_request_id=$1',[request.id]);assert(mail);assert.equal(mail.document_request_token_hash,stored.token_hash);assert(!mail.payload||!mail.payload.toString().includes(token));mark('encrypted transactional outbox');
  const duplicate=await http(a,'POST','/document-workflow/requests',{type:'resume',condition:'confirmed'},201);assert.equal(duplicate.id,request.id);assert(duplicate.existing);mark('request deduplication');
  await http(a,'POST','/document-workflow/requests/'+request.id+'/remind',{},409);mark('reminder cooldown');
  const inspected=await http(a,'POST','/document-workflow/links/inspect',{token},201);assert.equal(inspected.id,request.id);
  await http(b,'POST','/document-workflow/links/inspect',{token},400);await http(staff,'POST','/document-workflow/links/inspect',{token},403);mark('recipient and role-bound links');
  const makeFile=(bytes,name)=>{const f=new FormData();f.set('token',token);f.set('file',new Blob([bytes],{type:'application/pdf'}),name);return f;};
  await http(a,'POST','/document-workflow/links/upload',makeFile(Buffer.from('not a PDF'),'invalid.pdf'),400);mark('invalid upload rejected without consuming link');
  const code='import sys;sys.path[:0]='+JSON.stringify([path.resolve('ai-service/tests'),path.resolve('ai-service/.packages')])+';from intelligence_fixtures import pdf_fixture;sys.stdout.buffer.write(pdf_fixture('+JSON.stringify('SPECIMEN RESUME\nSynthetic Workflow\nSoftware Developer\nEmail: synthetic@example.test\nProfessional Summary\nBuilds tested software applications.\nSkills\nPython, JavaScript\nEducation\nBachelor of Science\nSPECIMEN University\n2020 - 2024')+'))';
  const pdf=execFileSync('python',['-c',code],{maxBuffer:2000000});const file=makeFile(pdf,'SPECIMEN-workflow.pdf');file.set('autoExtract','true');
  const twin=makeFile(pdf,'SPECIMEN-workflow.pdf');twin.set('autoExtract','true');
  const simultaneous=await Promise.all([file,twin].map(async body=>{calls++;const r=await fetch('http://localhost:4000/api/v1/document-workflow/links/upload',{method:'POST',headers:{Origin:'http://localhost:3000',Authorization:'Bearer '+a.token},body});return {status:r.status,data:await r.json()}}));
  assert.deepEqual(simultaneous.map(r=>r.status).sort(),[201,400]);const upload=simultaneous.find(r=>r.status===201).data;assert(upload.documentId);mark('concurrent scoped upload produces exactly one quarantined document');
  await http(a,'POST','/document-workflow/links/inspect',{token},400);await http(a,'POST','/document-workflow/links/upload',makeFile(pdf,'SPECIMEN-workflow.pdf'),400);mark('consumed link replay denied');
  let list=await http(a,'GET','/document-workflow/requests');assert.equal(list.items.find(i=>i.id===request.id).status,'pending');mark('upload does not imply confirmation');
  let results=[];for(let i=0;i<120;i++){const h=await http(a,'GET','/documents/'+upload.documentId+'/extractions');if(h.length){results=h;break;}await sleep(1500);}
  assert(results.length,'local extraction must finish');const result=await http(a,'GET','/documents/'+upload.documentId+'/extractions/'+results[0].id);assert(result.data.fields.length>0);assert(!result.confirmedData);mark('live ClamAV clean release and real local OCR persistence');
  const before=(await db.query('SELECT count(*)::int AS n FROM document_extraction_jobs WHERE "documentId"=$1',[upload.documentId])).rows[0].n;
  await http(a,'GET','/documents/'+upload.documentId+'/details');await http(a,'GET','/document-workflow/requests');const after=(await db.query('SELECT count(*)::int AS n FROM document_extraction_jobs WHERE "documentId"=$1',[upload.documentId])).rows[0].n;assert.equal(before,after);mark('refresh does not duplicate OCR');
  await http(a,'POST','/documents/'+upload.documentId+'/extractions/'+result.id+'/review',{revision:result.revision,action:'STUDENT_CONFIRMED',corrections:{}},201);
  list=await http(a,'GET','/document-workflow/requests');const fulfilled=list.items.find(i=>i.id===request.id);assert.equal(fulfilled.status,'fulfilled');assert.equal(fulfilled.documentStatus,'student_confirmed');mark('explicit confirmation synchronizes request');
  const {rows:[educationCount]}=await db.query('SELECT count(*)::int AS n FROM student_profile_education WHERE \"userId\"=$1',[a.id]);assert.equal(educationCount.n,0);mark('confirmation does not automatically overwrite profile education');
  const history=await http(a,'GET','/document-workflow/history/'+request.id);assert(history.length>=3);await http(b,'GET','/document-workflow/history/'+request.id+'?ownerId='+a.id,undefined,403);mark('private request audit history');
  const {rows:[cancelled]}=await db.query("SELECT count(*)::int AS n FROM auth_mail_jobs WHERE document_request_id=$1 AND status='pending'",[request.id]);assert.equal(cancelled.n,0);mark('obsolete reminder cancellation');
  const expired=await http(staff,'POST','/document-workflow/requests',{ownerId:a.id,type:'passport',condition:'clean'},201);assert(expired.url);await db.query("UPDATE document_requests SET expires_at=now()-interval '1 minute' WHERE id=$1",[expired.id]);await http(a,'POST','/document-workflow/links/inspect',{token:expired.url.split('#')[1]},400);mark('expired link denial');
  const renewed=await http(a,'POST','/document-workflow/requests/'+expired.id+'/remind',{},201);assert(renewed.url!==expired.url);await http(a,'POST','/document-workflow/links/inspect',{token:expired.url.split('#')[1]},400);await http(a,'POST','/document-workflow/links/inspect',{token:renewed.url.split('#')[1]},201);mark('expired link can be safely reissued without reviving its old token');
  const revoked=await http(a,'POST','/document-workflow/requests',{type:'bank_statement',condition:'clean'},201);await http(a,'POST','/document-workflow/requests/'+revoked.id+'/revoke',{},201);await http(a,'POST','/document-workflow/links/inspect',{token:revoked.url.split('#')[1]},400);mark('revocation denial');
  await http(a,'POST','/document-workflow/callbacks',{phone:'+919876543210',preferredTime:'Tomorrow 14:00 IST',category:'documents',consent:false},400);
  const callback=await http(a,'POST','/document-workflow/callbacks',{phone:'+919876543210',preferredTime:'Tomorrow 14:00 IST',category:'documents',message:'Synthetic callback test',consent:true},201);mark('explicit contact consent');
  await http(a,'POST','/document-workflow/callbacks',{phone:'+919876543210',preferredTime:'Tomorrow',category:'documents',consent:true},409);
  assert.equal((await http(b,'GET','/document-workflow/callbacks')).length,0);const queue=await http(staff,'GET','/document-workflow/callbacks');assert(queue.some(c=>c.id===callback.id));mark('callback dedupe and assignment isolation');
  await http(b,'POST','/document-workflow/callbacks/'+callback.id+'/status',{status:'resolved',revision:1},403);await http(staff,'POST','/document-workflow/callbacks/'+callback.id+'/status',{status:'contacted',revision:1},201);await http(staff,'POST','/document-workflow/callbacks/'+callback.id+'/status',{status:'resolved',revision:1},409);mark('staff action and stale-revision protection');
  await http(staff,'POST','/document-workflow/callbacks/'+callback.id+'/status',{status:'resolved',revision:2},201);mark('callback resolution');
  const {rows:[callbackRow]}=await db.query('SELECT payload FROM expert_callback_requests WHERE id=$1',[callback.id]);assert(!callbackRow.payload.toString().includes('9876543210'));mark('callback encryption');
  const {rows:[audit]}=await db.query('SELECT count(*)::int AS n FROM stakeholder_workflow_events WHERE owner_id=$1',[a.id]);assert(audit.n>=7);mark('durable audit history');
  await db.query('UPDATE student_consultant_assignments SET "consultantId"=NULL WHERE "studentId"=$1',[a.id]);await http(staff,'GET','/document-workflow/requests?ownerId='+a.id,undefined,403);mark('assignment revocation');
  fs.writeFileSync('docs/testing/results/stakeholder-http.json',JSON.stringify({syntheticOnly:true,checks:checks.length,requests:calls,passed:checks,externalGeneration:false,realEmailSent:false},null,2)+'\n');console.log(JSON.stringify({checks:checks.length,requests:calls,syntheticOnly:true}));
 }finally{
  if(users.length){await db.query("UPDATE auth_mail_jobs SET payload=NULL,status='expired' WHERE user_id=ANY($1::uuid[]) AND status='pending'",[users]);await db.query("UPDATE auth_sessions SET revoked_at=now(),revoke_reason='synthetic_cleanup' WHERE user_id=ANY($1::uuid[]) AND revoked_at IS NULL",[users]);await db.query('DELETE FROM expert_callback_requests WHERE owner_id=ANY($1::uuid[])',[users]);await db.query("UPDATE document_requests SET status='cancelled',token_hash=NULL WHERE owner_id=ANY($1::uuid[])",[users]);await db.query('UPDATE users SET "isActive"=false WHERE id=ANY($1::uuid[])',[users]);}
  await db.end();
 }
}
main().catch(e=>{console.error('Synthetic stakeholder workflow failed:',e.message);process.exitCode=1});
