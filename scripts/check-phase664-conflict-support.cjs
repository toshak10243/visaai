// Pure support-component replay of historical frozen synthetic conflict cases.
// Gold sources are supplied explicitly: this does not measure retrieval/ranking,
// create an index, contact providers or retry the restricted indexed journey.
const fs = require("fs");
const assert = require("assert/strict");
const { assessSupport } = require("../backend/dist/modules/documents/knowledge.support");
const data = JSON.parse(fs.readFileSync("docs/testing/results/phase661-retrieval-manifest.json", "utf8"));
const queries = data.queries.filter(q=>q.intent.startsWith("conflict"));
assert.equal(queries.length,12);
const rows = queries.map(q=>{
  const candidates=data.sources.filter(s=>q.gold.includes(s.id));
  const result=assessSupport(q.text,candidates);
  return {query:q.text,language:q.language,outcome:result.outcome,accepted:result.accepted.map(c=>c.id),conflicting:result.conflicting.map(c=>c.id),expected:q.gold};
});
assert.ok(rows.every(r=>r.accepted.length===0));
const result={syntheticOnly:true,componentOnly:true,goldCandidatesSupplied:true,indexCreated:false,network:false,generation:false,cases:rows.length,acceptedAsFacts:rows.filter(r=>r.accepted.length).length,conflictOutcome:rows.filter(r=>r.outcome==="CONFLICTING_EVIDENCE").length,abstainedWithoutConflictOutcome:rows.filter(r=>r.outcome!=="CONFLICTING_EVIDENCE").length,rows};
fs.writeFileSync("docs/testing/results/phase664-conflict-support.json",JSON.stringify(result,null,2)+"\n");
console.log(JSON.stringify({cases:result.cases,acceptedAsFacts:result.acceptedAsFacts,conflictOutcome:result.conflictOutcome,abstainedWithoutConflictOutcome:result.abstainedWithoutConflictOutcome}));
