const fs=require('node:fs');
// Loopback-only synthetic HTTP acceptance; no provider or email requests.
const assert=require('node:assert/strict'),{randomUUID}=require('node:crypto'),{Client}=require('pg'),sharp=require('sharp');
const {hashPassword}=require('../dist/auth/passwords');
(async()=>{
 if(process.env.NODE_ENV!=='development'||!['localhost','127.0.0.1'].includes(process.env.DB_HOST||'localhost'))throw Error('Development loopback only');
 const db=new Client({host:process.env.DB_HOST||'localhost',port:Number(process.env.DB_PORT||5432),user:process.env.DB_USERNAME,password:process.env.DB_PASSWORD,database:process.env.DB_NAME});await db.connect();
 const ids=[randomUUID(),randomUUID()];let checks=0;
 const call=async(path,method='GET',body,token,expected=200)=>{
  const r=await fetch('http://localhost:4000/api/v1'+path,{method,headers:{Origin:process.env.FRONTEND_URL||'http://localhost:3000',...(token?{Authorization:'Bearer '+token}:{}),...(body instanceof FormData?{}:{'Content-Type':'application/json'})},...(body===undefined?{}:{body:body instanceof FormData?body:JSON.stringify(body)})});
  assert.equal(r.status,expected,path+' returned '+r.status);checks++;return r;
 };
 try{
  const policies=await(await call('/auth/policies')).json();const pass='Synthetic local profile acceptance phrase 2864';const hash=await hashPassword(pass);const tokens=[];
  for(const id of ids){
   const email='profile-http-'+id+'@example.test';
   await db.query('INSERT INTO users(id,"firstName","lastName",email,phone,"passwordHash",role,provider,"isEmailVerified","isPhoneVerified","isActive")VALUES($1,$2,$3,$4,$5,$6,$7,$8,true,false,true)',[id,'Synthetic','Profile',email,'+14165550123',hash,'student','local']);
   await db.query('INSERT INTO auth_account_controls(user_id,consents)VALUES($1,$2)',[id,JSON.stringify({termsVersion:policies.termsVersion,privacyVersion:policies.privacyVersion,acceptedAt:new Date().toISOString()})]);
   tokens.push((await(await call('/auth/login','POST',{email,password:pass},undefined,200)).json()).accessToken);
  }
  await call('/profiles/portfolio','GET',undefined,undefined,401);
  let p=await(await call('/profiles/portfolio','GET',undefined,tokens[0])).json();assert.equal(p.revision,0);checks++;
  await call('/profiles/portfolio/personal','PUT',{revision:0,step:2,records:[],userId:ids[1]},tokens[0],400);
  p=await(await call('/profiles/portfolio/destinations','PUT',{revision:p.revision,step:2,records:[{id:randomUUID(),primaryCountry:'UAE',destinationCity:'Dubai',alternativeCountries:['Ireland','Canada']}]},tokens[0])).json();
  assert.equal(p.records.destinations[0].primaryCountry,'UAE');checks++;
  const synced=await db.query('SELECT "targetCountry" FROM users WHERE id=$1',[ids[0]]);assert.equal(synced.rows[0].targetCountry,'AE');checks++;
  await call('/profiles/portfolio/destinations','PUT',{revision:0,step:2,records:[]},tokens[0],409);
  const other=await(await call('/profiles/portfolio','GET',undefined,tokens[1])).json();assert.equal(other.records.destinations.length,0);checks++;
  await call('/profiles/portfolio/complete','POST',{revision:p.revision},tokens[0],400);
  const bad=new FormData();bad.append('file',new Blob([Buffer.from([137,80,78,71,13,10,26,10])],{type:'image/png'}),'fake.png');await call('/profiles/avatar','POST',bad,tokens[0],400);
  const png=await sharp({create:{width:32,height:32,channels:3,background:'#1B3A6B'}}).png().toBuffer();const form=new FormData();form.append('file',new Blob([png],{type:'image/png'}),'test.png');
  const uploaded=await(await call('/profiles/avatar','POST',form,tokens[0],201)).json();
  const image=await call('/profiles/avatar','GET',undefined,tokens[0]);assert.equal(image.headers.get('content-type'),'image/jpeg');checks++;
  await call('/profiles/avatar','GET',undefined,tokens[1],404);
  const publicImage=await fetch('http://localhost:4000'+uploaded.avatarUrl);assert.equal(publicImage.status,404);checks++;
  await call('/profiles/avatar','DELETE',undefined,tokens[0]);await call('/profiles/avatar','GET',undefined,tokens[0],404);
  const jobs=await db.query('SELECT 1 FROM auth_mail_jobs WHERE user_id=ANY($1::uuid[])',[ids]);assert.equal(jobs.rowCount,0);checks++;
  if(process.env.PROFILE_BENCHMARK==='true'){
   const read=[],write=[];const start=performance.now();
   await Promise.all(tokens.map(async token=>{
    for(let i=0;i<6;i++){
     let t=performance.now();const snapshot=await(await call('/profiles/portfolio','GET',undefined,token)).json();read.push(performance.now()-t);
     t=performance.now();await call('/profiles/portfolio/destinations','PUT',{revision:snapshot.revision,step:snapshot.step,records:snapshot.records.destinations},token);write.push(performance.now()-t);
     await new Promise(r=>setTimeout(r,150));
    }
   }));
   const duration=(performance.now()-start)/1000;const stats=a=>{a.sort((x,y)=>x-y);const q=p=>Number(a[Math.min(a.length-1,Math.ceil(a.length*p)-1)].toFixed(2));return {samples:a.length,p50Ms:q(.5),p95Ms:q(.95),p99Ms:q(.99)}};
   const report={scope:'Local smoke benchmark only; not representative capacity validation',concurrentSyntheticUsers:2,iterationsPerUser:6,thinkTimeMs:150,requests:read.length+write.length,durationSeconds:Number(duration.toFixed(2)),requestsPerSecond:Number(((read.length+write.length)/duration).toFixed(2)),read:stats(read),write:stats(write),unexpectedErrors:0,serverResourceMonitoring:'Not collected; staging CPU/memory/DB connection monitoring pending',timestamp:new Date().toISOString()};
   const dir=require('path').resolve(process.cwd(),'../docs/testing/results');fs.mkdirSync(dir,{recursive:true});fs.writeFileSync(require('path').join(dir,'phase2-local-benchmark.json'),JSON.stringify(report,null,2));console.log(JSON.stringify(report));
  }
  console.log(checks+' live local profile HTTP checks passed; synthetic users and photos only; no emails sent.');
 }finally{
  for(const id of ids){
   const rows=await db.query('SELECT "avatarUrl" FROM users WHERE id=$1',[id]);const name=rows.rows[0]?.avatarUrl?.match(/^\/uploads\/avatars\/([0-9a-f-]{36}\.(?:jpg|png|webp))$/i)?.[1];if(name)await fs.promises.unlink(require('path').join(process.cwd(),'uploads','avatars',name)).catch(()=>{});
   for(const key of ['destinations','personal','education','language','experience','preferences','finances','immigration'])await db.query('DELETE FROM student_profile_'+key+' WHERE "userId"=$1',[id]);
   await db.query('DELETE FROM student_profiles WHERE "userId"=$1',[id]);await db.query('DELETE FROM audit_logs WHERE "userId"=$1',[id]);
   for(const table of ['auth_sessions','auth_challenges','auth_mail_jobs','auth_account_controls'])await db.query('DELETE FROM '+table+' WHERE user_id=$1',[id]);
   await db.query('DELETE FROM auth_events WHERE user_id=$1 OR actor_id=$1',[id]);await db.query('DELETE FROM users WHERE id=$1',[id]);
  }
  await db.end();
 }
})().catch(e=>{console.error(e.message);process.exitCode=1});
