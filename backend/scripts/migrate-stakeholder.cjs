// Local-only additive installer. Run from repository root with node --env-file=.env.
const {Client}=require('pg'),fs=require('fs'),path=require('path');
(async()=>{
 if(process.env.NODE_ENV==='production'||!['localhost','127.0.0.1'].includes(process.env.DB_HOST||'localhost'))throw Error('Local migration requires a local development database');
 const db=new Client({host:process.env.DB_HOST||'localhost',port:Number(process.env.DB_PORT||5432),user:process.env.DB_USERNAME,password:process.env.DB_PASSWORD,database:process.env.DB_NAME});
 await db.connect();try{await db.query(fs.readFileSync(path.join(__dirname,'migrations/20261217-stakeholder-workflow.sql'),'utf8'));console.log('Additive stakeholder workflow migration applied; existing records preserved.')}finally{await db.end()}
})().catch(()=>{console.error('Stakeholder migration failed; connection details redacted.');process.exitCode=1});
