// Verify the actual TypeScript form adapter and navigation without browser/network.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import Module from 'node:module';
import ts from 'typescript';
import {z} from 'zod';
function load(relative){const filename=path.resolve(relative);const compiled=ts.transpileModule(fs.readFileSync(filename,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;const instance=new Module(filename);instance.paths=Module._nodeModulePaths(path.dirname(filename));instance._compile(compiled,filename);return instance.exports;}
async function main(){let checks=0;const ok=(condition)=>{assert.ok(condition,'check '+(++checks));};
 const {selectedProcessingJob}=load('src/lib/processing-selection.ts');
 const jobs=Array.from({length:5},(_,i)=>({id:'job-'+i,versionId:'version',status:'succeeded',stage:'AWAITING_REVIEW'}));
 ok(selectedProcessingJob(jobs,{jobId:'job-3',versionId:'version',currentVersion:true}).id==='job-3');
 ok(selectedProcessingJob(jobs,{jobId:'job-4',versionId:'version',currentVersion:false}).id==='job-4');
 ok(selectedProcessingJob([{id:'running',versionId:'version',status:'processing'},...jobs],{jobId:'job-3',versionId:'version',currentVersion:true}).id==='running');
 ok(selectedProcessingJob([{id:'running',versionId:'version',status:'processing'},...jobs],{jobId:'job-3',versionId:'version',currentVersion:false}).id==='job-3');
 ok(selectedProcessingJob(jobs,{jobId:'missing',versionId:'version',currentVersion:false})===undefined);
 ok(selectedProcessingJob([],null)===undefined);
 const {zodResolver}=load('src/lib/zod-resolver.ts');const options={fields:{},shouldUseNativeValidation:false};
 const schema=z.object({email:z.string().trim().email(),password:z.string().min(8).regex(/[A-Z]/),confirm:z.string()}).refine(v=>v.password===v.confirm,{path:['confirm'],message:'Passwords must match'});
 const resolve=zodResolver(schema);let r=await resolve({email:'  demo@example.test  ',password:'Secure123!',confirm:'Secure123!'},undefined,options);ok(r.values.email==='demo@example.test');ok(Object.keys(r.errors).length===0);
 r=await resolve({email:'invalid',password:'x',confirm:'different'},undefined,options);ok(Object.keys(r.values).length===0);ok(!!r.errors.email?.message);ok(r.errors.password?.type==='too_small');ok(r.errors.confirm?.message==='Passwords must match');
 const nested=zodResolver(z.object({student:z.object({name:z.string().min(2)}),scores:z.array(z.object({mark:z.number().min(0)}))}));r=await nested({student:{name:''},scores:[{mark:-1}]},undefined,options);ok(!!r.errors.student?.name?.message);ok(!!r.errors.scores?.[0]?.mark?.message);
 const {workspaceGroups,currentWorkspaceLink,destinationLabel}=load('src/lib/workspace-navigation.ts');
 for(const role of ['student','consultant','admin']){const links=workspaceGroups(role).flatMap(g=>g.items);ok(new Set(links.map(l=>l.href)).size===links.length);for(const link of links){ok(fs.existsSync(path.join('src/app/(dashboard)',link.href,'page.tsx')));}if(role==='student'){ok(links.some(l=>l.href==='/financial'));ok(links.some(l=>l.href==='/applications'));ok(!links.some(l=>l.href==='/documents/policies'));}if(role==='consultant'){ok(!links.some(l=>l.href==='/documents/policies'));ok(links.some(l=>l.href==='/reviews'));}}
 ok(currentWorkspaceLink('/documents/policies','admin').href==='/documents/policies');ok(currentWorkspaceLink('/documents/unknown-child','student').href==='/documents');ok(currentWorkspaceLink('/documents-other','student')===undefined);ok(destinationLabel('AU')==='Australia');ok(destinationLabel('Germany')==='Germany');
 console.log(checks+' form and workspace-navigation checks passed');
}
main().catch(e=>{console.error(e.message);process.exitCode=1;});
