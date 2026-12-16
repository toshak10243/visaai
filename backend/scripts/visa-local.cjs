// Explicit local operator migration and reviewed public-source installation; never changes student data.
const {Client}=require('pg'),fs=require('fs'),path=require('path');
const {validateBundle}=require('../dist/modules/visa/visa.model');
async function main(){
 if(process.env.NODE_ENV==='production'||!['localhost','127.0.0.1'].includes(process.env.DB_HOST||'localhost'))throw Error('Local database required');
 const c=new Client({host:process.env.DB_HOST||'localhost',port:Number(process.env.DB_PORT||5432),user:process.env.DB_USERNAME,password:process.env.DB_PASSWORD,database:process.env.DB_NAME});await c.connect();
 try{await c.query(fs.readFileSync(path.join(__dirname,'migrations/20261216-visa-preparation.sql'),'utf8'));
 let installed=0;await c.query('BEGIN');
 try{await c.query("SELECT pg_advisory_xact_lock(hashtextextended('visa-bootstrap',0))");
 for(const definition of JSON.parse(fs.readFileSync(path.join(__dirname,'../../docs/visa/official-rule-bundles.json'),'utf8'))){validateBundle(definition);if((await c.query('SELECT id FROM visa_rule_bundles WHERE country=$1 LIMIT 1',[definition.country])).rowCount)continue;
 const r=(await c.query("INSERT INTO visa_rule_bundles(country,revision,state,definition,published_at)VALUES($1,1,'published',$2,now())RETURNING id",[definition.country,JSON.stringify(definition)])).rows[0];
 await c.query('INSERT INTO visa_rule_source_reviews(rule_id,note)VALUES($1,$2)',[r.id,'Repository operator: explicit 2026-12-16 official-source review; selected coverage only. No administrator identity fabricated.']);await c.query('INSERT INTO audit_logs(action,"resourceType","resourceId",details)VALUES($1,$2,$3,$4)',['visa.rule.repository_install','visa_preparation',r.id,JSON.stringify({country:definition.country,revision:1})]);installed++;
 }await c.query('COMMIT');}catch(e){await c.query('ROLLBACK');throw e;}
 console.log(JSON.stringify({schemaReady:true,reviewedBundlesInstalled:installed,studentDataChanged:false}));
 }finally{await c.end();}
}main().catch(e=>{console.error('Visa local installation failed: '+String(e.message).slice(0,180));process.exitCode=1;});
