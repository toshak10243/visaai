// Owner-approved 2026-12-15: lifetime USD .25 / 20 requests. Fixed synthetic data only.
const { DataSource } = require('typeorm'),
  { ConfigService } = require('@nestjs/config'),
  { randomUUID } = require('crypto'),
  sharp = require('sharp'),
  fs = require('fs/promises'),
  path = require('path');
const {
    DocumentIntelligenceService,
  } = require('../dist/modules/documents/document-intelligence.service'),
  {
    DocumentVaultService,
  } = require('../dist/modules/documents/document-vault.service'),
  { DocumentStorage } = require('../dist/modules/documents/document-storage'),
  {
    PrivateFileSecurity,
  } = require('../dist/modules/documents/private-file-security');
const { User } = require('../dist/modules/users/entities/user.entity'),
  {
    VisaDocument,
  } = require('../dist/modules/documents/entities/document.entity'),
  {
    VisaApplication,
  } = require('../dist/modules/applications/entities/application.entity');
const {
  DocumentUsagePolicy,
  DocumentUsageEntitlement,
  DocumentUsageEvent,
} = require('../dist/modules/documents/usage.entity');
async function main() {
  if (
    process.env.NODE_ENV !== 'development' ||
    !['localhost', '127.0.0.1'].includes(process.env.DB_HOST || 'localhost') ||
    !process.argv.includes('--approved-usd=0.25') ||
    !process.argv.includes('--max-requests=20')
  )
    throw Error('Explicit bounded development test approval required');
  const db = new DataSource({
    type: 'postgres',
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT || 5432),
    username: process.env.DB_USERNAME,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
    entities: [
      User,
      VisaDocument,
      VisaApplication,
      DocumentUsagePolicy,
      DocumentUsageEntitlement,
      DocumentUsageEvent,
    ],
    synchronize: false,
    logging: false,
  });
  await db.initialize();
  const owner = randomUUID(),
    actor = { id: owner, role: 'student' },
    docs = [],
    records = [];
  const config = new ConfigService(process.env),
    storage = new DocumentStorage(config);
  await storage.onModuleInit();
  const vault = new DocumentVaultService(
      db,
      storage,
      new PrivateFileSecurity(config),
      config,
    ),
    intelligence = new DocumentIntelligenceService(db, vault);
  process.env.OCR_AI_LIVE_APPROVED = 'true';
  process.env.OCR_AI_SYNTHETIC_ONLY = 'true';
  process.env.OCR_AI_TEST_OWNER_IDS = owner;
  try {
    await db.query(
      'INSERT INTO users(id,"firstName","lastName",email,role,"isActive","notificationPreferences")VALUES($1,\'Synthetic\',\'Gemini\',$2,\'student\',true,$3)',
      [
        owner,
        'synthetic-gemini-' + owner + '@example.test',
        JSON.stringify({ email: false, inApp: false }),
      ],
    );
    const cases = [
      {
        type: 'marksheet_12',
        lines: [
          'SPECIMEN MARKSHEET',
          'Student Name: Synthetic Specimen',
          'Obtained Marks: 412',
          'Maximum Marks: 500',
          'Percentage: 82.40%',
        ],
        expected: {
          fullName: 'Synthetic Specimen',
          obtainedMarks: '412',
          maximumMarks: '500',
        },
      },
      {
        type: 'bank_statement',
        lines: [
          'SPECIMEN BANK STATEMENT',
          'Account Holder: Synthetic Specimen',
          'Bank Name: SPECIMEN Example Bank',
          'Closing Balance: 2480.75',
          'Currency: EUR',
        ],
        expected: { fullName: 'Synthetic Specimen', closingBalance: '2480.75' },
      },
      {
        type: 'resume',
        lines: [
          'SPECIMEN RESUME',
          'Full Name: Synthetic Specimen',
          'Email: synthetic@example.test',
          'Location: SPECIMEN City',
        ],
        expected: {
          fullName: 'Synthetic Specimen',
          email: 'synthetic@example.test',
        },
      },
    ];
    for (const item of cases.slice(
      Number(process.env.OCR_LIVE_CASE_START || 0),
      Number(process.env.OCR_LIVE_CASE_START || 0) +
        Number(process.env.OCR_LIVE_CASE_LIMIT || 3),
    )) {
      const svg =
        '<svg xmlns="http://www.w3.org/2000/svg" width="1400" height="700"><rect width="100%" height="100%" fill="white"/>' +
        item.lines
          .map(
            (text, i) =>
              `<text x="60" y="${70 + i * 70}" font-family="Arial" font-size="32">${text}</text>`,
          )
          .join('') +
        '</svg>';
      const buffer = await sharp(Buffer.from(svg)).png().toBuffer();
      const doc = await vault.upload(
        owner,
        {
          buffer,
          size: buffer.length,
          originalname: 'SPECIMEN-gemini.png',
          mimetype: 'image/png',
        },
        { documentType: item.type },
      );
      docs.push(doc.id);
      let ready;
      for (let i = 0; i < 100; i++) {
        ready = await vault.detail(owner, doc.id);
        if (ready.currentVersionId) break;
        await new Promise((r) => setTimeout(r, 500));
      }
      if (!ready.currentVersionId) throw Error('Live malware scan not ready');
      await intelligence.enqueue(owner, doc.id);
      let history = [];
      for (let i = 0; i < 160; i++) {
        history = await intelligence.history(actor, doc.id);
        if (history.length) break;
        await new Promise((r) => setTimeout(r, 500));
      }
      if (!history.length) throw Error('Local extraction did not complete');
      const consent = await intelligence.aiConsent(actor, doc.id);
      const started = performance.now();
      try {
        await intelligence.aiSuggest(
          actor,
          doc.id,
          history[0].id,
          consent.reference,
          randomUUID(),
        );
        const [saved] = await intelligence.aiSuggestions(
          actor,
          doc.id,
          history[0].id,
        );
        const outcomes = Object.fromEntries(
          Object.entries(item.expected).map(([key, value]) => [
            key,
            saved.fields.some((f) => f.key === key && f.original === value),
          ]),
        );
        records.push({
          type: item.type,
          status: 'SUCCEEDED',
          visionCropUsed: saved.visionCropUsed,
          model: saved.model,
          modelVersion: saved.modelVersion,
          actualUsd: saved.actualUsd,
          fieldOutcomes: outcomes,
          annotatedFields: Object.keys(outcomes).length,
          fieldMatches: Object.values(outcomes).filter(Boolean).length,
          durationMs: Math.round(performance.now() - started),
        });
      } catch (error) {
        const reason =
          /\((HTTP_\d{3}|THINKING_CONFIGURATION|SCHEMA_CONFIGURATION[A-Z_]*|TRANSPORT_OR_VALIDATION)\)/.exec(
            error.message,
          )?.[1] || 'LOCAL_PREPARATION';
        records.push({
          type: item.type,
          status: 'UNAVAILABLE_OR_UNCERTAIN',
          reason,
          durationMs: Math.round(performance.now() - started),
        });
      }
      await intelligence.aiConsent(actor, doc.id, true);
    }
    const usage = await db.query(
      'SELECT status,count(*)::int AS requests,sum(COALESCE(actual_amount,reserved_amount))::text AS accounted_usd,sum(input_tokens)::text AS input_tokens,sum(output_tokens)::text AS output_tokens FROM ocr_ai_usage WHERE owner_id=$1 GROUP BY status',
      [owner],
    );
    const report = {
      approval: { maximumUsd: '0.25', maximumRequests: 20, date: '2026-12-15' },
      source:
        'Fixed synthetic SPECIMEN images only; clean scan and local OCR before external processing',
      records,
      usage,
      limitations: [
        'Three generated layouts, not representative accuracy.',
        'Unknown delivery retains reserved spend. Provider invoice is not independently reconciled.',
        'Persistent root-database usage records retained; synthetic account disabled, files logically deleted.',
      ],
    };
    const output = path.resolve(
      '../docs/testing/results/phase42-gemini-live.json',
    );
    const previous = JSON.parse(
      await fs.readFile(output, 'utf8').catch(() => 'null'),
    );
    if (previous)
      report.previousRuns = [
        ...(previous.previousRuns || []),
        { records: previous.records, usage: previous.usage },
      ];
    await fs.writeFile(output, JSON.stringify(report, null, 2));
    console.log(
      JSON.stringify({
        requests: usage.reduce((sum, row) => sum + row.requests, 0),
        statuses: records.map((r) => r.status),
        reasons: records.map((r) => r.reason),
        usage,
      }),
    );
  } finally {
    for (const id of docs) {
      const doc = await vault.detail(owner, id).catch(() => null);
      if (doc) await vault.remove(owner, id, doc.fileRevision).catch(() => {});
    }
    await db.query('UPDATE users SET "isActive"=false WHERE id=$1', [owner]);
    await db.destroy();
  }
}
main().catch(() => {
  console.error(
    'Synthetic Gemini acceptance failed; inspect safe local service status. No raw provider error emitted.',
  );
  process.exitCode = 1;
});
