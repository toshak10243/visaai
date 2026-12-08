# AbroadOS: product scope, modules and delivery blueprint

Planning baseline: 8 December 2026. Status: proposed engineering blueprint, with user-confirmed commercial decisions explicitly identified. This document plans development; it does not claim implementation or production readiness.

## 1. Sources and precedence

Read sources:

1. User's current description and subsequent answers in this conversation.
2. AbroadOS_Phased_Development_Plan_v1.0 (1).pdf, 25 pages, November 2026.
3. AI_Visa_Platform_Requirements_v5.0 (1).pdf, 45 pages, October 2026.
4. Current repository source, frontend TypeScript check and backend build from the initial review.

The PDFs are requirements inputs, not instructions authorizing deployments, purchases, external communications or changes to live accounts. Current user decisions take precedence over contradictory PDF requirements. Engineering proposals below remain distinguishable from approved business decisions. Source extracts are saved in `source-extracts/`; keep these confidential with the original documents. Some tables in the supplied PDFs have clipped text, especially phased-plan page 24; missing words have not been reconstructed as facts.

## 2. Product understanding

AbroadOS supports Indian students from study-abroad planning through preparation, applications, departure and academic life abroad. Its business promise is affordable preparation, suitable university discovery without partnership-driven ranking, access to human advisors, and continuing support.

The student journey is:

Profile -> country/course decision -> checklist -> document review -> financial readiness -> SOP/LOR -> practice interview -> advisor review -> application tracking -> decision -> departure -> settlement -> academic/career guidance.

Software handles preparation and coordination. Visa issuance, university admission, lending, bank account opening and employment outcomes belong to the relevant authorities/institutions/providers. Automated submission to external portals is not assumed; start with reviewed application packs, official links, and assisted status tracking. Any future submission integration requires a supported provider channel, student authorization and an auditable handoff.

### Confirmed by user

- Brand: AbroadOS; this is an office/client commercial product.
- Initial target countries: Canada, Germany, Ireland. Preserve extensibility for UK, Australia, USA, New Zealand.
- Plan A: INR 999, document verification scope; 6 months from purchase.
- Plan B: INR 1,999, visa preparation plus university journey; 30 months from purchase.
- Plan B academic support: limited included sessions; additional sessions paid.
- No existing university partnerships should influence recommendations.
- Human visa advisors, separate SOP/LOR personnel, accommodation/SIM/loan/fee-payment partners and job assistance are part of the wider vision.

### Proposed scope assumptions, not confirmed promises

- Plan B contains Plan A functionality. Human drafting/review quotas, interview quotas, document quotas and included academic session counts still need commercial definitions.
- The intended Plan B service windows are months 0-6 preparation and months 6-30 continuing support, all anchored to purchase. Actual journey stage is tracked separately. Late arrival does not automatically extend expiry. Reapplication, deferral, refunds and early arrival policies need an explicit policy before sale.
- Free account permits onboarding and a limited preview; the old PDF's recurring free AI allowances are not automatically adopted.
- Paid plans are one-time purchases; recurring renewal is disabled unless separately introduced.
- Student support is human-led through DigiChat if its integration is suitable. AI may assist staff internally; a public support chatbot is not included in the initial baseline.
- Academic support means learning guidance, mentoring and feedback. Student submits their own assessed work. Exact deliverables and service boundaries must be published.
- Partner discounts and job opportunities are displayed only when backed by actual offers. Tuition, living expenses, GIC/blocked-account deposits, government fees and loan principal are separate from the platform price.

## 3. Conflicts resolved or parked

| Topic | Source discrepancy | Planning resolution |
|---|---|---|
| Pricing | Requirements pp44-45: 2,999/6,999 and season renewal; newer plan p3: 999/1,999 | Current user pricing and purchase-based validity override |
| Country scope | Old PDF: five countries; newer plan: seven; user: three priorities | Launch with CA/DE/IE country packs; expand after verification |
| Human support | Old PDF FR-BOT: AI chatbot; newer plan p3: human DigiChat | Human support baseline; bot requirements deferred, not silently dropped |
| Authentication | Old FR-AUTH: 24h/30d tokens; later security and new plan: 15m/7d | Propose short-lived access and rotating secure-cookie refresh sessions; invalidate on logout/reset |
| Storage | Old PDF AWS S3, newer plan Cloudflare R2 | Private object-storage interface; choose region, processor terms and operational fit before provider lock-in |
| AI vendors | Old PDF rejects Gemini; new plan includes Gemini and specific model names | Provider adapters and task evaluation; select available model IDs at implementation, no blanket accuracy claims |
| Launch | New plan says 8 weeks but overlapping calendar windows and 10 Dec launch | Rebaseline from readiness; no promise of full launch two days after this review |
| Mobile | Flutter in early launch tasks, app-store launch also deferred to month 3-4 | Responsive web first; native delivery is a separately gated track |
| Capacity | Old NFR: 50k concurrent; new QA: 500; 5k annual users | Choose and load-test a launch concurrency target; registered users are not concurrent users |
| Accuracy | New plan: 95% accuracy on 50 docs and elsewhere 100+ | Class-specific held-out evaluation; sample size alone cannot substantiate universal 95% accuracy |
| Rules | PDFs embed immigration assumptions and fixed thresholds | Effective-dated official-source rules reviewed by country owner |
| Compliance | PDF includes broad legal statements and India-region requirements | Track as product constraints; qualified review validates actual applicability and supplier processing locations |
| Security priorities | Mandatory controls appear as LOW/undefined in old checklist | Treat substantive security controls as release gates; formatting does not reduce importance |

## 4. Module catalogue

Each module owns its APIs, validation, authorization, events and acceptance checks. API paths below are proposed contracts, not an inventory of existing routes. All resource reads/writes require ownership or explicit staff permission.

| ID / module | Responsibilities, core records and proposed API | Dependencies and completion gate |
|---|---|---|
| M01 Identity and sessions | Registration, email/phone verification, OAuth, password reset, session management, MFA, consent/settings. `users`, `sessions`, `consents`; `/auth`, `/account` | Foundation. Correct logout/reset revocation, expiry/signature checks, OAuth callback, rate limits, email delivery failures and cross-user tests pass |
| M02 Student profile | Resumable onboarding, academics, language scores, budgets, employment, refusals, travel, career goals, multi-country preferences. `student_profiles`, `education`, `test_scores`; `/profiles` | M01. Autosave works; required-field completion deterministic; proposed 80% AI gate enforced server-side without counting the upload itself |
| M03 Journey and case management | One student can have multiple country/intake applications. `journeys`, `applications`, `case_assignments`, `status_events`; `/applications` | M01/M02. Admission and visa outcomes tracked separately; verified/manual outcomes record source and actor; refusal and reapplication do not erase history |
| M04 Country rules and checklist | Source register, visa/category rules, personalized document checklist, funding branches, gap documents, rule updates. `rule_versions`, `checklist_templates`, `checklist_items`; `/checklists`, `/admin/rules` | M02/M03. Every published rule has source, effective date, reviewer; changed rules identify affected cases and outdated assessments |
| M05 Private document vault | PDF/JPG/PNG/DOCX upload, bulk intake, quarantine, malware scan, magic-byte validation, encrypted storage, versions, controlled download/deletion. `documents`, `document_versions`; `/documents` | M01/M03. 10MB/file and up to 20/batch target; no public document URLs; short-lived signed access; retention/deletion actually remove permitted originals |
| M06 AI document review | Extraction/OCR, evidence locations, name/date checks, MRZ checksum, bank arithmetic/coverage, consistency, findings and downloadable report. `verification_jobs`, `extracted_fields`, `findings`, `reviews`; `/verifications` | M04/M05/M20. Unreadable data yields unknown/review, no fabricated pass. Findings link to page/field evidence and rule version; advisor override audited |
| M07 Financial readiness | Tuition/living/insurance calculation, funding sources, dated FX, shortfall, GIC/blocked-account guidance. `financial_assessments`, `fx_snapshots`; `/financial` | M02/M04/M06. Calculations deterministic, no duplicate counting of loan/savings/GIC; stale rates/rules flagged; input assumptions shown |
| M08 SOP and LOR workspace | Profile-grounded drafting, inline feedback, versions, human tasks, PDF/DOCX export. `writing_documents`, `writing_versions`, `review_tasks`; `/writing` | M02/M04/M20. No invented history; separate draft/review assignees where required. LOR is reviewed/approved by the actual recommender; portal never fabricates a signed recommendation |
| M09 Mock interview | Country/profile-specific questions, practice modes, mic permissions, speech transcription, spoken questions, follow-ups, feedback, session history. `interview_sessions`, `turns`, `rubric_results`; `/interviews` | M02/M04/M20. Text and voice journey recover after disconnect; transcript editable; evidence-grounded score; mic refusal has usable fallback |
| M10 Readiness and risk | Explainable factor status, missing evidence, prior-refusal review, recommended next actions, change history. `risk_assessments`, `risk_factors`; `/risk` | M04/M06/M07/M08. No invented approval percentage; missing data not treated as low risk; changes invalidate stale reports |
| M11 University and programme discovery | Course-level data, eligibility, budget, ranking rationale, Dream/Target/Safer fit, compare up to four, saved list. `universities`, `programmes`, `intakes`, `requirements`, `shortlists`; `/universities`, `/programmes`, `/shortlists` | M02/M04. Provenance/freshness per record; explanations cite real attributes; no commission input to ranking; fit score distinct from admission probability |
| M12 Scholarships | Eligibility filters, coverage, official links, deadlines, saves and application status. `scholarships`, `matches`, `saved_scholarships`; `/scholarships` | M02/M11/M13. Expired data excluded/labelled; explicit unmet criteria, accurate deadline timezone; no invented match opportunities |
| M13 Timeline and notifications | Visa/admission/test/scholarship deadlines, appointments, ICS, email/WhatsApp/in-app, delivery retries. `deadlines`, `notification_preferences`, `deliveries`; `/timeline`, `/notifications` | M03/M04. Timezone-aware reminders, deduplication, consent/channel preferences, provider receipts; user-entered appointment distinguished from confirmed booking |
| M14 Plans, billing and entitlement | Orders, verified payments, access windows, usage credits, add-ons, invoices, refunds, upgrade policy. `plans`, `orders`, `payments`, `webhook_events`, `entitlements`, `credit_ledger`; `/billing` | M01. Signed webhooks, amount/currency/order validation, replay-safe fulfillment; no client plan changes. Concurrent usage cannot overspend credits; expiry/cancellation/refund policies tested |
| M15 Advisor and human support | Advisor qualifications, assignments, review queue, appointment booking, chat/tickets/calls, escalation and service hours. `advisors`, `appointments`, `tickets`, `review_tasks`; `/support`, `/advisor` | M01/M03/M05. Advisor can see only assigned/permitted case data. Human review exists before initial paid pilot; 24/7 claim only when actually staffed |
| M16 Departure and settlement | Approved-visa checklist, travel preparation, arrival events, local registrations, accommodation/SIM requests. `arrival_tasks`, `service_requests`; `/departure`, `/settlement` | M03/M04/M15. Decision-triggered checklist, country-specific content, partner handoff status and consent |
| M17 Academic support | Included session allocation, booking, mentor assignment, learning plans, feedback/resources, paid additional sessions. `support_packages`, `session_credits`, `academic_sessions`; `/academic-support` | M14/M15. Included count is configurable and published; no-show/reschedule/refund rules; expiry remains purchase+30 months; no uncapped service promise |
| M18 Partner operations | Loan referrals, GIC/blocked accounts, tuition payment facilitation, accommodation, SIM, later flights. `partners`, `offers`, `referrals`, `handoff_consents`; `/partners`, `/service-requests` | M14/M15/M16. Contract/provider integration or manual fulfilment verified first; student sees provider fees and discount conditions; no holding tuition money in initial implementation |
| M19 Career support | CV/interview mentoring, verified vacancies, applications, placement partner referral. `career_profiles`, `opportunities`, `job_applications`; `/careers` | M15/M17/M18. Real employers/opportunities, eligibility/work-right guidance sourced separately; assistance is not guaranteed employment |
| M20 AI orchestration and evaluation | Provider abstraction, prompt/schema versions, source retrieval, job lifecycle, deduplication, retries, budget limits, evaluation datasets. `ai_jobs`, `model_runs`, `evaluation_runs`; internal `/ai/jobs` | M01/M04/M05. Internal authenticated service; constrained data access, schema validation and prompt-injection checks; provider failure cannot produce fabricated success |
| M21 Administration, privacy and operations | Staff RBAC/MFA, content approval, audit, consent/export/deletion, analytics, backups, incidents and release management. `/admin`, `/privacy` | Starts with M01 and grows with every module. Least privilege, immutable audit, recoverable backups, deployment rollback and content publishing work before launch |

### Source traceability

| Requirement family | Owning module |
|---|---|
| FR-AUTH-01..09 | M01, M21 |
| FR-PROF-01..11 | M02, M03 |
| FR-CHK-01..08 | M04 |
| FR-VER-01..12 | M05, M06, M07 |
| FR-FIN-01..07 | M07, M18 |
| FR-SOP-01..10 | M08; unlimited resubmission superseded by pending commercial quotas |
| FR-INT-01..09 | M09 |
| FR-RISK-01..06 | M10 |
| FR-ENG-01..05 | M02, M04, M13 |
| FR-VDT-01..11 | M13 |
| FR-UNI-01..07 | M11; probability requires validated outcome data |
| FR-SCH-01..05 | M12 |
| FR-POST-01..07 | M16 |
| FR-BOT-01..07 and FR-ADM-09 | Deferred public chatbot; M15 human support and M20 internal assistance replace launch support behaviour |
| FR-PAY-01..10 | M14; recurring renewal/failure retry not applicable to current one-time plans |
| FR-ADM-01..08,10..11 | M21, M15; use revenue/cohort metrics instead of MRR for one-time products |
| UI-01..15, NFR families, SEC-01..25 | Cross-cutting release gates in M21 and each owning module |
| Newer phased plan: mobile, DigiChat, R2, loan/GIC, accommodation/SIM, career | M05/M09/M15/M18/M19 and later native track |
| User additions: separate SOP/LOR personnel, purchase-based support, unbiased discovery | M08/M14/M17/M11 |

## 5. Architecture and data ownership

Retain Next.js frontend, NestJS business API and Python FastAPI AI service. Avoid a rewrite merely to match older PDF framework versions. Verify installed dependency compatibility/security during implementation. Keep NestJS as a modular application; extract services only when measured scaling or ownership requires it.

```mermaid
flowchart LR
    S[Student web / later Flutter] --> API[NestJS: identity, cases, billing, support]
    T[Staff and advisor workspace] --> API
    API --> PG[(PostgreSQL)]
    API --> OBJ[Private object storage]
    API --> Q[Redis and job queue]
    Q --> W[Worker: orchestration]
    W --> AI[Internal FastAPI AI service]
    AI --> P[OCR / language / speech providers]
    AI --> KB[Approved rules and source retrieval]
    W --> PG
    API --> H[Payment / messaging / DigiChat / partners]
```

- PostgreSQL owns users, applications, document metadata, rules, programme data, payments, entitlements, service credits and audit references.
- Binary originals, generated exports and consented audio live in private object storage. Never cache student files on a public CDN.
- Redis owns ephemeral cache, throttling and queued work; durable job/results are recorded in PostgreSQL. Do not treat an expiring Redis key as the sole job record.
- Decide MongoDB via an architecture decision: the PDFs place SOP content in both PostgreSQL and MongoDB. For initial delivery, PostgreSQL JSONB/version tables can avoid dual ownership. If MongoDB is retained, define it as the sole content store for those records and handle failure/consistency explicitly.
- A Node worker can own BullMQ and call FastAPI with bounded requests; do not assume a Python Redis client automatically consumes BullMQ jobs correctly.
- Use a transactional outbox for important events: payment captured, entitlement granted, document changed, profile changed, rule published, visa decision recorded and session consumed.
- Separate demo data and simulated providers from live mode. No simulated verification/payment results in production responses.

Proposed backend folders: identity, profiles, journeys, rules, checklists, documents, verifications, financial, writing, interviews, risk, universities, scholarships, timeline, notifications, billing, advisors, support, settlement, academics, partners, careers, ai-orchestration, admin, privacy, audit.

## 6. AI design: what is trained and what is configured

### Launch recommendation

Do not train a foundation model from scratch. Build task-specific workflows using existing language/vision/speech APIs, official-source retrieval, deterministic validators and human review. Retrieval supplies current approved context; it does not change the model's weights. Prompt improvement is not fine-tuning.

Store approved knowledge with country, visa/category, applicant conditions, source URL, retrieved date, effective dates, reviewer and version. Retrieve only applicable, published versions. Exact dates, sums, MRZ checksums and currency arithmetic belong in code/rules, with AI explaining evidence rather than inventing thresholds.

### Document workflow

Upload -> quarantine/scan -> file parsing/OCR -> typed fields with page/bounding-box evidence -> deterministic checks -> cross-document consistency -> AI explanation -> confidence/review routing -> report -> advisor signoff when needed.

Results need more than Passed/Failed: queued, processing, unreadable, missing evidence, warning, review required, reviewed and failed. Record input document version, rule version, model/prompt version, timestamp and human amendments. A changed input invalidates the old result. OCR/LLM analysis cannot certify that an issuing institution actually issued a document without external authoritative validation.

### Voice interview workflow

1. Student chooses destination, programme and practice mode; grants mic consent, optional recording consent separately.
2. Session loads the actual profile and approved country-specific rubric; one question at a time.
3. Text-to-speech reads the question; speech-to-text produces a transcript; student can correct transcription errors.
4. Evaluate relevance, factual consistency, clarity and evidenced preparedness. Follow-up questions address gaps.
5. Return useful feedback without inventing finances, employment or intentions. Do not force identical return-intent claims across countries.
6. Save summary, improvement plan and progress; support pause/reconnect and text fallback.

Offer coaching feedback per turn and a separate uninterrupted simulation mode. Initial target: a curated 300-question bank across the three launch countries and categories, with reviewed rubrics. This is content work, not a trained model.

Camera/head-pose signals are optional practice observations only. Looking away is not proof of cheating, dishonesty or visa ineligibility; facial/voice signals must not influence visa-risk scores. Face-recognition identification and biometric emotion scoring are not required. A talking avatar is a later presentation feature, not necessary for a useful voice interview.

### Risk and recommendation logic

- Show evidence-backed readiness factors, missing information, specific next actions and advisor escalation.
- Visa approval probability needs representative, consented, labelled decision outcomes; policy dates, country/intake differences, class imbalance and calibration matter. Do not relabel a weighted checklist as an 87% approval chance.
- University selection first filters programme eligibility and budget, then ranks by transparent fit criteria and explains the tradeoffs. An MBA recommendation must use programme-level entry requirements, experience expectations, cost and career preferences, not institution name alone.
- Admission probability also needs validated historical outcomes. Until available, display fit/eligibility bands and explicitly unknown criteria.
- Maintain a separation between commercial referrals and recommendation ranking. Publish sponsorship/referral disclosure on relevant offers.

### Evaluation and later fine-tuning

Build a consented/deidentified, expert-labelled dataset with clear/blurry scans, missing pages, mismatches, manipulated examples, different layouts and both good/bad interview answers. Keep a held-out test set separate from prompt development.

Measure extraction precision/recall per critical field, false-pass rate, missing-evidence detection, source correctness/freshness, review escalation quality, interview rubric agreement, accent transcription errors, latency and cost per task. A single 95% accuracy score hides dangerous false passes.

Fine-tuning is a later option only when permitted labelled examples, stable objectives and measured failures justify it. Evaluate against retrieval/prompt baselines, check provider capabilities at that time, and retain rollback. Never reuse private student uploads for training by default.

## 7. UI and design implementation baseline

Preserve the supplied design direction: self-hosted Instrument Sans, navy/gold, restrained forms and borders, clear operational screens.

- Font: Instrument Sans for headings, labels and content; normal body 14-16px, field labels 13-14px as proposed sizing. Self-host both actual available font files, remove production Google Fonts requests.
- Tokens from requirements pp22-25: background #F8F9FB, surface #FFFFFF, navy #1B3A6B, gold #C9A84C, text #111827, secondary #6B7280, border #E5E7EB. Accessible foreground combinations require checking; gold/white is not assumed suitable for small text.
- Cards max 6px radius, inputs/buttons max 4px; no heavy shadows or decorative gradients. Use consistent reusable components rather than per-page hex values.
- Heroicons or another agreed purposeful icon set; no decorative emoji/sparkle icons, fabricated testimonials, template pricing tiers or unsupported marketing claims.
- Student navigation should emphasize current journey and next action. Move the full module list under grouped navigation; mobile bottom navigation max five items with a More menu.
- Every view needs loading, empty, partial-data, error/retry, expired entitlement, permission denied and success states. AI status must distinguish processing from human review.
- Keyboard access, labels, focus states, 44px touch targets, responsive 320-2560px layout and WCAG AA checks; allow user zoom. Tables paginate at <=50 records.
- Document viewer shows evidence and findings side by side. University view shows why this programme fits. Support view shows actual service hours and remaining credits.
- Separate staff tools from student UI. Do not expose internal prompt/provider details in ordinary product journeys.

Observed code: both local Instrument Sans files exist and CSS references them, but root layout also requests Google Fonts. Root viewport disables zoom with maximumScale=1. Token definitions exist but many components contain ad-hoc colours/radii. These are implementation gaps, not completed design verification; rendered screens have not been visually audited in this planning task.

## 8. Current implementation assessment

This is a source-based inventory; build success does not establish behavioural correctness.

| Area | Evidence/status | Required work |
|---|---|---|
| Auth | Email/password/OTP/reset routes and stores exist; initial backend build passes | Refresh signature/expiry, token purpose/rotation, cookie storage, logout id mismatch, OAuth callback, account/session controls, OTP security and actual throttling |
| Profile/onboarding | Pages, entity, controller/service exist | Map every required field, verify autosave/validation and completion gate |
| Checklist | Controller/service/page exist | Versioned official country rules, administration and three-country coverage validation |
| Documents | Upload/list/delete and dashboard exist | Replace public disk storage; secure version lifecycle and real queued verification |
| Payment | Plan UI and service exist | Replace fake successful transactions with verified gateway flow and entitlement ledger |
| AI service | Document/SOP/interview/risk/shortlist/chat endpoints scaffolded | Production service authentication, actual integration, source retrieval, queues, evaluation; remove invented success/fixed fallback results |
| Universities/finance/SOP/deadlines/scholarships | Several entities exist; many corresponding student routes/modules absent | End-to-end vertical slices with real validated content |
| Support/admin/partners/academic/career | No complete end-to-end workflows found in reviewed source | Implement from module contracts |
| Operations | Docker configuration exists; DB synchronize limited to dev | Production migrations, private networking, configuration/secret validation, real backup restore, HTTPS, CI/release checks |
| Tests | Starter Nest unit/E2E files found; frontend TypeScript check passes | Behavioural tests for payments, access control, document pipeline, AI failures and complete student journey |

Additional specific findings: document uploads repeatedly add completion bonus; deleting metadata does not remove stored file; mocked document checks always pass; payment upgrades fabricate gateway IDs; refresh token is decoded rather than verified; password update does not revoke refresh session; throttler is configured without a ThrottlerGuard in the reviewed modules; FastAPI exposes wildcard CORS and published port. Each needs a tracked implementation task.

## 9. Delivery phases with gates

Durations below are provisional engineering ranges from an agreed restart, not fixed dates or additive promises. Team availability, actual integration readiness, verified content and review time determine the schedule. The PDF's 10-person staffing is an assumption to validate. Do not schedule a public launch by copying its stale calendar.

| Phase | Scope | Indicative range and accountable roles | Exit gate |
|---|---|---|---|
| P0 Scope and design baseline | Finalize plan matrix/quotas, three-country service scope, module contracts, data model, UI prototypes and source register | 1 week; product lead, tech lead, designer, country advisor | Reviewed backlog, end-to-end prototype, explicit acceptance criteria and commercial unknowns logged |
| P1 Foundation and safe case handling | M01/M02/M03, initial M04/M05/M14/M15/M20/M21; repair existing auth; private files; verified test payments; human review queue | 2-3 weeks; frontend/backend, DevOps, QA, advisor | Student can register, purchase in sandbox, open case, upload privately and receive genuine human review; ownership/session/payment tests pass |
| P2 Document product: Plan A pilot | Complete M04/M05/M06/M07 and AI orchestration/evaluation; export reports, reupload/review | 2-3 weeks; AI/backend/frontend, country reviewer, QA | Real extraction and evidence, unknown/review states, country-specific checks, paid entitlement enforcement and human escalation; invited paid pilot only after operational gates |
| P3 Full preparation and discovery: Plan B beta | M08/M09/M10/M11/M12/M13 and full M15; programme data; writing staff workflows; voice practice | 3-4 weeks; web/AI/data/content/advisors/QA | Whole student journey works using real data; no dead navigation, fabricated probability or fake integrations; application pack reviewed |
| P4 Departure and support continuity | M16/M17, limited verified M18 manual partner handoffs; remaining credits/add-on billing | 2-3 weeks; product/web/partner operations/mentors | Purchase-based expiry, included support credits, bookings and accountable fulfilment work; partner offers have verified conditions |
| P5 Public release hardening | Security, accessibility, browser/device, load, recovery, privacy, observability, staff training | 2-3 weeks, overlapping earlier QA where practical; QA/DevOps/tech lead/operations | Release checklist signed off; support coverage staffed; incidents/rollback/refund/deletion exercised; no critical unresolved journey defects |
| P6 Expansion | Flutter stores, advanced live voice/camera options, contracted bank/loan/tuition integrations, careers, new countries, B2B, measured scaling | Separate roadmap after pilot metrics | Each new capability has tested integrations, unit economics and a service owner |

Do not postpone advisor hiring until scale-up: human escalation is part of the first real paid offering. Conversely, do not wait to build all future partners before validating document review with invited users.

### Gate checks that make this commercial software

- Payment capture/refund/replay/duplicate webhook and concurrent credit consumption behave correctly.
- Cross-user documents and staff permissions are tested at API, storage and database layers; use migrations and RLS with request context verified under connection pooling and restricted runtime DB roles.
- Student-facing AI never fabricates a successful result after provider failure; retries are bounded and retryable jobs idempotent. Budgets and queue-depth limits protect service quality.
- Reviewed country rules and programme data include source freshness. No static PDF rule becomes a timeless production fact.
- AI performance is measured on held-out examples; high-risk findings have human review routes and accountable reviewers.
- Backup recovery and rollback are demonstrated; backups are not considered working because a cron job exists.
- Notification failures, denied mic, lost connection, document replacement, expired access, deferral and refusal have complete user flows.
- Privacy/terms/refund/service scope and processor disclosures match actual operations; qualified reviewers check applicability. Confidential extracts and real student data must not be published in a public repository.
- Baseline budgets for p95 interactive API latency and async AI completion are validated under an agreed workload. AI provider latency is tracked separately from ordinary API responses.

## 10. Costs and staffing

The phased PDF's INR 3,04,306 annual number is a vendor-cost estimate, not a complete operating budget. Its listed annual line items total INR 3,04,306, but it omits development payroll, human visa advisors, separate writing reviewers, academic mentors, legal/content work, support shifts, refunds, taxes beyond listed items, and acquisition costs. API costs and actual provider availability/pricing require validation before procurement.

At the user-confirmed prices, model contribution per student as:

Net platform receipts - gateway/refund cost - OCR/AI/voice usage - advisor/writing review time - included academic-session cost - storage/communications - variable support = contribution before fixed overhead.

Track purchase cohort liability across the full 30 months. Included sessions must have a funded limit. A low initial payment does not fund unlimited long-term human support automatically. Never use assumed university commissions to justify unbiased recommendation economics.

Proposed ownership: product/PM; frontend/backend engineering; AI engineering; QA; DevOps; designer; country content/advisor owner; support/mentor operations. Several roles may be shared initially, but each responsibility needs a named owner. PDF full-time headcount is not treated as evidence that staff are already available.

Unverified business inputs from conversation (market size forecasts, country refusal percentages, offline fee comparisons, hiring discounts and tuition savings) are hypotheses for the business team, not product facts or marketing copy. The company's claimed assignment-guidance history is a supplied claim, not independently verified evidence.

## 11. Decisions still needed before paid sale

1. Included document/review/retry quotas and overage prices in Plan A and Plan B.
2. Plan B included academic session count, session duration and service hours; no-show/rescheduling policy.
3. SOP/LOR drafting versus review scope and per-plan human review entitlements.
4. Exact treatment of delays/refusals/reapplications, refunds, upgrades and late arrival within fixed purchase-based expiry.
5. Whether plan prices include tax, payment invoice particulars and partner service charges.
6. Verified advisor credentials/coverage, staffing availability, DigiChat integration documentation and signed partner commitments.
7. Launch load target, storage processing locations, retention schedule, provider budget and real implementation capacity.

These decisions do not block planning or independent engineering preparation. No additional feature entitlements have been silently promised.

## 12. External references checked for this blueprint

These support architectural context and country differences; they are not a full legal/immigration audit. Production rule publication still requires source review at time of implementation.

- Canada proof of financial support: https://www.canada.ca/en/immigration-refugees-citizenship/services/study-canada/study-permit/get-documents/financial-support.html
- Germany proof of financing: https://www.auswaertiges-amt.de/en/visa-service/buergerservice/faq/08-finanzierung/606696
- Germany blocked-account information: https://www.auswaertiges-amt.de/en/visa-service/visabestimmungen-node/sperrkonto-seite
- Ireland student finance and study information: https://www.irishimmigration.ie/coming-to-study-in-ireland/frequently-asked-questions-for-students/
- Anthropic contextual retrieval: https://www.anthropic.com/research/contextual-retrieval
- Anthropic evaluation concepts: https://www.anthropic.com/research/demystifying-evals-for-ai-agents

Country implementation note: Canadian GIC is one accepted financial-evidence option, not a universal checklist item for every applicant. Germany has its own financing routes including blocked accounts; Ireland requires its own rules. Never copy one country's financial checklist to all three.
