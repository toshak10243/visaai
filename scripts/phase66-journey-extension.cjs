const FRONTEND = process.env.ACCEPTANCE_FRONTEND_URL || "http://localhost:3000";
// Invoked only by the explicit Phase 6.6 synthetic browser workflow.
const assert = require("assert/strict");
const { execFileSync } = require("child_process");
const path = require("path");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
module.exports = async ({ page, db, owner, call, mark, academicId }) => {
  const generated = (kind, extra = '') =>
    execFileSync(
      "python",
      [
        "-c",
        "import sys,io;sys.path[:0]=" +
          JSON.stringify([
            path.resolve("ai-service/.packages"),
            path.resolve("ai-service/tests"),
            path.resolve("ai-service/scripts"),
          ]) +
          `;from docx import Document;from intelligence_fixtures import image_fixture
text=${JSON.stringify("SPECIMEN RESUME\nFull Name: Synthetic Journey\nSoftware Developer\nSummary\nBuilds backend services for solar projects.\nSkills\nPython, React, PostgreSQL\nProjects\nSolarFlow: Built a Python customer management backend." + extra)}
if ${JSON.stringify(kind)}=='docx':
 d=Document()
 for line in text.splitlines():d.add_paragraph(line)
 d.add_heading('Research notes',1)
 d.sections[0].footer.add_paragraph('Synthetic footer content')
 out=io.BytesIO();d.save(out);sys.stdout.buffer.write(out.getvalue())
else:
 from PIL import Image
 im=Image.open(io.BytesIO(image_fixture(text)));out=io.BytesIO();im.convert('RGB').save(out,format='JPEG' if ${JSON.stringify(kind)}=='jpeg' else 'PDF')
 if ${JSON.stringify(kind)}=='hybrid':
  import pypdfium2 as pdfium
  from benchmark_phase661_documents import native_pdf
  scanned=pdfium.PdfDocument(out.getvalue());native=pdfium.PdfDocument(native_pdf(text.splitlines(),[],0));native.import_pages(scanned);out=io.BytesIO();native.save(out)
 sys.stdout.buffer.write(out.getvalue())`,
      ],
      { maxBuffer: 10 * 1024 * 1024 },
    );
  async function upload(kind) {
    const fileName = kind === 'docx' ? 'SPECIMEN-phase66.docx' : `SPECIMEN-phase66-${kind}.${kind==='jpeg'?'jpg':'pdf'}`;
    await page.goto(`${FRONTEND}/documents`);
    await page.locator("#vault-upload-type").selectOption("resume");
    await page.getByLabel(/^Automatically extract information/).check();
    await page
      .locator("#vault-file-input")
      .setInputFiles({
        name: fileName,
        mimeType:
          kind === "docx"
            ? "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
            : kind === "jpeg" ? "image/jpeg" : "application/pdf",
        buffer: generated(kind),
      });
    await page
      .getByRole("button", { name: "Upload / retry queued files", exact: true })
      .click();
    let doc;
    for (let i = 0; i < 30; i++) {
      doc = (
        await db.query(
          'SELECT id FROM documents WHERE "userId"=$1 AND "originalFileName"=$2 ORDER BY "createdAt" DESC LIMIT 1',
          [owner, fileName],
        )
      ).rows[0];
      if (doc) break;
      await sleep(1000);
    }
    assert(doc, "Synthetic upload persisted");
    await page.goto(`${FRONTEND}/documents/${doc.id}/review`);
    await page.locator("#ocr-fullName").waitFor({ timeout: 180000 });
    const history = await call("GET", `/documents/${doc.id}/extractions`);
    const row = history[0];
    assert(row);
    const result = await call(
      "GET",
      `/documents/${doc.id}/extractions/${row.id}`,
    );
    assert(result.data.canonical?.schemaVersion === "canonical-document-v1");
    assert(result.data.rawText.includes("Python"));
    if (kind === "docx")
      assert(result.data.rawText.includes("Synthetic footer content"));
    else assert(result.data.pages.some((p) => p.method !== "pdf-text"));
    if (kind === 'hybrid') assert(result.data.pages.some(p => p.method === 'pdf-text'));
    await page
      .getByRole("button", { name: "Confirm information", exact: true })
      .click();
    await sleep(1000);
    const confirmed = await call(
      "GET",
      `/documents/${doc.id}/extractions/${row.id}`,
    );
    assert(confirmed.confirmedData, "Explicit confirmation persisted");
    return { doc: doc.id, result: row.id };
  }
  const native = await upload("docx");
  mark(
    "Phase66 actual DOCX upload/clean scan/native structure/review/explicit confirmation",
  );
  await page.getByLabel("Find text in this extraction").fill("footer");
  await page
    .getByRole("status")
    .filter({ hasText: "1 matching page" })
    .waitFor();
  if (process.env.PHASE662_ACCEPTANCE === 'true') {
    await page.getByText('Word logical content', {exact:false}).first().click();
    assert(await page.locator('mark').filter({hasText:'footer'}).count() > 0);
    await page.getByLabel('Find text in this extraction').fill(' footer ');
    assert(await page.locator('mark').filter({hasText:'footer'}).count() > 0);
  }
  await page
    .getByRole("checkbox", { name: /Allow this confirmed specimen/ })
    .check();
  await page
    .getByRole("button", { name: "Allow local document search", exact: true })
    .click();
  await sleep(500);
  await page
    .getByRole("button", { name: "Prepare related information", exact: true })
    .click();
  let status;
  for (let i = 0; i < 90; i++) {
    status = await call("GET", `/documents/${native.doc}/knowledge`);
    if (status.job?.state === "ready") break;
    await sleep(2000);
  }
  assert.equal(status.job?.state, "ready", "Durable indexing completed");
  const encrypted = (
    await db.query(
      "SELECT payload FROM knowledge_indexes WHERE document_id=$1 AND owner_id=$2",
      [native.doc, owner],
    )
  ).rows[0].payload;
  assert(!encrypted.toString("utf8").includes("Python"));
  const retrieval = await call(
    "POST",
    `/documents/${native.doc}/knowledge/retrieve`,
    {
      query: "Python solar backend project",
      mode: "hybrid",
      purpose: "future-interview",
    },
  );
  assert.equal(retrieval.status, "EVIDENCE");
  if (process.env.PHASE661_ACCEPTANCE === 'true') {
    assert.equal(retrieval.evidenceSufficiency, 'NOT_ESTABLISHED');
    const routed = await call('POST', `/documents/${native.doc}/knowledge/retrieve`, {
      query: 'What is my CGPA?', mode: 'hybrid', purpose: 'future-sop'
    });
    assert.equal(routed.status, 'STRUCTURED_SERVICE_REQUIRED');
    assert.equal(routed.route.service, 'confirmed-extraction');
    mark('Phase661 exact query avoids semantic retrieval; candidate support is explicitly unestablished');
  }
  assert(retrieval.evidence.some((e) => /Python|backend/i.test(e.text)));
  assert(
    retrieval.evidence.every(
      (e) => e.versionId && e.resultId && e.trust === "untrusted-source-data",
    ),
  );
  if (process.env.PHASE662_ACCEPTANCE === 'true') {
    const unsupported = await call('POST', `/documents/${native.doc}/knowledge/retrieve`, {
      query: 'tomorrow weather forecast', mode:'hybrid', purpose:'future-interview'
    });
    assert.equal(unsupported.status, 'INSUFFICIENT_EVIDENCE');
    assert.equal(unsupported.evidence.length, 0);
    assert.equal(unsupported.support.factualVerification, false);
    mark('Phase662 irrelevant semantic query abstains without evidence');
  }
  const multi = await call("POST", "/knowledge/context", {
    documents: [native.doc],
    query: "Python backend",
    mode: "hybrid",
    purpose: "future-sop",
  });
  assert.equal(multi.status, "EVIDENCE");
  assert(multi.evidence.length <= 5);
  const canonical = await call(
    "GET",
    `/documents/${native.doc}/extractions/${native.result}/canonical`,
  );
  assert.equal(canonical.canonical.documentId, native.doc);
  assert.equal(canonical.canonical.resultId, native.result);
  const missing = await call(
    "POST",
    `/documents/${native.doc}/knowledge/retrieve`,
    {
      query: "UnlistedKubernetesUniqueCertificate",
      mode: "keyword",
      purpose: "future-sop",
    },
  );
  assert.equal(missing.status, "INSUFFICIENT_EVIDENCE");
  const exact = await call("GET", `/documents/${academicId}/extractions`);
  const academic = await call(
    "GET",
    `/documents/${academicId}/knowledge/exact/${exact[0].id}/percentage`,
  );
  assert.equal(academic.method, "structured");
  assert.equal(Number(academic.field.normalized), 74);
  mark(
    "Phase66 real offline embeddings/encrypted index/hybrid citations/exact academic retrieval/missing evidence",
  );
  const replay = await call(
    "POST",
    `/documents/${native.doc}/knowledge/index`,
    {},
  );
  assert.equal(replay.state, "ready");
  const revoke = await call(
    "POST",
    `/documents/${native.doc}/knowledge/revoke`,
    {},
  );
  assert.equal(revoke.authorized, false);
  assert.equal(
    (
      await db.query("SELECT id FROM knowledge_indexes WHERE document_id=$1", [
        native.doc,
      ])
    ).rowCount,
    0,
  );
  mark(
    "Phase66 duplicate indexing idempotency and consent revocation erase protected index",
  );
  if(process.env.PHASE661_ACCEPTANCE==='true') {
    const before=await call('GET',`/documents/${native.doc}/details`);
    await page.goto(`${FRONTEND}/documents`);
    const row=page.getByRole('row').filter({hasText:'SPECIMEN-phase66.docx'});
    await row.getByRole('button',{name:/Open details/}).click();
    await page.getByLabel('Choose replacement document').setInputFiles({name:'SPECIMEN-replacement.docx',mimeType:'application/vnd.openxmlformats-officedocument.wordprocessingml.document',buffer:generated('docx','\nAdditional specimen replacement evidence')});
    await page.getByRole('button',{name:'Upload / retry queued files',exact:true}).click();
    let after;
    for(let i=0;i<90;i++){
      after=await call('GET',`/documents/${native.doc}/details`);
      if(after.currentVersionId&&after.currentVersionId!==before.currentVersionId)break;
      await sleep(1000);
    }
    assert(after.currentVersionId!==before.currentVersionId);
    assert(after.versions.length>=2);
    await assert.rejects(()=>call('POST',`/documents/${native.doc}/knowledge/retrieve`,{query:'Python',mode:'keyword',purpose:'future-sop'}));
    await call('DELETE',`/documents/${native.doc}/vault`,{revision:after.fileRevision});
    await assert.rejects(()=>call('GET',`/documents/${native.doc}/knowledge`));
    mark('Phase661 actual browser replacement/clean release/version history/deletion and obsolete knowledge denial');
  }
  await upload("scan");
  mark(
    "Phase66 actual scanned PDF ClamAV/OCR/confirmation without external generation",
  );
  if (process.env.PHASE662_ACCEPTANCE === 'true') {
    await upload('jpeg');
    mark('Phase662 actual JPEG upload/clean scan/OCR/review/explicit confirmation');
    await upload('hybrid');
    mark('Phase662 actual mixed PDF upload/clean scan/OCR/review/explicit confirmation');
  }
  for (const width of process.env.PHASE661_ACCEPTANCE==='true'?[360,390,430,768,1024,1280,1440,1920]:[390, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    assert(await page.locator("#extracted-content-query").isVisible());
    if(process.env.PHASE661_ACCEPTANCE==='true') {
      await page.getByLabel('Find text in this extraction').fill('Python');
      await page.getByRole('button',{name:'Next matching group',exact:true}).click();
      assert(await page.locator('details[open]').count()>0);
      await page.getByRole('button',{name:'Previous matching group',exact:true}).click();
    }
    assert(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth + 1,
      ),
    );
  }
  await page
    .getByRole("heading", { name: "Complete extracted text", exact: true })
    .scrollIntoViewIfNeeded();
  await page.screenshot({
    path: ".local-tools/browser-evidence/stabilization/phase66-review-desktop.png",
  });
  await page.addScriptTag({
    path: ".local-tools/browser-test/node_modules/axe-core/axe.min.js",
  });
  const accessibility = await page.evaluate(async () => {
    const r = await window.axe.run(
      document.querySelector(".document-intelligence") || document,
      { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa"] } },
    );
    return {
      violations: r.violations.map((v) => v.id),
      incomplete: r.incomplete.map((v) => v.id),
    };
  });
  assert.deepEqual(accessibility.violations, []);
  await page.setViewportSize({ width: 1440, height: 1000 });
  mark(
    "Phase66 populated text search and local knowledge controls responsive at phone/tablet/desktop widths",
  );
};
