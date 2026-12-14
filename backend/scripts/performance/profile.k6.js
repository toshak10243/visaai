import http from 'k6/http';
import { check, sleep } from 'k6';
import exec from 'k6/execution';
import { SharedArray } from 'k6/data';
const base=__ENV.BASE_URL || 'http://localhost:4000/api/v1';
if(!/^https?:\/\/(localhost|127\.0\.0\.1)(:|\/)/.test(base) && __ENV.ALLOW_STAGING!=='true')throw Error('Explicit staging authorization required');
const tokens=new SharedArray('synthetic identities',()=>JSON.parse(open(__ENV.TOKEN_FILE)));
const vus=Number(__ENV.MAX_VUS || 10);
if(!Number.isInteger(vus)||vus<1||vus>10000||tokens.length<vus)throw Error('Supply a separate synthetic token per VU, maximum 10000');
export const options={stages:[{duration:'30s',target:vus},{duration:'60s',target:vus},{duration:'15s',target:0}],summaryTrendStats:['avg','med','p(50)','p(95)','p(99)','max'],thresholds:{'http_req_duration{operation:read}':['p(95)<300'],'http_req_duration{operation:write}':['p(95)<500'],http_req_failed:['rate<0.001']}};
export default function(){
 const headers={Authorization:'Bearer '+tokens[exec.vu.idInTest-1],'Content-Type':'application/json',Origin:__ENV.FRONTEND_URL || 'http://localhost:3000'};
 const r=http.get(base+'/profiles/portfolio',{headers,tags:{operation:'read'}});
 if(check(r,{'profile read succeeds':r=>r.status===200})){
  const profile=r.json();
  if(!profile.account.email.endsWith('@load.abroados.invalid'))throw Error('Synthetic load account required');
  if(__ENV.MIXED_WRITES==='true')check(http.put(base+'/profiles/portfolio/destinations',JSON.stringify({revision:profile.revision,step:profile.step,records:profile.records.destinations}),{headers,tags:{operation:'write'}}),{'draft save succeeds':r=>r.status===200});
 }
 sleep(3+Math.random()*5);
}
