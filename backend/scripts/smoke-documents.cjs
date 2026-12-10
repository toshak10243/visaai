// Disposable local-only account and synthetic scan. Never touches existing students.
const assert = require('node:assert/strict')
const { randomUUID } = require('node:crypto')
const { Client } = require('pg')
const bcrypt = require('bcrypt')
const { readFile } = require('node:fs/promises')
async function main() {
  if (
    process.env.NODE_ENV !== 'development' ||
    !['localhost', '127.0.0.1'].includes(process.env.DB_HOST || 'localhost')
  )
    throw Error('Local development only')
  const db = new Client({
    host: process.env.DB_HOST,
    port: Number(process.env.DB_PORT || 5432),
    user: process.env.DB_USERNAME,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
  })
  const id = randomUUID(),
    other = randomUUID(),
    reviewerId = randomUUID(),
    email = `ocr-${id}@example.test`,
    password = 'SmokeTest123!'
  let token = '',
    docId = ''
  let checks = 0
  async function call(path, method = 'GET', body, expected = 200, as = token) {
    const r = await fetch('http://localhost:4000/api/v1' + path, {
      method,
      headers: {
        Origin: process.env.FRONTEND_URL || 'http://localhost:3000',
        ...(as ? { Authorization: 'Bearer ' + as } : {}),
        ...(body instanceof FormData
          ? {}
          : { 'Content-Type': 'application/json' }),
      },
      ...(body === undefined
        ? {}
        : { body: body instanceof FormData ? body : JSON.stringify(body) }),
    })
    const data = await r.json()
    assert.equal(r.status, expected, path + ': ' + JSON.stringify(data))
    checks++
    return data
  }
  try {
    await db.connect()
    for (const [uid, mail, role] of [
      [id, email, 'student'],
      [other, `other-${id}@example.test`, 'student'],
      [reviewerId, `reviewer-${id}@example.test`, 'consultant'],
    ])
      await db.query(
        'INSERT INTO users(id,"firstName","lastName",email,"passwordHash",role,provider,"isEmailVerified","isActive",plan) VALUES($1,$2,$3,$4,$5,$6,$7,true,true,$8)',
        [
          uid,
          'Test',
          'Student',
          mail,
          await bcrypt.hash(password, 4),
          role,
          'local',
          'free',
        ],
      )
    token = (await call('/auth/login', 'POST', { email, password }, 200, ''))
      .accessToken
    const second = (
      await call(
        '/auth/login',
        'POST',
        { email: `other-${id}@example.test`, password },
        200,
        '',
      )
    ).accessToken
    const reviewerToken = (
      await call(
        '/auth/login',
        'POST',
        { email: `reviewer-${id}@example.test`, password },
        200,
        '',
      )
    ).accessToken
    const bad = new FormData()
    await db.query('INSERT INTO student_consultant_assignments("studentId","consultantId",revision,"assignedBy","updatedAt") VALUES($1,$2,1,$2,now())',[id,reviewerId])
    bad.append('file', new Blob(['MZ bad'], { type: 'image/png' }), 'fake.png')
    bad.append('documentType', 'passport')
    await call('/documents/upload', 'POST', bad, 400)
    const bytes = await readFile(
      '../private-storage/ocr-benchmark/synthetic/passport.png',
    )
    const form = () => {
      const f = new FormData()
      f.append(
        'file',
        new Blob([bytes], { type: 'image/png' }),
        'synthetic.png',
      )
      f.append('documentType', 'passport')
      return f
    }
    const uploaded = await call('/documents/upload', 'POST', form(), 201)
    docId = uploaded.id
    assert.equal(uploaded.s3Key, undefined)
    const storedKey=(await db.query('SELECT "s3Key" FROM documents WHERE id=$1',[docId])).rows[0].s3Key;
    assert.match(storedKey,/^[a-f0-9-]{36}\.png$/);
    const ciphertext=await readFile(require('node:path').resolve(process.env.PRIVATE_DOCUMENT_ROOT||'private-storage/documents',storedKey));
    assert.equal(ciphertext.subarray(0,8).toString(),'ABRDOC01');assert.notDeepEqual(ciphertext,bytes);checks+=2;
    await call('/documents/upload', 'POST', form(), 409)
    await call(`/documents/${docId}/verify`, 'POST', {}, 404, second)
    await call(
      `/documents/${docId}/confirm`,
      'POST',
      { fields: { name: 'TEST STUDENT' } },
      409,
    )
    const extractionJob=await call(`/documents/${docId}/extract`, 'POST', {}, 201)
    const repeatedJob=await call(`/documents/${docId}/extract`, 'POST', {}, 201)
    assert.equal(extractionJob.id,repeatedJob.id)
    await call(`/documents/${docId}/extract`,'POST',{},404,second)
    let extracted
    for(let attempt=0;attempt<36;attempt++){
      const savedJobs=await call('/documents/extraction-jobs')
      const job=savedJobs.find(j=>j.id===extractionJob.id)
      if(job?.status==='succeeded'){extracted=(await call('/documents/my-docs')).find(d=>d.id===docId);break}
      if(['failed','cancelled'].includes(job?.status))throw Error('Queued OCR failed: '+job.errorCode)
      await new Promise(resolve=>setTimeout(resolve,5000))
    }
    assert.ok(extracted,'Queued OCR must finish within the synthetic test window')
    assert.equal(extracted.status, 'warning')
    assert.equal(extracted.verificationReport.authenticityVerified, false)
    assert.match(extracted.verificationReport.rawText, /TEST STUDENT/)
    await call(
      `/documents/${docId}/confirm`,
      'POST',
      { fields: { name: 'TEST STUDENT', status: 'passed' } },
      400,
    )
    const confirmed = await call(
      `/documents/${docId}/confirm`,
      'POST',
      { fields: { name: 'TEST STUDENT', dateOfBirth: '01/02/2000' } },
      201,
    )
    assert.equal(confirmed.verificationReport.stage, 'review_requested')
    assert.ok(confirmed.verificationReport.rawText)
    await call(`/checklist/${docId}/status`, 'PATCH', { status: 'passed' }, 400)
    const list = await call('/documents/my-docs')
    assert.equal(list.length, 1)
    assert.equal(list[0].verificationReport.stage, 'review_requested')
    const queue = await call(
      '/document-reviews',
      'GET',
      undefined,
      200,
      reviewerToken,
    )
    assert.ok(queue.items.some((item) => item.id === docId))
    const detail = await call(
      `/document-reviews/${docId}`,
      'GET',
      undefined,
      200,
      reviewerToken,
    )
    await call(
      `/document-reviews/${docId}/decision`,
      'POST',
      {
        decision: 'correction_required',
        reason: 'Please confirm the passport number visible on the original.',
        expectedRevision: detail.reviewRevision,
      },
      201,
      reviewerToken,
    )
    const feedback = (await call('/documents/my-docs'))[0]
    assert.equal(feedback.verificationReport.stage, 'correction_required')
    assert.match(
      feedback.verificationReport.latestDecision.reason,
      /passport number/,
    )
    const resubmitted = await call(
      `/documents/${docId}/confirm`,
      'POST',
      {
        fields: {
          name: 'TEST STUDENT',
          dateOfBirth: '01/02/2000',
          passportNumber: 'ZZ1234567',
        },
      },
      201,
    )
    await call(
      `/document-reviews/${docId}/decision`,
      'POST',
      {
        decision: 'accepted',
        reason: 'Original scan and confirmed passport details checked.',
        expectedRevision: resubmitted.reviewRevision,
      },
      201,
      reviewerToken,
    )
    const accepted = (await call('/documents/my-docs'))[0]
    assert.equal(accepted.verificationReport.stage, 'accepted')
    assert.equal(accepted.verificationReport.authenticityVerified, false)
    assert.equal(
      (await call('/profiles/dashboard')).documentReviews.accepted,
      1,
    )
    const history = await call(`/documents/${docId}/history`)
    assert.equal(
      history.filter((e) => e.action === 'review_requested').length,
      2,
    )
    assert.ok(history.some((e) => e.action === 'extraction_completed'))
    assert.ok(history.some((e) => e.action === 'accepted'))
    const unauthorized = await fetch(
      `http://localhost:4000/api/v1/documents/${docId}/file`,
    )
    assert.equal(unauthorized.status, 401)
    checks++
    const download = await fetch(
      `http://localhost:4000/api/v1/documents/${docId}/file`,
      { headers: { Authorization: 'Bearer ' + token } },
    )
    assert.equal(download.status, 200)
    assert.equal(download.headers.get('cache-control'), 'no-store')
    assert.deepEqual(Buffer.from(await download.arrayBuffer()), bytes)
    checks++
    await call(`/documents/${docId}`, 'DELETE')
    docId = ''
    assert.equal((await call('/documents/my-docs')).length, 0)
    console.log(`${checks} document upload/OCR/review/security checks passed`)
  } finally {
    if (docId && token)
      await call(`/documents/${docId}`, 'DELETE').catch(() => {})
    await db.query('DELETE FROM users WHERE id = ANY($1::uuid[])', [
      [id, other, reviewerId],
    ])
    await db.end()
  }
}
main().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
