// Synthetic in-memory encrypted fallback limits; no owner rows or embeddings.
const fs = require('fs'), crypto = require('crypto'), {performance} = require('perf_hooks');
const {retrieveChunks}=require('../backend/dist/modules/documents/knowledge.engine');
const records=[];
for(const count of [10,40,80,160]){
 const chunks=Array.from({length:count},(_,i)=>({id:String(i),section:'projects',text:`Project ${i}: Developed a warehouse service using Python PostgreSQL React TypeScript Docker and accessible controls.`,source:{page:1},vector:Array.from({length:384},(_,j)=>j===0?1:0)}));
 const json=Buffer.from(JSON.stringify(chunks)), key=crypto.randomBytes(32),iv=crypto.randomBytes(12);
 const cipher=crypto.createCipheriv('aes-256-gcm',key,iv);const encrypted=Buffer.concat([cipher.update(json),cipher.final()]),tag=cipher.getAuthTag();
 const times=[], decrypts=[],cpu=process.cpuUsage();let peak=0;
 for(let i=0;i<120;i++){
  let start=performance.now();const decrypt=crypto.createDecipheriv('aes-256-gcm',key,iv);decrypt.setAuthTag(tag);const decoded=JSON.parse(Buffer.concat([decrypt.update(encrypted),decrypt.final()]));decrypts.push(performance.now()-start);
  start=performance.now();retrieveChunks(decoded,'warehouse Python PostgreSQL accessible controls project','hybrid',chunks[0].vector);times.push(performance.now()-start);peak=Math.max(peak,process.memoryUsage().rss);
 }
 const quant=(v,q)=>v.sort((a,b)=>a-b)[Math.ceil(q*v.length)-1];
 records.push({chunks:count,payloadBytes:json.length,encryptedBytes:encrypted.length+iv.length+tag.length,p50SearchMs:quant(times,.5),p95SearchMs:quant(times,.95),maxSearchMs:Math.max(...times),p95DecryptParseMs:quant(decrypts,.95),rssBytes:peak,cpuMicros:process.cpuUsage(cpu)});
}
const label=process.argv[2]||'baseline';fs.writeFileSync(`docs/testing/results/${process.env.PHASE663_ACCEPTANCE==='true'?'phase663':process.env.PHASE662_ACCEPTANCE==='true'?'phase662':'phase661'}-bound-${label}.json`,JSON.stringify({syntheticOnly:true,iterations:120,limits:{documents:3,chunksPerDocument:160,returnItems:5},notDatabaseOrConcurrentCapacity:true,records},null,2)+'\n');console.log(JSON.stringify(records));
