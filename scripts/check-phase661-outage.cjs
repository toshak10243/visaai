// Real optional-worker outage/recovery; no student data or generation.
const assert=require('assert/strict'),fs=require('fs'),{execFileSync}=require('child_process');
const {KnowledgeService}=require('../backend/dist/modules/documents/knowledge.service');
const Redis=require('../backend/node_modules/ioredis');
const run=(action)=>execFileSync('python',['scripts/knowledge-local.py',action],{stdio:'pipe',timeout:90000});
(async()=>{
 let checks=0;const check=(v)=>{assert(v);checks++;};
 const redis=new Redis({host:process.env.REDIS_HOST||'127.0.0.1',port:Number(process.env.REDIS_PORT||6379),password:process.env.REDIS_PASSWORD||undefined,lazyConnect:true,connectTimeout:5000,maxRetriesPerRequest:0});
 try {check(await redis.ping()==='PONG');}finally{redis.disconnect();}
 const service=new KnowledgeService({}, {}, {});
 run('stop');
 try {
  await assert.rejects(()=>service.embed(['Synthetic unavailable worker'],true),e=>e.getStatus()===503&&!e.message.includes('ECONN'));checks++;
  check((await fetch('http://127.0.0.1:8000/api/v1/documents/capabilities',{headers:{'X-Service-Key':process.env.OCR_SERVICE_KEY||''}})).ok);
  check((await fetch((process.env.ACCEPTANCE_FRONTEND_URL||'http://127.0.0.1:3001')+'/login')).ok);
 } finally {run('start');}
 let ready=false;
 for(let i=0;i<30;i++){
  try{const r=await fetch('http://127.0.0.1:8003/health',{headers:{'X-Service-Key':process.env.OCR_SERVICE_KEY||''}});if(r.ok){ready=true;break;}}catch{}
  await new Promise(r=>setTimeout(r,1000));
 }
 check(ready);
 check((await service.embed(['Synthetic recovered worker'],true))[0].length===384);
 fs.writeFileSync(process.env.PHASE663_ACCEPTANCE==='true'?'docs/testing/results/phase663-outage.json':process.env.PHASE662_ACCEPTANCE==='true'?'docs/testing/results/phase662-outage.json':'docs/testing/results/phase661-outage.json',JSON.stringify({passed:true,checks,actualOptionalWorkerStopRestart:true,redis:'PONG',ocrAndLoginHealthDuringEmbeddingOutage:true,noOwnerRows:true,generation:false},null,2)+'\n');
 console.log(JSON.stringify({passed:true,checks}));
})().catch(e=>{console.error('Synthetic outage check failed: '+e.message.slice(0,120));process.exitCode=1;});
