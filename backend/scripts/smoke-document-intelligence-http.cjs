// Live ClamAV HTTP acceptance with disposable synthetic identities and a safe PDF.
const assert = require('node:assert/strict'),
  { randomUUID } = require('node:crypto'),
  { Client } = require('pg'),
  { ConfigService } = require('@nestjs/config'),
  sharp = require('sharp');
const { hashPassword } = require('../dist/auth/passwords'),
  { DocumentStorage } = require('../dist/modules/documents/document-storage');
(async () => {
  if (
    process.env.NODE_ENV !== 'development' ||
    !['localhost', '127.0.0.1'].includes(process.env.DB_HOST || 'localhost') ||
    (process.env.DOCUMENT_STORAGE_PROVIDER || 'local') !== 'local'
  )
    throw Error('Loopback development/local storage only');
  const db = new Client({
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT || 5432),
    user: process.env.DB_USERNAME,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
  });
  await db.connect();
  const ids = [randomUUID(), randomUUID(), randomUUID()];
  let checks = 0;
  const call = async (p, method = 'GET', body, token, expected = 200) => {
    const r = await fetch('http://localhost:4000/api/v1' + p, {
      method,
      headers: {
        Origin: process.env.FRONTEND_URL || 'http://localhost:3000',
        ...(token ? { Authorization: 'Bearer ' + token } : {}),
        ...(body instanceof FormData
          ? {}
          : { 'Content-Type': 'application/json' }),
      },
      ...(body === undefined
        ? {}
        : { body: body instanceof FormData ? body : JSON.stringify(body) }),
    });
    assert.equal(r.status, expected, p + ' returned ' + r.status);
    checks++;
    return r;
  };
  const storage = new DocumentStorage(new ConfigService(process.env));
  await storage.onModuleInit();
  try {
    const policies = await (await call('/auth/policies')).json(),
      pass = 'Synthetic document vault acceptance phrase 4927',
      hash = await hashPassword(pass),
      tokens = [];
    for (const id of ids) {
      const email = 'vault-http-' + id + '@example.test';
      await db.query(
        'INSERT INTO users(id,"firstName","lastName",email,phone,"passwordHash",role,provider,"isEmailVerified","isPhoneVerified","isActive")VALUES($1,$2,$3,$4,$5,$6,$7,$8,true,false,true)',
        [
          id,
          'Synthetic',
          'Vault',
          email,
          '+14165550123',
          hash,
          id === ids[2] ? 'consultant' : 'student',
          'local',
        ],
      );
      await db.query(
        'INSERT INTO auth_account_controls(user_id,consents)VALUES($1,$2)',
        [
          id,
          JSON.stringify({
            termsVersion: policies.termsVersion,
            privacyVersion: policies.privacyVersion,
            acceptedAt: new Date().toISOString(),
          }),
        ],
      );
      tokens.push(
        (
          await (
            await call(
              '/auth/login',
              'POST',
              { email, password: pass },
              undefined,
              200,
            )
          ).json()
        ).accessToken,
      );
    }
    await db.query(
      'UPDATE users SET "notificationPreferences"=$2 WHERE id=ANY($1::uuid[])',
      [ids, JSON.stringify({ email: false, inApp: false })],
    );
    function pdf(label) {
      const objects = [
        '<< /Type /Catalog /Pages 2 0 R >>',
        '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
        '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 842] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>',
        '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
      ];
      const stream =
        'BT /F1 12 Tf 40 780 Td ' +
        label
          .split('\n')
          .map(
            (line, index) => (index ? '0 -22 Td ' : '') + '(' + line + ') Tj',
          )
          .join('\n') +
        ' ET';
      objects.push(
        '<< /Length ' +
          Buffer.byteLength(stream) +
          ' >>\nstream\n' +
          stream +
          '\nendstream',
      );
      let text = '%PDF-1.4\n',
        offsets = [0];
      for (let i = 0; i < objects.length; i++) {
        offsets.push(Buffer.byteLength(text));
        text += i + 1 + ' 0 obj\n' + objects[i] + '\nendobj\n';
      }
      const xref = Buffer.byteLength(text);
      text +=
        'xref\n0 6\n0000000000 65535 f \n' +
        offsets
          .slice(1)
          .map((x) => String(x).padStart(10, '0') + ' 00000 n \n')
          .join('') +
        'trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n' +
        xref +
        '\n%%EOF\n';
      return Buffer.from(text);
    }

    const text =
      'SPECIMEN MARKSHEET\nStudent Name: Asha Sharma\nInstitution: Example School\nObtained Marks: 391\nMaximum Marks: 500\nPercentage: 78.20%\nPassing Year: 2021';
    const bytes = pdf(text),
      f = new FormData();
    f.append(
      'file',
      new Blob([bytes], { type: 'application/pdf' }),
      'SPECIMEN-marksheet.pdf',
    );
    f.append('documentType', 'marksheet_12');
    const doc = await (
      await call('/documents/upload', 'POST', f, tokens[0], 201)
    ).json();
    await call(
      '/documents/' + doc.id + '/extract',
      'POST',
      undefined,
      tokens[0],
      409,
    );
    let ready = false;
    for (let i = 0; i < 180; i++) {
      await new Promise((r) => setTimeout(r, 500));
      const row = await db.query(
        'SELECT state FROM document_file_versions WHERE id=$1',
        [doc.versions[0].id],
      );
      if (row.rows[0].state === 'READY') {
        ready = true;
        break;
      }
    }
    assert.ok(ready, 'Security worker did not release synthetic PDF');
    checks++;
    const aiStatus = await (
      await call(
        '/documents/' + doc.id + '/ai-status',
        'GET',
        undefined,
        tokens[0],
      )
    ).json();
    assert.equal(aiStatus.available, false);
    checks++;
    await call(
      '/documents/' + doc.id + '/ai-consent',
      'POST',
      { acknowledgeExternalProcessing: false },
      tokens[0],
      400,
    );
    await call(
      '/documents/' + doc.id + '/ai-consent',
      'POST',
      { acknowledgeExternalProcessing: true },
      tokens[0],
      503,
    );
    await call(
      '/documents/' + doc.id + '/ai-status',
      'GET',
      undefined,
      tokens[1],
      404,
    );
    const job = await (
      await call(
        '/documents/' + doc.id + '/extract',
        'POST',
        undefined,
        tokens[0],
        201,
      )
    ).json();
    const duplicate = await (
      await call(
        '/documents/' + doc.id + '/extract',
        'POST',
        undefined,
        tokens[0],
        201,
      )
    ).json();
    assert.equal(duplicate.id, job.id);
    checks++;
    await call(
      '/documents/' + doc.id + '/extract',
      'POST',
      undefined,
      tokens[1],
      404,
    );
    let done = false;
    for (let i = 0; i < 480; i++) {
      await new Promise((r) => setTimeout(r, 500));
      const q = await db.query(
        'SELECT status,stage,"errorCode" FROM document_extraction_jobs WHERE id=$1',
        [job.id],
      );
      if (q.rows[0].status === 'succeeded') {
        done = true;
        break;
      }
      if (['failed', 'cancelled'].includes(q.rows[0].status))
        throw Error('OCR job ' + q.rows[0].status + ' ' + q.rows[0].errorCode);
    }
    assert.ok(done, 'OCR job did not complete');
    checks++;
    const history = await (
      await call(
        '/documents/' + doc.id + '/extractions',
        'GET',
        undefined,
        tokens[0],
      )
    ).json();
    assert.equal(history.length, 1);
    checks++;
    const id = history[0].id,
      path = '/documents/' + doc.id + '/extractions/' + id;
    let result = await (await call(path, 'GET', undefined, tokens[0])).json();
    const rendered = await call(path + '/page/1', 'GET', undefined, tokens[0]);
    assert.equal(rendered.headers.get('content-type'), 'image/png');
    assert.match(rendered.headers.get('cache-control'), /(?:^|,\s*)no-store(?:,|$)/);
    const png = Buffer.from(await rendered.arrayBuffer());
    assert.deepEqual(
      [...png.subarray(0, 8)],
      [137, 80, 78, 71, 13, 10, 26, 10],
    );
    checks += 3;
    await call(path + '/page/1', 'GET', undefined, undefined, 401);
    await call(path + '/page/1', 'GET', undefined, tokens[1], 404);
    await call(path + '/page/51', 'GET', undefined, tokens[0], 400);
    await call(
      '/documents/' + doc.id + '/versions/' + result.versionId + '/page/1',
      'GET',
      undefined,
      tokens[1],
      404,
    );
    assert.equal(
      result.data.fields.find((f) => f.key === 'obtainedMarks').normalized,
      '391',
    );
    checks++;
    assert.equal(
      result.data.fields.find((f) => f.key === 'calculatedPercentage')
        .normalized,
      '78.20',
    );
    checks++;
    assert.equal(result.data.pages[0].method, 'pdf-text');
    checks++;
    assert.equal(
      result.data.profileComparisons.find((f) => f.field === 'fullName')
        .outcome,
      'MISMATCH',
    );
    checks++;
    await call(
      '/documents/' + doc.id + '/confirm',
      'POST',
      { fields: { name: 'Synthetic correction' } },
      tokens[0],
      409,
    );
    assert.equal(result.data.aiFallback.externalRequests, 0);
    checks++;
    const encrypted = (
      await db.query(
        'SELECT payload FROM document_extraction_results WHERE id=$1',
        [id],
      )
    ).rows[0].payload;
    assert.ok(
      !encrypted.includes(Buffer.from('Asha Sharma')) &&
        encrypted.subarray(0, 8).toString() === 'ABRDOC01',
    );
    checks++;
    await call(path, 'GET', undefined, tokens[1], 404);
    await call(
      path + '/review',
      'POST',
      { revision: 0, action: 'DRAFT', corrections: { obtainedMarks: '390' } },
      tokens[0],
      201,
    );
    await call(
      path + '/review',
      'POST',
      { revision: 0, action: 'DRAFT', corrections: {} },
      tokens[0],
      409,
    );
    result = await (await call(path, 'GET', undefined, tokens[0])).json();
    assert.equal(
      result.data.fields.find((f) => f.key === 'obtainedMarks').original,
      '391',
    );
    checks++;
    assert.equal(result.review.corrections.obtainedMarks, '390');
    checks++;
    await call(
      path + '/review',
      'POST',
      {
        revision: result.revision,
        action: 'STUDENT_CONFIRMED',
        corrections: { obtainedMarks: '390' },
      },
      tokens[0],
      201,
    );
    await call(
      path + '/reconcile',
      'POST',
      {
        profileRevision: 0,
        reviewRevision: 2,
        section: 'personal',
        recordId: randomUUID(),
        fieldKey: 'fullName',
      },
      tokens[0],
      400,
    );
    const persisted = await db.query(
      'SELECT count(*)::int AS count FROM document_extraction_reviews WHERE result_id=$1',
      [id],
    );
    assert.equal(persisted.rows[0].count, 2);
    checks++;
    const reviewHistoryResponse = await call(
      path + '/reviews',
      'GET',
      undefined,
      tokens[0],
    );
    const reviewHistory = await reviewHistoryResponse.json();
    assert.equal(reviewHistory.length, 2);
    checks++;
    await call(path + '/reviews', 'GET', undefined, tokens[1], 404);
    await call(
      path + '/review',
      'POST',
      {
        revision: 2,
        action: 'HUMAN_REVIEWED',
        corrections: {},
        note: 'Unauthorized student escalation',
      },
      tokens[0],
      400,
    );

    // Actual image OCR, DOCX, hybrid PDF and financial masking through all running services.
    const fixtureRoot = require('path').resolve('../ai-service');
    const fixtureCases = JSON.parse(
      require('child_process').execFileSync(
        'python',
        ['scripts/export_intelligence_fixtures.py'],
        {
          cwd: fixtureRoot,
          env: {
            ...process.env,
            PYTHONPATH: [
              require('path').join(fixtureRoot, '.packages'),
              fixtureRoot,
              require('path').join(fixtureRoot, 'tests'),
            ].join(';'),
          },
          encoding: 'utf8',
          maxBuffer: 20 * 1024 * 1024,
        },
      ),
    );
    const scenarioResults = [];
    for (const fixture of fixtureCases) {
      const form = new FormData();
      form.append(
        'file',
        new Blob([Buffer.from(fixture.base64, 'base64')], {
          type: fixture.mime,
        }),
        fixture.name,
      );
      form.append('documentType', fixture.type);
      if(fixture.expect.genericUnderstanding)form.append('autoExtract','true');
      const document = await (
        await call('/documents/upload', 'POST', form, tokens[0], 201)
      ).json();
      let secured = false;
      for (let i = 0; i < 180; i++) {
        await new Promise((r) => setTimeout(r, 500));
        const q = await db.query(
          'SELECT state FROM document_file_versions WHERE id=$1',
          [document.versions[0].id],
        );
        if (q.rows[0].state === 'READY') {
          secured = true;
          break;
        }
        if (['REJECTED', 'SCAN_FAILED'].includes(q.rows[0].state))
          throw Error('Fixture security failed: ' + fixture.name);
      }
      assert.ok(secured);
      checks++;
      let automaticJob;
      if(fixture.expect.genericUnderstanding) {
        for(let i=0;i<60;i++) {
          const found=await db.query('SELECT id FROM document_extraction_jobs WHERE "versionId"=$1',[document.versions[0].id]);
          if(found.rows[0]) {automaticJob=found.rows[0];break;}
          await new Promise(resolve=>setTimeout(resolve,500));
        }
        assert.ok(automaticJob,'Explicit post-scan request was not durably dispatched');checks++;
      }
      const requested = automaticJob || await (
        await call(
          '/documents/' + document.id + '/extract',
          'POST',
          undefined,
          tokens[0],
          201,
        )
      ).json();
      let completed = false;
      for (let i = 0; i < 480; i++) {
        await new Promise((r) => setTimeout(r, 500));
        const q = await db.query(
          'SELECT status,"errorCode" FROM document_extraction_jobs WHERE id=$1',
          [requested.id],
        );
        if (q.rows[0].status === 'succeeded') {
          completed = true;
          break;
        }
        if (['failed', 'cancelled'].includes(q.rows[0].status))
          throw Error(
            'Fixture processing failed: ' +
              fixture.name +
              ' ' +
              q.rows[0].errorCode,
          );
      }
      assert.ok(completed);
      checks++;
      const h = await (
        await call(
          '/documents/' + document.id + '/extractions',
          'GET',
          undefined,
          tokens[0],
        )
      ).json();
      const extraction = await (
        await call(
          '/documents/' + document.id + '/extractions/' + h[0].id,
          'GET',
          undefined,
          tokens[0],
        )
      ).json();
      const exported = await call('/documents/' + document.id + '/report', 'GET', undefined, tokens[0]);
      const html = await exported.text();
      const serialized = JSON.parse(html.match(/<pre>([\s\S]*?)<\/pre>/)[1].replace(/&quot;/g,'"').replace(/&#39;/g,"'").replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&amp;/g,'&'));
      assert.equal(serialized.reportVersion, 'document-preparation-v2');
      assert.equal(serialized.document.versionId, extraction.versionId);
      assert.deepEqual(serialized.ocr, extraction.data);
      assert.equal(exported.headers.get('cache-control'), 'no-store');
      await call('/documents/' + document.id + '/report', 'GET', undefined, tokens[1], 404);
      checks += 4;
      if (fixture.expect.genericUnderstanding) {
        assert.equal(extraction.data.detectedType,'UNKNOWN');
        assert.equal(extraction.data.understanding.schemaVersion,'document-understanding-v1');
        assert.equal(extraction.data.understanding.keyValues[0].source.text,'Custodian: Mira Example');
        const route='/documents/'+document.id+'/extractions/'+extraction.id;
        await call(route+'/review','POST',{revision:extraction.revision,action:'DRAFT',corrections:{genericField1:'Mira Example Corrected'}},tokens[0],201);
        const changed=await (await call(route,'GET',undefined,tokens[0])).json();
        assert.equal(changed.data.fields[0].normalized,'Mira Example');
        assert.equal(changed.effective.fields[0].normalized,'Mira Example Corrected');
        assert.equal(changed.confirmedData,null);
        await call(route+'/confirmed','GET',undefined,tokens[0],409);
        checks+=6;
      }
      if (fixture.expect.field) {
        assert.equal(
          extraction.data.fields.find((f) => f.key === fixture.expect.field)
            .normalized,
          fixture.expect.value,
        );
        checks++;
      }
      if (fixture.expect.method) {
        assert.equal(extraction.data.pages[0].method, fixture.expect.method);
        checks++;
      }
      if (fixture.expect.methods) {
        assert.deepEqual(
          extraction.data.pages.map((p) => p.method),
          fixture.expect.methods,
        );
        checks++;
      }
      if(fixture.expect.embeddedPreview){
        const previewPath='/documents/'+document.id+'/extractions/'+extraction.id+'/page/'+fixture.expect.embeddedPreview;
        const preview=await call(previewPath,'GET',undefined,tokens[0]);
        assert.equal(Buffer.from(await preview.arrayBuffer()).subarray(0,8).toString('hex'),'89504e470d0a1a0a');checks++;
        assert.ok(preview.headers.get('cache-control').includes('no-store'));checks++;
        await call(previewPath,'GET',undefined,tokens[1],404);
        const categoryPath='/documents/'+document.id+'/extractions/'+extraction.id+'/review';
        await call(categoryPath,'POST',{revision:0,action:'DRAFT',corrections:{},documentClassification:'unsupported'},tokens[0],400);
        await call(categoryPath,'POST',{revision:0,action:'DRAFT',corrections:{},documentClassification:'academic'},tokens[0],201);
        const saved=await (await call('/documents/'+document.id+'/extractions/'+extraction.id,'GET',undefined,tokens[0])).json();
        assert.equal(saved.review.documentClassification,'academic');checks++;
        assert.equal(saved.data.detectedType,extraction.data.detectedType);checks++;
      }
      if (fixture.type === 'bank_statement') {
        assert.ok(!JSON.stringify(extraction).includes('123456789012'));
        checks++;
      }
      if (fixture.type === 'resume' && fixture.mime.includes('wordprocessingml')) {
        assert.equal(extraction.data.pageCount, null);
        checks++;
      }
      if (fixture.expect.cbseAcademic) {
        assert.equal(extraction.data.detectedType,'academic');checks++;
        const table=extraction.data.tables.find(table=>table.tableType==='academic-subjects');
        assert.equal(table.rows.length,3);checks++;
        assert.equal(table.calculation.maximum,300);assert.equal(table.calculation.percentage,'80.67');checks+=2;
        assert.ok(table.rows.every(row=>row.academicChecks.every(check=>check.outcome==='PASS')));checks++;
        assert.ok(extraction.data.fields.some(field=>field.key==='motherName'&&field.normalized==='Ria Example'));checks++;
        assert.equal(extraction.data.multiEngine?.reasons.includes('bilingual_academic_header_review'),true);checks++;
        const endpoint='/documents/'+document.id+'/extractions/'+extraction.id;
        await call(endpoint+'/review','POST',{revision:0,action:'DRAFT',corrections:{},tableCorrections:{'0:0:2':'062','0:0:4':'079','0:0:5':'SEVENTY NINE'}},tokens[0],201);
        const updated=await (await call(endpoint,'GET',undefined,tokens[0])).json();
        assert.equal(updated.effective.tables[0].calculation.obtained,243);assert.equal(updated.effective.tables[0].calculation.percentage,'81.00');checks+=2;
        assert.equal(updated.data.tables[0].calculation.obtained,242);checks++;
        const correctedReport=await (await call('/documents/'+document.id+'/report','GET',undefined,tokens[0])).text();
        assert.ok(correctedReport.includes('81.00')&&correctedReport.includes('80.67'));checks++;
        await call(endpoint+'/review','POST',{revision:1,action:'STUDENT_CONFIRMED',corrections:{}},tokens[0],201);
        const confirmed=await(await call(endpoint+'/confirmed','GET',undefined,tokens[0])).json();assert.equal(confirmed.data.tables[0].calculation.obtained,243);checks++;
      }
      if (fixture.expect.completeResume) {
        assert.deepEqual(extraction.data.resume.education.map(record=>record.location),['Lakeside, Country','Hilltown, Region']);checks++;
        assert.deepEqual(extraction.data.resume.employment[0].responsibilities,fixture.expect.responsibilities);checks++;
        assert.deepEqual(new Set(extraction.data.resume.skills),new Set(['Python','React','SQL','Docker','TypeScript']));checks++;
        for(const line of fixture.expect.projectLines) {assert.ok(extraction.data.resume.projects.includes(line));checks++;}
        assert.equal(serialized.ocr.fields.find(field=>field.key==='summary').normalized,fixture.expect.value);checks++;
        assert.deepEqual(serialized.effectiveOcr.resume.employment[0].responsibilities,fixture.expect.responsibilities);checks++;
        assert.ok(html.includes('100+'));checks++;
        assert.equal(serialized.confirmedOcr,null);checks++;
      }
      if (fixture.expect.multicolumnResume) {
        assert.equal(extraction.data.resume.employment[0].title,'Software Engineer');
        assert.equal(extraction.data.resume.employment.length,2);
        assert.ok(!extraction.data.findings.some(f=>f.ruleId==='field.missing' && ['fullName','email','phone','location'].includes(f.field)));
        const endpoint='/documents/'+document.id+'/extractions/'+extraction.id;
        await call(endpoint+'/confirmed','GET',undefined,tokens[0],409);
        await call(endpoint+'/review','POST',{revision:0,action:'DRAFT',corrections:{},resumeCorrections:{'employment.99.title':'Rejected'}},tokens[0],400);
        await call(endpoint+'/review','POST',{revision:0,action:'DRAFT',corrections:{},resumeCorrections:{'employment.0.title':'Senior Engineer','employment.0.responsibilities':['Reviewed synthetic releases'],skills:['Python','React'],projects:['Example Scheduler: 200+ recorded test requests']}},tokens[0],201);
        let revised=await (await call(endpoint,'GET',undefined,tokens[0])).json();
        assert.equal(revised.data.resume.employment[0].title,'Software Engineer');
        assert.equal(revised.effective.resume.employment[0].title,'Senior Engineer');
        assert.equal(revised.confirmedData,null);
        await call(endpoint+'/review','POST',{revision:revised.revision,action:'STUDENT_CONFIRMED',corrections:{}},tokens[0],201);
        const confirmed=await (await call(endpoint+'/confirmed','GET',undefined,tokens[0])).json();
        assert.equal(confirmed.data.resume.employment[0].title,'Senior Engineer');
        const exportResponse=await call('/documents/'+document.id+'/report','GET',undefined,tokens[0]);
        const downloaded=await exportResponse.text();
        assert.ok(downloaded.includes('Senior Engineer') && downloaded.includes('confirmedOcr'));
        await call(endpoint+'/confirmed','GET',undefined,tokens[1],404);
        let beforeWithdraw=await (await call(endpoint,'GET',undefined,tokens[0])).json();
        await call(endpoint+'/review','POST',{revision:beforeWithdraw.revision,action:'REQUESTED',corrections:{}},tokens[0],201);
        await call(endpoint+'/review','POST',{revision:beforeWithdraw.revision+1,action:'DRAFT',corrections:{}},tokens[0],409);
        await call(endpoint+'/review','POST',{revision:beforeWithdraw.revision+1,action:'WITHDRAWN',corrections:{},note:'Synthetic owner correction cycle'},tokens[0],201);
        const withdrawn=await (await call(endpoint,'GET',undefined,tokens[0])).json();
        assert.equal(withdrawn.reviewStatus,'DRAFT');
        assert.equal(withdrawn.review.action,'WITHDRAWN');
        assert.equal(withdrawn.effective.resume.employment[0].title,'Senior Engineer');
        assert.equal(withdrawn.confirmedData,null);
        await call(endpoint+'/confirmed','GET',undefined,tokens[0],409);
        await call(endpoint+'/review','POST',{revision:withdrawn.revision,action:'WITHDRAWN',corrections:{},note:'Cannot withdraw twice'},tokens[0],409);
        checks+=3;

        checks+=8;
      }
      if (fixture.expect.unlabelledResume) {
        assert.equal(extraction.data.detectedType, 'resume');
        assert.equal(extraction.data.resume.education.length, 2);
        assert.equal(extraction.data.resume.employment.length, 1);
        assert.equal(extraction.data.resume.education[0].gradeText, 'CGPA - 8.20');
        assert.deepEqual(extraction.data.resume.professionalLinks, ['https://example.test/portfolio']);
        checks += 5;
      }
      if (fixture.expect.nested) {
        assert.equal(extraction.data.resume.employment.length, 2);
        checks++;
        assert.equal(extraction.data.resume.education.length, 2);
        checks++;
        assert.equal(
          extraction.data.resume.employment[0].organization,
          'Specimen Alpha',
        );
        checks++;
        assert.equal(extraction.data.resume.experienceMonths, 48);
        checks++;
      }

      if (fixture.type === 'ielts_trf') {
        let portfolio = await (
          await call('/profiles/portfolio', 'GET', undefined, tokens[0])
        ).json();
        const recordId = randomUUID();
        portfolio = await (
          await call(
            '/profiles/portfolio/language',
            'PUT',
            {
              revision: portfolio.revision,
              step: 4,
              records: [
                {
                  id: recordId,
                  testType: 'IELTS',
                  status: 'Completed',
                  overall: 6.5,
                  testDate: '2026-01-15',
                },
              ],
            },
            tokens[0],
            200,
          )
        ).json();
        const reviewPath =
          '/documents/' + document.id + '/extractions/' + extraction.id;
        await call(
          reviewPath + '/review',
          'POST',
          { revision: 0, action: 'STUDENT_CONFIRMED', corrections: {} },
          tokens[0],
          201,
        );
        await call(
          reviewPath + '/reconcile',
          'POST',
          {
            profileRevision: portfolio.revision,
            reviewRevision: 1,
            section: 'language',
            recordId,
            fieldKey: 'overall',
          },
          tokens[0],
          201,
        );
        const updated = await (
          await call('/profiles/portfolio', 'GET', undefined, tokens[0])
        ).json();
        assert.equal(
          updated.records.language.find((r) => r.id === recordId).overall,
          7.5,
        );
        checks++;
        await call(
          reviewPath + '/reconcile',
          'POST',
          {
            profileRevision: portfolio.revision,
            reviewRevision: 1,
            section: 'language',
            recordId,
            fieldKey: 'overall',
          },
          tokens[0],
          409,
        );
      }
      if (fixture.type === 'resume' && extraction.data.tables.length) {
        const reviewPath =
          '/documents/' + document.id + '/extractions/' + extraction.id;
        await call(
          reviewPath + '/review',
          'POST',
          {
            revision: 0,
            action: 'DRAFT',
            corrections: {},
            tableCorrections: { '0:0:1': 'SQL' },
          },
          tokens[0],
          201,
        );
        const reviewed = await (
          await call(reviewPath, 'GET', undefined, tokens[0])
        ).json();
        assert.equal(reviewed.data.tables[0].rows[0].cells[1], 'Python');
        checks++;
        assert.equal(reviewed.review.tableCorrections['0:0:1'], 'SQL');
        checks++;
      }
      scenarioResults.push({
        fixture: fixture.name,
        status: 'passed',
        methods: extraction.data.pages.map((p) => p.method),
      });
    }

    await call(
      path + '/review',
      'POST',
      { revision: 2, action: 'REQUESTED', corrections: {} },
      tokens[0],
      201,
    );
    await call(path, 'GET', undefined, tokens[2], 404);
    await db.query(
      'INSERT INTO student_consultant_assignments("studentId","consultantId",revision,"assignedBy","updatedAt")VALUES($1,$2,1,$2,now())',
      [ids[0], ids[2]],
    );
    const expert = await (await call(path, 'GET', undefined, tokens[2])).json();
    assert.equal(expert.review.corrections.obtainedMarks, '390');
    checks++;
    await call(
      path + '/review',
      'POST',
      {
        revision: expert.revision,
        action: 'HUMAN_REVIEWED',
        corrections: {},
        note: 'Synthetic review: extraction checked, issuer authenticity not established.',
      },
      tokens[2],
      201,
    );
    const expertDone = await (
      await call(path, 'GET', undefined, tokens[0])
    ).json();
    assert.equal(expertDone.reviewStatus, 'HUMAN_REVIEWED');
    checks++;
    assert.equal(expertDone.review.corrections.obtainedMarks, '390');
    checks++;
    const mail = await db.query(
      'SELECT count(*)::int AS count FROM email_notification_outbox WHERE "userId"=ANY($1::uuid[])',
      [ids],
    );
    assert.equal(mail.rows[0].count, 0);
    checks++;
    const report = {
      timestamp: new Date().toISOString(),
      checks,
      scope:
        'Actual loopback NestJS/PostgreSQL/ClamAV/private FastAPI spawned hybrid worker; safe SPECIMEN PDF',
      scenarioResults,
      directExtraction: true,
      arithmetic: true,
      profileMismatch: true,
      encryptedPayload: true,
      immutableMachineValues: true,
      reviewConcurrency: true,
      foreignAccessDenied: true,
      identityReconciliationDenied: true,
      paidAiCalls: 0,
      browser: 'Separate phase43-resume-review-browser.json synthetic evidence',
      productionReady: false,
    };
    require('fs').writeFileSync(
      require('path').resolve('../docs/testing/results/phase44-generalized-http.json'),
      JSON.stringify(report, null, 2),
    );
    console.log(checks + ' real hybrid OCR API checks passed.');
  } finally {
    await db.query(
      'DELETE FROM student_consultant_assignments WHERE "studentId"=ANY($1::uuid[]) OR "consultantId"=ANY($1::uuid[])',
      [ids],
    );
    await db.query(
      'DELETE FROM document_profile_reconciliations WHERE owner_id=ANY($1::uuid[])',
      [ids],
    );
    await db.query(
      'DELETE FROM document_extraction_reviews WHERE result_id IN(SELECT id FROM document_extraction_results WHERE owner_id=ANY($1::uuid[]))',
      [ids],
    );
    await db.query(
      'DELETE FROM document_extraction_results WHERE owner_id=ANY($1::uuid[])',
      [ids],
    );
    await db.query(
      'DELETE FROM document_extraction_jobs WHERE "userId"=ANY($1::uuid[])',
      [ids],
    );
    const versions = (
      await db.query(
        'SELECT storage_key,storage_provider FROM document_file_versions WHERE owner_id=ANY($1::uuid[])',
        [ids],
      )
    ).rows;
    for (const v of versions)
      await storage.delete(v.storage_key, v.storage_provider).catch(() => {});
    await db.query(
      'DELETE FROM document_security_jobs WHERE owner_id=ANY($1::uuid[])',
      [ids],
    );
    await db.query(
      'DELETE FROM document_file_versions WHERE owner_id=ANY($1::uuid[])',
      [ids],
    );
    await db.query(
      'DELETE FROM document_checklist_preferences WHERE owner_id=ANY($1::uuid[])',
      [ids],
    );
    await db.query('DELETE FROM documents WHERE "userId"=ANY($1::uuid[])', [
      ids,
    ]);
    await db.query('DELETE FROM audit_logs WHERE "userId"=ANY($1::uuid[])', [
      ids,
    ]);
    for (const section of [
      'personal',
      'education',
      'language',
      'experience',
      'destinations',
      'preferences',
      'finances',
      'consents',
    ]) {
      try {
        await db.query(
          'DELETE FROM student_profile_' +
            section +
            ' WHERE "userId"=ANY($1::uuid[])',
          [ids],
        );
      } catch {}
    }
    for (const table of [
      'document_usage_events',
      'document_usage_entitlements',
      'student_profiles',
    ])
      await db.query(
        'DELETE FROM ' + table + ' WHERE "userId"=ANY($1::uuid[])',
        [ids],
      );
    for (const table of [
      'auth_sessions',
      'auth_challenges',
      'auth_mail_jobs',
      'auth_account_controls',
    ])
      await db.query(
        'DELETE FROM ' + table + ' WHERE user_id=ANY($1::uuid[])',
        [ids],
      );
    await db.query(
      'DELETE FROM auth_events WHERE user_id=ANY($1::uuid[]) OR actor_id=ANY($1::uuid[])',
      [ids],
    );
    await db.query('DELETE FROM users WHERE id=ANY($1::uuid[])', [ids]);
    await db.end();
  }
})().catch((e) => {
  console.error(e.message);
  process.exitCode = 1;
});
