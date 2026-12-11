// Disposable local users, practice-only. No AI/provider or outbound email calls.
const assert=require('node:assert/strict');const {randomUUID}=require('node:crypto');const {Client}=require('pg');const bcrypt=require('bcrypt');
async function main(){
 if(process.env.NODE_ENV!=='development'||!['localhost','127.0.0.1'].includes(process.env.DB_HOST||'localhost'))throw Error('Local development only');
 const db=new Client({host:process.env.DB_HOST,port:Number(process.env.DB_PORT||5432),user:process.env.DB_USERNAME,password:process.env.DB_PASSWORD,database:process.env.DB_NAME});const ids=[randomUUID(),randomUUID()];let checks=0;
 async function call(route,token='',body,expected=200,method=body?'POST':'GET'){
  const response=await fetch('http://127.0.0.1:4000/api/v1'+route,{method,headers:{Origin:process.env.FRONTEND_URL||'http://localhost:3000','Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},...(body?{body:JSON.stringify(body)}:{})});const text=await response.text();assert.equal(response.status,expected,route+': '+text.slice(0,120));checks++;if(route.startsWith('/interviews')&&response.ok){assert.equal(response.headers.get('cache-control'),'no-store');checks++;}return JSON.parse(text);
 }
 try{
  await db.connect();const tokens=[];
  for(const id of ids){await db.query('INSERT INTO users(id,"firstName","lastName",email,"passwordHash",role,provider,"isEmailVerified","isActive",plan,"notificationPreferences") VALUES($1,$2,$3,$4,$5,$6,$7,true,true,$8,$9)',[id,'Synthetic','Interview',`interview-${id}@example.test`,await bcrypt.hash('Synthetic123!',4),'student','local','free',{email:false,inApp:true,whatsapp:false}]);tokens.push((await call('/auth/login','',{email:`interview-${id}@example.test`,password:'Synthetic123!'},200)).accessToken);}
  await call('/interviews','',undefined,401);
  const cap=await call('/interviews/capabilities',tokens[0]);assert.equal(typeof cap.aiAvailable,'boolean');checks++;
  const setup={country:'DE',mode:'practice',externalAiConsent:false};
  await call('/interviews',tokens[0],{...setup,country:'UK'},400);
  await call('/interviews',tokens[0],{...setup,userId:ids[1]},400);
  let session=await call('/interviews',tokens[0],setup,201);assert.equal(session.currentQuestion.baseIndex,0);assert.equal(session.mode,'practice');assert.ok(!('pendingToken'in session));checks+=3;
  await call('/interviews',tokens[0],setup,409);
  await call(`/interviews/${session.id}`,tokens[1],undefined,404);
  const body={answer:'I studied statistics and want to develop these skills.',revision:0,requestId:randomUUID()};
  await call(`/interviews/${session.id}/answers`,tokens[1],body,404);
  await call(`/interviews/${session.id}/answers`,tokens[0],{...body,revision:-1},400);
  session=await call(`/interviews/${session.id}/answers`,tokens[0],body,201);assert.equal(session.turns.length,1);assert.equal(session.turns[0].feedback,null);checks+=2;
  const duplicate=await call(`/interviews/${session.id}/answers`,tokens[0],body,201);assert.equal(duplicate.turns.length,1);checks++;
  await call(`/interviews/${session.id}/answers`,tokens[0],{...body,requestId:randomUUID()},409);
  await call(`/interviews/${session.id}/end`,tokens[1],{},404);
  await call(`/interviews/${session.id}`,tokens[0],undefined,409,'DELETE');
  session=await call(`/interviews/${session.id}/end`,tokens[0],{},201);assert.equal(session.status,'abandoned');assert.equal(session.report.answerQualityScore,null);checks+=2;
  const owned=await call('/interviews',tokens[0]);assert.equal(owned.length,1);assert.ok(!('turns'in owned[0]));checks+=2;
  assert.equal((await call('/interviews',tokens[1])).length,0);checks++;
  assert.equal((await db.query('SELECT count(*)::int AS n FROM email_notification_outbox WHERE "userId"=$1',[ids[0]])).rows[0].n,0);checks++;
  assert.equal((await db.query('SELECT count(*)::int AS n FROM in_app_notifications WHERE "userId"=$1',[ids[0]])).rows[0].n,1);checks++;
  await call(`/interviews/${session.id}`,tokens[1],undefined,404,'DELETE');
  await call(`/interviews/${session.id}`,tokens[0],undefined,200,'DELETE');
  await call(`/interviews/${session.id}`,tokens[0],undefined,404);
  const deleted=(await db.query('SELECT turns,"profileSnapshot",report FROM interview_sessions WHERE id=$1',[session.id])).rows[0];assert.deepEqual(deleted.turns,[]);assert.deepEqual(deleted.profileSnapshot,{});assert.equal(deleted.report,null);checks+=3;
  console.log(checks+' interview HTTP/privacy checks passed');
 }finally{await db.query('DELETE FROM users WHERE id=ANY($1::uuid[])',[ids]);await db.end();}
}
main().catch(e=>{console.error(e.message);process.exitCode=1;});
