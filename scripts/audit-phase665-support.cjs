// Pure replay of previously recorded candidate IDs. No indexing, network,
// authorization bypass or rerun of the blocked synthetic-index journey.
const fs=require('fs'), crypto=require('crypto');
const {assessSupport,traceEvidenceSupport}=require('../backend/dist/modules/documents/knowledge.support');
const read=name=>JSON.parse(fs.readFileSync(`docs/testing/results/${name}`,'utf8'));
const manifest=read('phase663-retrieval-manifest.json');
const baseline=read('phase664-exposed-retrieval.json');
const rows=baseline.rows.map(r=>{
  const candidates=r.candidates.map(id=>manifest.sources.find(s=>s.id===id)).filter(Boolean);
  const before=process.hrtime.bigint(), result=assessSupport(r.query,candidates);
  return {query:r.query,language:r.language,gold:r.gold,candidateIds:r.candidates,
    previousAccepted:r.accepted,previousOutcome:r.outcome,
    accepted:result.accepted.map(c=>c.id),conflicting:result.conflicting.map(c=>c.id),outcome:result.outcome,
    assessmentMs:Number(process.hrtime.bigint()-before)/1e6,
    goldTraces:manifest.sources.filter(s=>r.gold.includes(s.id)).map(c=>({sourceId:c.id,...traceEvidenceSupport(r.query,c)}))};
});
function metrics(rs){const p=rs.filter(r=>r.gold.length),n=rs.filter(r=>!r.gold.length);return {
  positives:p.length,positiveAccepted:p.filter(r=>r.accepted.some(id=>r.gold.includes(id))).length,
  positiveAbstentions:p.filter(r=>!r.accepted.length).length,
  wrongPositiveAcceptances:p.filter(r=>r.accepted.some(id=>!r.gold.includes(id))).length,
  negatives:n.length,negativeRejected:n.filter(r=>!r.accepted.length).length,
  falseAcceptances:n.filter(r=>r.accepted.length).length};}
const audit={syntheticOnly:true,exposedRegression:true,indexCreated:false,network:false,
  limitation:'Fixed historical candidate window, no fresh embedding/ranking measurement; authored exposed queries.',
  baselineSha256:crypto.createHash('sha256').update(fs.readFileSync('docs/testing/results/phase664-exposed-retrieval.json')).digest('hex'),
  metrics:metrics(rows),byLanguage:Object.fromEntries(['English','Hindi','Hinglish'].map(l=>[l,metrics(rows.filter(r=>r.language===l))])),
  previouslyRejectedHindi:rows.filter(r=>r.language==='Hindi'&&r.gold.length&&!r.previousAccepted.length),
  previouslyRejectedHinglish:rows.filter(r=>r.language==='Hinglish'&&r.gold.length&&!r.previousAccepted.length),rows};
fs.writeFileSync('docs/testing/results/phase665-exposed-support.json',JSON.stringify(audit,null,2)+'\n');
console.log(JSON.stringify({metrics:audit.metrics,byLanguage:audit.byLanguage}));
