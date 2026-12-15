// Owner-approved 2026-12-15: additional lifetime USD .40 / 100 requests. Fixed synthetic data only.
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
let stage = 'APPROVAL_CHECK';
async function main() {
  if (
    path.resolve(process.cwd()) !== path.resolve(__dirname, '..') ||
    process.env.NODE_ENV !== 'development' ||
    !['localhost', '127.0.0.1'].includes(process.env.DB_HOST || 'localhost') ||
    !process.argv.includes('--approved-usd=0.40') ||
    !process.argv.includes('--max-requests=100')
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
  stage = 'DATABASE_CONNECT';
  await db.initialize();
  const owner = randomUUID(),
    actor = { id: owner, role: 'student' },
    docs = [],
    records = [];
  const config = new ConfigService(process.env),
    storage = new DocumentStorage(config);
  stage = 'STORAGE_INITIALIZE';
  await storage.onModuleInit();
  const vault = new DocumentVaultService(
      db,
      storage,
      new PrivateFileSecurity(config),
      config,
    ),
    intelligence = new DocumentIntelligenceService(db, vault);
  process.env.LOCAL_OCR_ACCEPTANCE = 'false';
  process.env.OCR_AI_APPROVAL_REFERENCE = 'owner-20261215-phase43-040';
  for (const key of [
    'OCR_AI_DAILY_BUDGET_USD',
    'OCR_AI_MONTHLY_BUDGET_USD',
    'OCR_AI_USER_DAILY_BUDGET_USD',
    'OCR_AI_USER_MONTHLY_BUDGET_USD',
  ])
    process.env[key] = '0.40';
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
    cases.push(
      {
        type: 'passport',
        lines: [
          'SPECIMEN PASSPORT',
          'Full Name: Identity Specimen',
          'Passport Number: AB1234567',
          'Date of Birth: 14/02/2002',
          'Expiry Date: 14/02/2032',
          'Nationality: CANADIAN',
        ],
        expected: {
          fullName: 'Identity Specimen',
          passportNumber: 'AB1234567',
        },
      },
      {
        type: 'ielts_trf',
        lines: [
          'SPECIMEN IELTS TEST REPORT',
          'Candidate Name: Language Specimen',
          'Overall Band Score: 7.5',
          'Listening: 8.0',
          'Reading: 7.5',
          'Writing: 7.0',
          'Speaking: 7.5',
        ],
        expected: { fullName: 'Language Specimen', overallScore: '7.5' },
      },
      {
        type: 'offer_letter',
        lines: [
          'SPECIMEN CONDITIONAL OFFER LETTER',
          'Student Name: Admission Specimen',
          'University Name: SPECIMEN University',
          'Course: Master of Computing',
          'Intake: September 2027',
          'Tuition Fee: 18500',
          'Currency: GBP',
        ],
        expected: { fullName: 'Admission Specimen' },
      },
      {
        type: 'resume',
        lines: [
          'SPECIMEN RESUME',
          'Full Name: Career Specimen',
          'Email: career@example.test',
          'Experience',
          'Company: SPECIMEN Analytics',
          'Role: Analyst',
          '2019 - 2021',
          'Education',
          'Qualification: Bachelor of Science',
          'Institution: SPECIMEN College',
          '2015 - 2018',
        ],
        expected: { fullName: 'Career Specimen', email: 'career@example.test' },
      },
      {
        type: 'marksheet_12',
        lines: [
          'SPECIMEN TRANSCRIPT',
          'Student Name: Academic Specimen',
          'Subject        Obtained        Maximum',
          'Statistics           84                 100',
          'Computing          91                 100',
          'Total Marks: 175 / 200',
          'Percentage: 87.50%',
        ],
        expected: { fullName: 'Academic Specimen' },
      },
      {
        type: 'bank_statement',
        lines: [
          'SPECIMEN BANK STATEMENT',
          'Account Holder: Financial Specimen',
          'Bank Name: SPECIMEN Example Bank',
          'Date             Description            Debit       Credit       Balance',
          '01/10/2026    Opening Balance                                   5000.00',
          '02/10/2026    Transfer                         1250.50             6250.50',
          '03/10/2026    Fees                    500.00                          5750.50',
          'Closing Balance: 5750.50',
          'Currency: EUR',
        ],
        expected: { fullName: 'Financial Specimen', closingBalance: '5750.50' },
      },
      {
        type: 'marksheet_12',
        lines: [
          'SPECIMEN MARKSHEET',
          'Student Name: Mixed Language Specimen',
          '???: ???????? ??????????',
          'Obtained Marks: 428',
          'Maximum Marks: 500',
          'Percentage: 85.60%',
        ],
        expected: {
          fullName: 'Mixed Language Specimen',
          obtainedMarks: '428',
          maximumMarks: '500',
        },
      },
    );
    for (const item of cases.slice(
      Number(process.env.OCR_LIVE_CASE_START || 0),
      Number(process.env.OCR_LIVE_CASE_START || 0) +
        Number(process.env.OCR_LIVE_CASE_LIMIT || 10),
    )) {
      const svg =
        '<svg xmlns="http://www.w3.org/2000/svg" width="1400" height="1000"><rect width="100%" height="100%" fill="white"/>' +
        item.lines
          .map(
            (text, i) =>
              `<text x="60" y="${70 + i * 70}" font-family="Nirmala UI,Arial" font-size="32">${text}</text>`,
          )
          .join('') +
        '</svg>';
      const buffer = await sharp(Buffer.from(svg)).png().toBuffer();
      stage = 'CLEAN_VAULT_UPLOAD';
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
      stage = 'LOCAL_EXTRACTION';
      await intelligence.enqueue(owner, doc.id);
      let history = [];
      for (let i = 0; i < 480; i++) {
        history = await intelligence.history(actor, doc.id);
        if (history.length) break;
        await new Promise((r) => setTimeout(r, 500));
      }
      if (!history.length) throw Error('Local extraction did not complete');
      stage = 'SYNTHETIC_CONSENT';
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
      await fs.writeFile(
        path.join(
          __dirname,
          '../../docs/testing/results/phase43-gemini-progress-' +
            owner +
            '.json',
        ),
        JSON.stringify(
          { approvalReference: 'owner-20261215-phase43-040', records },
          null,
          2,
        ),
      );
      await intelligence.aiConsent(actor, doc.id, true);
    }
    const usage = await db.query(
      'SELECT status,count(*)::int AS requests,sum(COALESCE(actual_amount,reserved_amount))::text AS accounted_usd,sum(input_tokens)::text AS input_tokens,sum(output_tokens)::text AS output_tokens FROM ocr_ai_usage WHERE owner_id=$1 GROUP BY status',
      [owner],
    );
    const report = {
      approval: {
        maximumUsd: '0.40',
        maximumRequests: 100,
        date: '2026-12-15',
      },
      source:
        'Fixed synthetic SPECIMEN images only; clean scan and local OCR before external processing',
      records,
      usage,
      limitations: [
        'Ten synthetic generated layouts: development verification, not independent real-document accuracy. Nested/table values are not scored as Gemini table reconstruction.',
        'Unknown delivery retains reserved spend. Provider invoice is not independently reconciled.',
        'Persistent root-database usage records retained; synthetic account disabled, files logically deleted.',
      ],
    };
    const output = path.resolve(
      path.join(
        __dirname,
        '../../docs/testing/results/phase43-gemini-live.json',
      ),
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
main().catch((error) => {
  console.error(
    'Synthetic Gemini acceptance failed at ' +
      stage +
      ' (' +
      (typeof error?.getStatus === 'function'
        ? error.getStatus()
        : 'LOCAL_ERROR') +
      '); no raw provider error emitted.',
  );
  process.exitCode = 1;
});
