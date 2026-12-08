// Local-only integration: synthetic document data, disposable users, real PostgreSQL locks.
const assert = require('node:assert/strict')
const { randomUUID } = require('node:crypto')
const { Client } = require('pg')
const bcrypt = require('bcrypt')
async function main() {
  if (
    process.env.NODE_ENV !== 'development' ||
    !['localhost', '127.0.0.1'].includes(process.env.DB_HOST || 'localhost')
  )
    throw Error('Local development only')
  const db = new Client({
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT || 5432),
    user: process.env.DB_USERNAME,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
  })
  const accounts = [
    'student',
    'student',
    'consultant',
    'consultant',
    'admin',
  ].map((role, index) => ({
    id: randomUUID(),
    role,
    email: `review-${randomUUID()}@example.test`,
    firstName: index > 1 ? 'Reviewer' : 'Student',
    lastName: String(index),
    token: '',
  }))
  const password = 'SmokeTest123!',
    png = Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aN1sAAAAASUVORK5CYII=',
      'base64',
    )
  let checks = 0
  const files = []
  async function call(who, path, method = 'GET', body, expected = 200) {
    const response = await fetch('http://localhost:4000/api/v1' + path, {
      method,
      headers: {
        Origin: process.env.FRONTEND_URL || 'http://localhost:3000',
        ...(who?.token ? { Authorization: 'Bearer ' + who.token } : {}),
        ...(body instanceof FormData
          ? {}
          : { 'Content-Type': 'application/json' }),
      },
      ...(body === undefined
        ? {}
        : { body: body instanceof FormData ? body : JSON.stringify(body) }),
    })
    const data = await response.json()
    assert.ok(
      (Array.isArray(expected) ? expected : [expected]).includes(
        response.status,
      ),
      `${path} ${response.status}: ${JSON.stringify(data)}`,
    )
    checks++
    return { data, status: response.status, headers: response.headers }
  }
  async function upload(owner, category = 'passport') {
    const form = new FormData()
    form.append('file', new Blob([png], { type: 'image/png' }), 'synthetic.png')
    form.append('documentType', category)
    const { data } = await call(owner, '/documents/upload', 'POST', form, 201)
    files.push({ owner, id: data.id })
    return data
  }
  async function seedExtraction(doc, owner) {
    // OCR is tested separately. Supply a deterministic extraction fixture to isolate review workflow tests.
    await db.query(
      'UPDATE documents SET "verificationReport" = "verificationReport" || $2::jsonb WHERE id=$1',
      [
        doc.id,
        JSON.stringify({
          stage: 'awaiting_confirmation',
          rawText: `Name: ${owner.firstName} ${owner.lastName}`,
          fields: { name: `${owner.firstName} ${owner.lastName}` },
          findings: ['Synthetic review fixture'],
          processingId: randomUUID(),
        }),
      ],
    )
  }
  const [student, other, reviewer, reviewer2, admin] = accounts
  try {
    await db.connect()
    for (const account of accounts) {
      await db.query(
        'INSERT INTO users (id,"firstName","lastName",email,"passwordHash",role,provider,"isEmailVerified","isActive",plan) VALUES ($1,$2,$3,$4,$5,$6,$7,true,true,$8)',
        [
          account.id,
          account.firstName,
          account.lastName,
          account.email,
          await bcrypt.hash(password, 4),
          account.role,
          'local',
          'free',
        ],
      )
      account.token = (
        await call(null, '/auth/login', 'POST', {
          email: account.email,
          password,
        })
      ).data.accessToken
    }
    await call(null, '/document-reviews', 'GET', undefined, 401)
    await call(student, '/document-reviews', 'GET', undefined, 403)
    await call(
      other,
      '/document-reviews/' + randomUUID(),
      'GET',
      undefined,
      403,
    )
    await call(student, '/auth/settings', 'PATCH', { role: 'consultant' }, 400)
    const doc = await upload(student)
    await call(reviewer, `/document-reviews/${doc.id}`, 'GET', undefined, 404)
    await call(
      reviewer,
      `/document-reviews/${doc.id}/decision`,
      'POST',
      {
        decision: 'accepted',
        reason: 'Checked the original document.',
        expectedRevision: 0,
      },
      409,
    )
    await seedExtraction(doc, student)
    const submitted = (
      await call(
        student,
        `/documents/${doc.id}/confirm`,
        'POST',
        { fields: { name: 'Student 0', marks: '82%' } },
        201,
      )
    ).data
    assert.equal(submitted.reviewRevision, 1)
    await call(
      student,
      `/documents/${doc.id}/confirm`,
      'POST',
      { fields: { name: 'Silently changed' } },
      409,
    )
    await call(student, `/documents/${doc.id}/verify`, 'POST', {}, 409)
    await call(other, `/documents/${doc.id}/history`, 'GET', undefined, 404)
    await call(
      student,
      `/document-reviews/${doc.id}/decision`,
      'POST',
      {
        decision: 'accepted',
        reason: 'Trying self approval.',
        expectedRevision: 1,
      },
      403,
    )
    const queue = (await call(reviewer, '/document-reviews')).data
    assert.ok(queue.items.some((item) => item.id === doc.id))
    assert.equal(
      queue.items.find((item) => item.id === doc.id).student.email,
      student.email,
    )
    assert.equal(
      queue.items.find((item) => item.id === doc.id).student.passwordHash,
      undefined,
    )
    await call(reviewer, '/document-reviews?page=0', 'GET', undefined, 400)
    await call(
      reviewer,
      '/document-reviews?stage=passed',
      'GET',
      undefined,
      400,
    )
    assert.equal(
      (await call(admin, `/document-reviews/${doc.id}`)).data.student.email,
      student.email,
    )
    const detail = await call(reviewer, `/document-reviews/${doc.id}`)
    assert.equal(detail.headers.get('cache-control'), 'no-store')
    assert.equal(detail.data.s3Key, undefined)
    assert.equal(detail.data.user, undefined)
    const download = await fetch(
      `http://localhost:4000/api/v1/document-reviews/${doc.id}/file`,
      { headers: { Authorization: 'Bearer ' + reviewer.token } },
    )
    assert.equal(download.status, 200)
    assert.deepEqual(Buffer.from(await download.arrayBuffer()), png)
    checks++
    await call(
      reviewer,
      `/document-reviews/${doc.id}/decision`,
      'POST',
      {
        decision: 'passed',
        reason: 'Invalid decision value.',
        expectedRevision: 1,
      },
      400,
    )
    await call(
      reviewer,
      `/document-reviews/${doc.id}/decision`,
      'POST',
      { decision: 'accepted', reason: '  ', expectedRevision: 1 },
      400,
    )
    await call(
      reviewer,
      `/document-reviews/${doc.id}/decision`,
      'POST',
      {
        decision: 'accepted',
        reason: 'Original checked.',
        expectedRevision: '1',
      },
      400,
    )
    await call(
      reviewer,
      `/document-reviews/${doc.id}/decision`,
      'POST',
      {
        decision: 'accepted',
        reason: 'Original checked.',
        expectedRevision: 1,
        authenticityVerified: true,
      },
      400,
    )
    const correction = (
      await call(
        reviewer,
        `/document-reviews/${doc.id}/decision`,
        'POST',
        {
          decision: 'correction_required',
          reason: 'Please correct the marks to match the original.',
          expectedRevision: 1,
        },
        201,
      )
    ).data
    assert.equal(correction.verificationReport.stage, 'correction_required')
    assert.equal(correction.verifiedAt, null)
    const dash = (await call(student, '/profiles/dashboard')).data
    assert.equal(dash.documentReviews.needsAction, 1)
    const resubmitted = (
      await call(
        student,
        `/documents/${doc.id}/confirm`,
        'POST',
        { fields: { name: 'Student 0', marks: '83%' } },
        201,
      )
    ).data
    assert.equal(resubmitted.reviewRevision, 3)
    await call(
      reviewer2,
      `/document-reviews/${doc.id}/decision`,
      'POST',
      {
        decision: 'accepted',
        reason: 'Old document details viewed.',
        expectedRevision: 1,
      },
      409,
    )
    const concurrent = await Promise.all([
      call(
        reviewer,
        `/document-reviews/${doc.id}/decision`,
        'POST',
        {
          decision: 'accepted',
          reason: 'Original and corrected details checked.',
          expectedRevision: 3,
        },
        [201, 409],
      ),
      call(
        reviewer2,
        `/document-reviews/${doc.id}/decision`,
        'POST',
        {
          decision: 'unreadable',
          reason: 'A second reviewer tried a conflicting decision.',
          expectedRevision: 3,
        },
        [201, 409],
      ),
    ])
    assert.deepEqual(concurrent.map((r) => r.status).sort(), [201, 409])
    const winner = concurrent.find((r) => r.status === 201).data
    const actual = winner.verificationReport.stage
    assert.equal(winner.verificationReport.authenticityVerified, false)
    await call(
      reviewer,
      `/document-reviews/${doc.id}/decision`,
      'POST',
      {
        decision: 'accepted',
        reason: 'Cannot overwrite an existing outcome.',
        expectedRevision: 4,
      },
      409,
    )
    const history = (await call(student, `/documents/${doc.id}/history`)).data
    assert.equal(history.length, 4)
    assert.equal(history.filter((e) => e.action === actual).length, 1)
    assert.ok(
      history.some(
        (e) =>
          e.action === 'review_requested' &&
          e.snapshot.confirmedFields.marks === '82%',
      ),
    )
    assert.ok(
      history.some(
        (e) =>
          e.action === 'review_requested' &&
          e.snapshot.confirmedFields.marks === '83%',
      ),
    )
    assert.ok(
      history.find((e) => e.action === actual).actorName.startsWith('Reviewer'),
    )
    await db.query('UPDATE users SET role=$2 WHERE id=$1', [
      reviewer.id,
      'student',
    ])
    await call(reviewer, '/document-reviews', 'GET', undefined, 403)
    await db.query('UPDATE users SET role=$2 WHERE id=$1', [
      reviewer.id,
      'consultant',
    ])
    const own = await upload(reviewer)
    await seedExtraction(own, reviewer)
    await call(
      reviewer,
      `/documents/${own.id}/confirm`,
      'POST',
      { fields: { name: 'Reviewer 2' } },
      201,
    )
    await call(reviewer, `/document-reviews/${own.id}`, 'GET', undefined, 404)
    await call(
      reviewer,
      `/document-reviews/${own.id}/decision`,
      'POST',
      {
        decision: 'accepted',
        reason: 'Self review should be blocked.',
        expectedRevision: 1,
      },
      404,
    )
    assert.ok(
      !(await call(reviewer, '/document-reviews')).data.items.some(
        (item) => item.id === own.id,
      ),
    )
    const unreadable = await upload(student, 'marksheet_12')
    await seedExtraction(unreadable, student)
    await call(
      student,
      `/documents/${unreadable.id}/confirm`,
      'POST',
      { fields: { name: 'Student 0' } },
      201,
    )
    await call(
      reviewer,
      `/document-reviews/${unreadable.id}/decision`,
      'POST',
      {
        decision: 'unreadable',
        reason: 'Upload a clearer scan; the lower half is blurred.',
        expectedRevision: 1,
      },
      201,
    )
    await call(
      student,
      `/documents/${unreadable.id}/confirm`,
      'POST',
      { fields: { name: 'Student 0' } },
      409,
    )
    const accepted = await upload(student, 'degree')
    await seedExtraction(accepted, student)
    await call(
      student,
      `/documents/${accepted.id}/confirm`,
      'POST',
      { fields: { name: 'Student 0' } },
      201,
    )
    const acceptedResult = (
      await call(
        reviewer,
        `/document-reviews/${accepted.id}/decision`,
        'POST',
        {
          decision: 'accepted',
          reason: 'The original and confirmed details are consistent.',
          expectedRevision: 1,
        },
        201,
      )
    ).data
    assert.equal(acceptedResult.status, 'passed')
    assert.ok(acceptedResult.verifiedAt)
    assert.equal(acceptedResult.verificationReport.authenticityVerified, false)
    await call(
      student,
      `/documents/${accepted.id}/confirm`,
      'POST',
      { fields: { name: 'Changed after acceptance' } },
      409,
    )
    await call(student, `/documents/${accepted.id}/verify`, 'POST', {}, 409)
    assert.ok(
      (await call(student, '/profiles/dashboard')).data.documentReviews
        .accepted >= 1,
    )
    await call(student, `/documents/${doc.id}`, 'DELETE')
    const retained = await db.query(
      'SELECT count(*)::int AS count FROM document_review_events WHERE "documentId"=$1',
      [doc.id],
    )
    assert.equal(retained.rows[0].count, 5)
    await call(student, `/documents/${doc.id}/history`, 'GET', undefined, 404)
    assert.ok(
      !(await call(student, '/documents/my-docs')).data.some(
        (d) => d.id === doc.id,
      ),
    )
    console.log(
      `${checks} consultant review API/security/concurrency checks passed`,
    )
  } finally {
    for (const file of files)
      await call(
        file.owner,
        `/documents/${file.id}`,
        'DELETE',
        undefined,
        [200, 404],
      ).catch(() => {})
    await db.query('DELETE FROM users WHERE id = ANY($1::uuid[])', [
      accounts.map((a) => a.id),
    ])
    await db.end()
  }
}
main().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
