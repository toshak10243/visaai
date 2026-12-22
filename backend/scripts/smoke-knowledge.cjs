// Isolated PostgreSQL security/lifecycle fixtures, not a live scanner test.
const assert = require("assert/strict"),
  fs = require("fs"),
  path = require("path");
const { randomUUID, randomBytes } = require("crypto");
const { DataSource } = require("typeorm");
const { ConfigService } = require("@nestjs/config");
const { User } = require("../dist/modules/users/entities/user.entity");
const {
  StudentConsultantAssignment,
} = require("../dist/modules/consultants/consultant.entity");
const {
  KnowledgeService,
} = require("../dist/modules/documents/knowledge.service");
const {
  PrivateFileSecurity,
} = require("../dist/modules/documents/private-file-security");
const {
  KNOWLEDGE_MODEL,
  knowledgeChunks,
} = require("../dist/modules/documents/knowledge.engine");
const schema = "knowledge_test_" + randomBytes(6).toString("hex");
const opts = {
  type: "postgres",
  host: process.env.DB_HOST || "localhost",
  port: Number(process.env.DB_PORT || 5432),
  username: process.env.DB_USERNAME,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
};
let checks = 0;
const ok = (v) => {
    assert(v);
    checks++;
  },
  denied = async (fn) => {
    await assert.rejects(fn);
    checks++;
  };
(async () => {
  if (
    process.env.NODE_ENV === "production" ||
    !["localhost", "127.0.0.1"].includes(opts.host)
  )
    throw Error("Local synthetic only");
  process.env.LOCAL_OCR_ACCEPTANCE = "true";
  process.env.KNOWLEDGE_SYNTHETIC_ENABLED = "true";
  const root = new DataSource(opts);
  await root.initialize();
  let db;
  try {
    await root.query("CREATE SCHEMA " + schema);
    db = new DataSource({
      ...opts,
      schema,
      entities: [User, StudentConsultantAssignment],
      extra: { options: "-c search_path=" + schema + ",public" },
    });
    await db.initialize();
    for (const t of [
      "users",
      "documents",
      "document_file_versions",
      "document_extraction_results",
      "document_extraction_reviews",
      "audit_logs",
      "student_consultant_assignments",
    ])
      await db.query(`CREATE TABLE ${t} (LIKE public.${t} INCLUDING ALL)`);
    await db.query(
      fs.readFileSync(
        path.join(__dirname, "migrations/20261222-knowledge.sql"),
        "utf8",
      ),
    );
    const owner = { id: randomUUID(), role: "student" },
      other = { id: randomUUID(), role: "student" },
      consultant = { id: randomUUID(), role: "consultant" };
    for (const u of [owner, other, consultant])
      await db.query(
        'INSERT INTO users(id,"firstName","lastName",email,role,"isEmailVerified")VALUES($1,\'Synthetic\',\'Knowledge\',$2,$3,true)',
        [u.id, u.id + "@example.test", u.role],
      );
    const doc = randomUUID(),
      version = randomUUID(),
      result = randomUUID(),
      index = randomUUID(),
      generation = randomUUID();
    await db.query(
      'INSERT INTO documents(id,"userId","documentType",title,"currentVersionId","verificationReport")VALUES($1,$2,\'resume\',\'Synthetic specimen\',$3,$4)',
      [
        doc,
        owner.id,
        version,
        JSON.stringify({ intelligenceResultId: result }),
      ],
    );
    await db.query(
      "INSERT INTO document_file_versions(id,document_id,owner_id,version_number,upload_id,storage_key,original_name,mime,bytes,key_id,state,scan_result)VALUES($1,$2,$3,1,$4,$5,'specimen.pdf','application/pdf',100,'fixture','READY','clean')",
      [version, doc, owner.id, randomUUID(), randomUUID()],
    );
    const security = new PrivateFileSecurity(new ConfigService(process.env));
    const source = {
      fields: [],
      resume: {
        projects: ["Solar CRM backend built in Python"],
        skills: ["Python"],
      },
      detectedType: "resume",
    };
    await db.query(
      "INSERT INTO document_extraction_results(id,document_id,version_id,owner_id,job_id,schema_version,payload,review_revision,review_status)VALUES($1,$2,$3,$4,$5,'ocr-v2',$6,1,'STUDENT_CONFIRMED')",
      [
        result,
        doc,
        version,
        owner.id,
        randomUUID(),
        security.encrypt(
          Buffer.from(JSON.stringify(source)),
          "ocr:" + result,
          owner.id,
        ),
      ],
    );
    const service = new KnowledgeService(db, {}, security);
    await service.authorize(owner, doc);
    const consent = (
      await db.query(
        "SELECT generation FROM knowledge_consents WHERE document_id=$1",
        [doc],
      )
    )[0];
    const chunks = knowledgeChunks(source);
    const em = await fetch("http://127.0.0.1:8003/embed", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Service-Key": process.env.OCR_SERVICE_KEY,
      },
      body: JSON.stringify({ texts: chunks.map((c) => c.text), query: false }),
    });
    ok(em.ok);
    const embeddings = await em.json();
    chunks.forEach((c, i) => (c.vector = embeddings.vectors[i]));
    const payload = security.encrypt(
      Buffer.from(JSON.stringify(chunks)),
      "knowledge:" + index,
      owner.id,
    );
    await db.query(
      "INSERT INTO knowledge_indexes(id,owner_id,document_id,version_id,result_id,review_revision,generation,model,payload)VALUES($1,$2,$3,$4,$5,1,$6,$7,$8)",
      [
        index,
        owner.id,
        doc,
        version,
        result,
        consent.generation,
        KNOWLEDGE_MODEL,
        payload,
      ],
    );
    ok(!payload.toString().includes("Python"));
    ok(!payload.toString().includes("vector"));
    const q = {
      query: "Python solar backend",
      mode: "hybrid",
      purpose: "future-interview",
    };
    ok((await service.retrieve(owner, doc, q)).status === "EVIDENCE");
    let boundedConcurrency;
    if(process.env.PHASE661_ACCEPTANCE==='true') {
      const started=performance.now();
      const reads=await Promise.all(Array.from({length:8},()=>service.retrieve(owner,doc,{...q,mode:'keyword'})));
      ok(reads.every(r=>r.status==='EVIDENCE'&&r.evidence.every(e=>e.documentId===doc)));
      boundedConcurrency={requests:8,mode:'keyword',durationMs:performance.now()-started,notCapacityEvidence:true};
      const original=service.embed;
      service.embed=async()=>{throw Error('Should not embed exact query');};
      ok((await service.retrieve(owner,doc,{...q,query:'What is my CGPA?'})).status==='STRUCTURED_SERVICE_REQUIRED');
      service.embed=original;
    }
    ok((await service.context(owner,[doc],q)).status==='EVIDENCE');
    const realRetrieve=service.retrieve.bind(service);
    service.retrieve=async(...args)=>{const response=await realRetrieve(...args);await db.query('UPDATE knowledge_consents SET generation=$2 WHERE document_id=$1',[doc,randomUUID()]);return response;};
    await denied(()=>service.context(owner,[doc],q));
    service.retrieve=realRetrieve;
    await db.query('UPDATE knowledge_consents SET generation=$2 WHERE document_id=$1',[doc,consent.generation]);
    for(const [domain,table] of [['university','discovery_programmes'],['immigration','visa_rule_bundles']]){
      const [published]=await root.query(`SELECT id FROM ${table} WHERE state='published' LIMIT 1`);
      if(published){const response=await service.publicSource(domain,published.id);ok(['EVIDENCE','SOURCE_REVIEW_REQUIRED'].includes(response.status)&&response.domain===domain);}
    }
    await denied(() => service.retrieve(other, doc, q));
    await denied(() => service.retrieve(consultant, doc, q));
    for (const [sql, undo] of [
      [
        'UPDATE documents SET "deletedAt"=now() WHERE id=$1',
        'UPDATE documents SET "deletedAt"=NULL WHERE id=$1',
      ],
      [
        'UPDATE documents SET "currentVersionId"=NULL WHERE id=$1',
        'UPDATE documents SET "currentVersionId"=$2 WHERE id=$1',
      ],
      [
        "UPDATE document_extraction_results SET review_status='DRAFT' WHERE document_id=$1",
        "UPDATE document_extraction_results SET review_status='STUDENT_CONFIRMED' WHERE document_id=$1",
      ],
      [
        "UPDATE document_file_versions SET state='QUARANTINED' WHERE document_id=$1",
        "UPDATE document_file_versions SET state='READY' WHERE document_id=$1",
      ],
      [
        "UPDATE document_file_versions SET scan_result='development_unscanned' WHERE document_id=$1",
        "UPDATE document_file_versions SET scan_result='clean' WHERE document_id=$1",
      ],
    ]) {
      await db.query(sql, [doc]);
      await denied(() => service.retrieve(owner, doc, q));
      await db.query(undo, undo.includes("$2") ? [doc, version] : [doc]);
    }
    await db.query(
      "UPDATE document_extraction_results SET review_revision=2 WHERE id=$1",
      [result],
    );
    ok(
      (await service.retrieve(owner, doc, q)).status ===
        "INSUFFICIENT_EVIDENCE",
    );
    await db.query(
      "UPDATE document_extraction_results SET review_revision=1,review_status='HUMAN_REVIEWED' WHERE id=$1",
      [result],
    );
    await db.query(
      'INSERT INTO student_consultant_assignments("studentId","consultantId",revision,"assignedBy","updatedAt")VALUES($1,$2,1,$2,now())',
      [owner.id, consultant.id],
    );
    ok((await service.retrieve(consultant, doc, q)).status === "EVIDENCE");
    await db.query(
      'UPDATE student_consultant_assignments SET "consultantId"=NULL WHERE "studentId"=$1',
      [owner.id],
    );
    await denied(() => service.retrieve(consultant, doc, q));
    await denied(() => service.authorize(other, doc));
    const reviewId=randomUUID();
    await db.query('INSERT INTO document_extraction_reviews(id,result_id,actor_id,revision,action,payload)VALUES($1,$2,$3,1,\'STUDENT_CONFIRMED\',$4)',[reviewId,result,owner.id,security.encrypt(Buffer.from(JSON.stringify({documentClassification:'financial'})),'ocr-review:'+reviewId,owner.id)]);
    await denied(()=>service.enqueue(owner,doc));
    await db.query('DELETE FROM document_extraction_reviews WHERE id=$1',[reviewId]);
    const a = await service.enqueue(owner, doc),
      b = await service.enqueue(owner, doc);
    ok(a.id === b.id);
    await service.revoke(owner, doc);
    await denied(() => service.retrieve(owner, doc, q));
    ok(
      (
        await db.query(
          "SELECT id FROM knowledge_indexes WHERE document_id=$1",
          [doc],
        )
      ).length === 0,
    );
    ok(
      (
        await db.query("SELECT state FROM knowledge_jobs WHERE id=$1", [a.id])
      )[0].state === "cancelled",
    );
    await service.authorize(owner, doc);
    ok(
      (await service.retrieve(owner, doc, q)).status ===
        "INSUFFICIENT_EVIDENCE",
    );
    // Generated extraction objects, real PostgreSQL and actual offline embeddings;
    // these failure fixtures are not a claim of OCR or scanner accuracy.
    service.intelligence = {
      result: async () => ({
        confirmedData: source,
        revision: 1,
        currentVersion: true,
        review: {},
      }),
    };
    const failure = await service.enqueue(owner, doc),
      realEmbed = service.embed.bind(service);
    service.embed = async () => {
      throw Error("Synthetic model unavailable");
    };
    for (let i = 0; i < 3; i++) {
      await db.query(
        "UPDATE knowledge_jobs SET available_at=now()-interval '1 minute' WHERE id=$1",
        [failure.id],
      );
      await service.tick();
    }
    ok(
      (
        await db.query("SELECT state FROM knowledge_jobs WHERE id=$1", [
          failure.id,
        ])
      )[0].state === "failed",
    );
    await service.enqueue(owner, doc);
    service.embed = realEmbed;
    await db.query(
      "UPDATE knowledge_jobs SET state='processing',claim=$2,lease_until=now()-interval '1 minute',available_at=now()-interval '1 minute' WHERE id=$1",
      [failure.id, randomUUID()],
    );
    await service.tick();
    ok(
      (
        await db.query("SELECT state FROM knowledge_jobs WHERE id=$1", [
          failure.id,
        ])
      )[0].state === "ready",
    );
    await service.authorize(owner, doc);
    await service.enqueue(owner, doc);
    service.embed = async (...args) => {
      const vectors = await realEmbed(...args);
      await service.revoke(owner, doc);
      return vectors;
    };
    await service.tick();
    ok(
      (
        await db.query(
          "SELECT id FROM knowledge_indexes WHERE document_id=$1",
          [doc],
        )
      ).length === 0,
    );
    ok(
      (
        await db.query(
          "SELECT state FROM knowledge_jobs WHERE document_id=$1 ORDER BY created_at DESC LIMIT 1",
          [doc],
        )
      )[0].state === "cancelled",
    );
    if(process.env.PHASE661_ACCEPTANCE==='true') {
      await service.authorize(owner,doc);
      service.embed=async(...args)=>{
        const vectors=await realEmbed(...args);
        await service.revoke(owner,doc);
        return vectors;
      };
      await denied(()=>service.retrieve(owner,doc,q));
      service.embed=realEmbed;
      await service.authorize(owner,doc);
      await service.enqueue(owner,doc);
      service.embed=async(...args)=>{
        const vectors=await realEmbed(...args);
        await db.query('UPDATE documents SET "deletedAt"=now() WHERE id=$1',[doc]);
        return vectors;
      };
      await service.tick();
      ok((await db.query('SELECT id FROM knowledge_indexes WHERE document_id=$1',[doc])).length===0);
      await denied(()=>service.retrieve(owner,doc,q));
      await db.query('UPDATE documents SET "deletedAt"=NULL WHERE id=$1',[doc]);
    }
    await db.query('UPDATE users SET "isActive"=false WHERE id=$1', [owner.id]);
    await denied(() => service.retrieve(owner, doc, q));
    const unauth = await fetch("http://127.0.0.1:8003/embed", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "{}",
    });
    ok(unauth.status === 401);
    const logs = await db.query(
      "SELECT details FROM audit_logs WHERE \"resourceType\"='knowledge'",
    );
    ok(logs.every((r) => !JSON.stringify(r.details).includes("Python")));
    const report = {
      checks,
      passed: true,
      syntheticOnly: true,
      storage: "encrypted-byte-payloads",
      encryptedIndexBytes:payload.length,
      chunks:chunks.length,
      boundedConcurrency,
      scannerEvidence:
        "isolated metadata fixtures only; separate live browser scan",
      generation: false,
    };
    fs.writeFileSync(
      path.join(__dirname, process.env.PHASE663_ACCEPTANCE==='true'?"../../docs/testing/results/phase663-security.json":process.env.PHASE662_ACCEPTANCE==='true'?"../../docs/testing/results/phase662-security.json":process.env.PHASE661_ACCEPTANCE==='true'?"../../docs/testing/results/phase661-security.json":"../../docs/testing/results/phase66-security.json"),
      JSON.stringify(report, null, 2) + "\n",
    );
    console.log(JSON.stringify(report));
  } finally {
    if (db) await db.destroy();
    await root.query("DROP SCHEMA " + schema + " CASCADE");
    await root.destroy();
  }
})().catch((e) => {
  console.error(
    "Synthetic knowledge verification failed:",
    e.message.slice(0, 180),
  );
  process.exitCode = 1;
});
