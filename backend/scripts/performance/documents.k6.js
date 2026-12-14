import http from 'k6/http';
import {check,sleep} from 'k6';
import exec from 'k6/execution';
import {SharedArray} from 'k6/data';
const base=__ENV.BASE_URL||'http://localhost:4000/api/v1';
if(!/^https?:\/\/(localhost|127\.0\.0\.1)(:|\/)/.test(base)&&__ENV.ALLOW_STAGING!=='true')throw Error('Explicit authorized staging required');
const identities=new SharedArray('synthetic document identities',()=>JSON.parse(open(__ENV.TOKEN_FILE)));
const vus=Number(__ENV.MAX_VUS||2);
if(!Number.isInteger(vus)||vus<1||vus>10000||identities.length<vus)throw Error('Provide a distinct synthetic identity per VU');
let verified=false;
export const options={stages:[{duration:'30s',target:vus},{duration:'60s',target:vus},{duration:'15s',target:0}],summaryTrendStats:['avg','med','p(50)','p(95)','p(99)','max'],thresholds:{http_req_failed:['rate<0.001']}};
export default function(){
 const identity=identities[exec.vu.idInTest-1],headers={Authorization:'Bearer '+identity.accessToken};
 if(!verified){const me=http.get(base+'/auth/me',{headers});if(me.status!==200||!String(me.json('email')).endsWith('@load.abroados.invalid'))throw Error('Synthetic test account required');verified=true}
 check(http.get(base+'/documents/library?limit=20',{headers,tags:{operation:'list'}}),{'library read succeeds':r=>r.status===200});
 if(Math.random()<0.25)check(http.get(base+'/documents/planning-checklist',{headers,tags:{operation:'checklist'}}),{'checklist read succeeds':r=>r.status===200});
 if(identity.documentId)check(http.get(base+'/documents/'+identity.documentId+'/details',{headers,tags:{operation:'metadata'}}),{'details read succeeds':r=>r.status===200});
 if(__ENV.ALLOW_DOWNLOADS==='true'&&identity.documentId&&identity.versionId)check(http.get(base+'/documents/'+identity.documentId+'/versions/'+identity.versionId+'/file',{headers,tags:{operation:'download'},responseType:'none'}),{'released synthetic download succeeds':r=>r.status===200});
 if(identity.documentId&&identity.extractionResultId)check(http.get(base+'/documents/'+identity.documentId+'/extractions/'+identity.extractionResultId,{headers,tags:{operation:'ocr-result'},responseType:'none'}),{'authorized OCR result succeeds':r=>r.status===200});
 if(__ENV.ALLOW_OCR_REQUESTS==='true'&&identity.documentId)check(http.post(base+'/documents/'+identity.documentId+'/extract',null,{headers,tags:{operation:'ocr-request'}}),{'idempotent OCR request accepted':r=>r.status===201});
 sleep(3+Math.random()*5);
}
