// Actual PostgreSQL transactions, synthetic provider only, disposable schema.
const assert=require('node:assert/strict');
const {randomUUID}=require('node:crypto');
const {Client}=require('pg');
const {DataSource}=require('typeorm');
const path=require('node:path');
async function main(){
 if(process.env.NODE_ENV!=='development'||!['localhost','127.0.0.1'].includes(process.env.DB_HOST||'localhost'))throw Error('Local development only');
 const schema='abroados_interview_'+randomUUID().replaceAll('-','');
 if(!/^abroados_interview_[a-f0-9]{32}$/.test(schema))throw Error('Unsafe schema');
 const conn={host:process.env.DB_HOST,port:Number(process.env.DB_PORT||5432),user:process.env.DB_USERNAME,password:process.env.DB_PASSWORD,database:process.env.DB_NAME};
 const admin=new Client(conn);await admin.connect();let db;let checks=0;
 const ok=(value)=>{assert.ok(value,'check '+(++checks));};
 const reject=async(promise,status)=>{await assert.rejects(promise,e=>e.getStatus?.()===status);checks++;};
 const originalFetch=global.fetch,originalEnabled=process.env.INTERVIEW_AI_ENABLED,originalKey=process.env.OCR_SERVICE_KEY;
 const originalNodeEnv=process.env.NODE_ENV;
 try{
  await admin.query('CREATE SCHEMA "'+schema+'"');
  db=new DataSource({type:'postgres',host:conn.host,port:conn.port,username:conn.user,password:conn.password,database:conn.database,schema,extra:{options:'-c search_path='+schema+',public'},entities:[path.resolve('dist/modules/**/*.entity.js')],synchronize:true,logging:false});await db.initialize();
  const {User}=require('../dist/modules/users/entities/user.entity');
  const {StudentProfile}=require('../dist/modules/profiles/entities/profile.entity');
  const {InterviewSession}=require('../dist/modules/interviews/interview.entity');
  const {InterviewService}=require('../dist/modules/interviews/interview.service');
  const {InAppNotification}=require('../dist/modules/notifications/notification.entity');
  const {EmailNotificationOutbox}=require('../dist/modules/notifications/email-outbox.entity');
  const users=db.getRepository(User),sessions=db.getRepository(InterviewSession),profiles=db.getRepository(StudentProfile);
  const createUser=()=>users.save(users.create({firstName:'Synthetic',lastName:'Interview',email:randomUUID()+'@example.test',passwordHash:'test-only',role:'student',provider:'local',plan:'free',isActive:true,isEmailVerified:true}));
  const user=await createUser(),other=await createUser();const service=new InterviewService(db,sessions,profiles);
  await profiles.save(profiles.create({userId:user.id,degreeName:'Mathematics',targetUniversity:'Synthetic College',targetCourse:'Data Science',careerGoals:'Email synthetic@example.test'}));
  const start={country:'CA',mode:'practice',externalAiConsent:false};
  let s=await service.start(user,start);ok(s.currentQuestion.baseIndex===0);ok(!('pendingToken'in s));ok(s.profileSnapshot.careerGoals==='Email [email removed]');
  await reject(service.start(user,start),409);await reject(service.get(other.id,s.id),404);await reject(service.remove(user.id,s.id),409);
  const body={answer:'I studied statistics.',requestId:randomUUID(),revision:0};
  s=await service.answer(user.id,s.id,body);ok(s.turns.length===1);ok(s.turns[0].feedback===null);ok((await service.answer(user.id,s.id,body)).turns.length===1);
  await reject(service.answer(user.id,s.id,{...body,answer:'Changed answer'}),409);
  await reject(service.answer(user.id,s.id,{...body,requestId:randomUUID()}),409);
  await reject(service.answer(other.id,s.id,{...body,revision:1}),404);
  for(let i=1;i<6;i++)s=await service.answer(user.id,s.id,{answer:'My actual plan is to study statistics.',requestId:randomUUID(),revision:s.revision});
  ok(s.status==='completed'&&s.turns.length===6);ok(s.report.answerQualityScore===null);
  ok(await db.getRepository(InAppNotification).countBy({userId:user.id})===1);ok(await db.getRepository(EmailNotificationOutbox).countBy({userId:user.id})===1);
  await service.end(user.id,s.id);ok(await db.getRepository(EmailNotificationOutbox).countBy({userId:user.id})===1);
  await service.remove(user.id,s.id);ok((await service.list(user.id)).length===0);await reject(service.get(user.id,s.id),404);
  const tombstone=await sessions.findOneBy({id:s.id});ok(tombstone.turns.length===0&&Object.keys(tombstone.profileSnapshot).length===0&&tombstone.report===null);
  let turnCalls=0,fail=false,invalid=false,hold=null;
  process.env.INTERVIEW_AI_ENABLED='true';process.env.OCR_SERVICE_KEY='synthetic-key';
  global.fetch=async(url,options)=>{
   if(!String(url).startsWith('http://127.0.0.1:8000/api/v1/interview/'))throw Error('Unexpected network request');
   if(String(url).endsWith('/status'))return Response.json({available:true});
   turnCalls++;if(hold)await hold;if(fail)throw Error('Synthetic provider failure');
   const request=JSON.parse(options.body);ok(!JSON.stringify(request).includes('synthetic@example.test'));
   const dimension={score:3,reason:'Relevant statement.',quote:invalid?'not in the answer':'statistics'};
   return Response.json({feedback:{relevance:dimension,specificity:dimension,clarity:dimension,strengths:['Identifies study.'],improvements:['Explain a specific module.'],consistency_notes:[],answer_outline:'[Actual module] and statistics.',follow_up:null},provider:'anthropic',model:'synthetic-model',promptVersion:'synthetic-v1',usage:{input_tokens:20,output_tokens:20}});
  };
  await reject(service.start(user,{...start,mode:'ai'}),400);
  s=await service.start(user,{...start,mode:'ai',externalAiConsent:true});ok(!!s.consentedAt);
  let release;hold=new Promise(resolve=>release=resolve);const firstBody={answer:'I studied statistics.',requestId:randomUUID(),revision:0};
  const first=service.answer(user.id,s.id,firstBody);
  // Wait for the synthetic provider to be entered, bounded and without sleeping.
  const entered=Date.now();while(turnCalls===0){if(Date.now()-entered>5000)throw Error('Provider not entered');await new Promise(resolve=>setImmediate(resolve));}
  await reject(service.answer(user.id,s.id,{...firstBody,requestId:randomUUID()}),409);await reject(service.end(user.id,s.id),409);
  release();s=await first;hold=null;ok(s.revision===1&&s.turns[0].feedback.relevance.score===3);const called=turnCalls;
  await service.answer(user.id,s.id,firstBody);ok(turnCalls===called);
  invalid=true;await reject(service.answer(user.id,s.id,{answer:'statistics',requestId:randomUUID(),revision:1}),503);
  let stored=await sessions.findOneBy({id:s.id});ok(stored.revision===1&&stored.turns.length===1&&stored.pendingToken===null);invalid=false;
  // Recover an abandoned lease. Superseded provider results must not be committed.
  await sessions.update(s.id,{pendingAt:new Date(Date.now()-100000),pendingToken:randomUUID()});
  s=await service.answer(user.id,s.id,{answer:'statistics',requestId:randomUUID(),revision:1});ok(s.revision===2);
  fail=true;
  for(let i=0;i<3;i++)await reject(service.answer(user.id,s.id,{answer:'statistics',requestId:randomUUID(),revision:2}),503);
  const before=turnCalls;await reject(service.answer(user.id,s.id,{answer:'statistics',requestId:randomUUID(),revision:2}),409);ok(turnCalls===before);fail=false;
  s=await service.end(user.id,s.id);ok(s.report.answerQualityScore===75&&s.status==='abandoned');
  process.env.NODE_ENV='production';await reject(service.start(other,{...start,mode:'ai',externalAiConsent:true}),403);process.env.NODE_ENV=originalNodeEnv;
  // A late response cannot overwrite a newer lease or an ended session.
  let fenced=await service.start(other,{...start,mode:'ai',externalAiConsent:true});
  hold=new Promise(resolve=>release=resolve);const initialCalls=turnCalls;
  const pending=service.answer(other.id,fenced.id,{answer:'statistics',requestId:randomUUID(),revision:0});
  const claimDeadline=Date.now()+5000;while(turnCalls===initialCalls){if(Date.now()>claimDeadline)throw Error('Provider not entered');await new Promise(resolve=>setImmediate(resolve));}
  const newerToken=randomUUID();await sessions.update(fenced.id,{pendingToken:newerToken});release();await reject(pending,409);hold=null;
  stored=await sessions.findOneBy({id:fenced.id});ok(stored.turns.length===0&&stored.pendingToken===newerToken);
  await sessions.update(fenced.id,{pendingAt:new Date(Date.now()-100000)});await service.end(other.id,fenced.id);
  // Deletion retains only minimal operational metadata so limits cannot be reset.
  const capped=await createUser();for(let i=0;i<5;i++){const q=await service.start(capped,start);await service.end(capped.id,q.id);await service.remove(capped.id,q.id);}await reject(service.start(capped,start),409);
  ok((await service.list(other.id)).length===1);
  console.log(checks+' isolated interview checks passed (fake provider only)');
 }finally{
  global.fetch=originalFetch;process.env.NODE_ENV=originalNodeEnv;
  if(originalEnabled===undefined)delete process.env.INTERVIEW_AI_ENABLED;else process.env.INTERVIEW_AI_ENABLED=originalEnabled;
  if(originalKey===undefined)delete process.env.OCR_SERVICE_KEY;else process.env.OCR_SERVICE_KEY=originalKey;
  if(db?.isInitialized)await db.destroy();await admin.query('DROP SCHEMA IF EXISTS "'+schema+'" CASCADE');await admin.end();
 }
}
main().catch(e=>{console.error(e.message);process.exitCode=1;});
