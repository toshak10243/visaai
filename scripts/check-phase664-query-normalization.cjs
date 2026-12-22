// Synthetic query-normalization audit only; no index, API or private query log.
const fs=require("fs"),assert=require("assert/strict");
const {describeEvidenceQuery}=require("../backend/dist/modules/documents/knowledge.support");
const rows=[];
for (const name of ["phase663-retrieval-manifest.json","phase664-retrieval-manifest.json"]) {
  const data=JSON.parse(fs.readFileSync("docs/testing/results/"+name,"utf8"));
  assert.equal(data.syntheticOnly,true);
  for (const q of data.queries) {
    assert.ok(typeof q.text==="string" && q.text.length<=4000);
    const trace=describeEvidenceQuery(q.text);
    assert.equal(trace.originalQuery,q.text);
    assert.equal(trace.translationVerified,false);
    rows.push({manifest:name,language:q.language,...trace});
  }
}
fs.writeFileSync("docs/testing/results/phase664-query-normalization.json",JSON.stringify({syntheticOnly:true,indexCreated:false,network:false,records:rows},null,2)+"\n");
console.log(rows.length+" synthetic original/normalized query records audited");
