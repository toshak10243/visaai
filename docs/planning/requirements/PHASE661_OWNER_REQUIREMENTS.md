# DigiAbroad — Phase 6.6.1: Document Intelligence & Hybrid Retrieval Final Functional Acceptance

## 1. Recover complete project context

Continue from commit `48a12f4` or the latest verified repository HEAD.

Read:

- AGENTS.md
- CURRENT_CONTEXT.md
- PRODUCT_MEMORY.md
- DEVELOPMENT_STATUS.md
- PENDING_TASKS.md
- ROADMAP.md
- docs/INDEX.md
- docs/planning/PHASE66_ACCEPTANCE.md
- docs/architecture/DOCUMENT_INTELLIGENCE_ARCHITECTURE.md
- docs/architecture/RAG_ARCHITECTURE.md
- docs/security/KNOWLEDGE_INDEX_SECURITY.md
- docs/operations/RAG_LOCAL_SETUP.md
- Existing OCR and retrieval benchmark reports.

Recover previous implementation decisions, security requirements, owner preferences and pending acceptance gates.

Do not repeat completed development unnecessarily.

## 2. Objective

Phase 6.6 has delivered the local OCR and hybrid retrieval foundation.

This phase must focus on:

- Independent document extraction testing.
- Complete-text extraction quality.
- Structured information accuracy.
- OCR performance optimization.
- Hybrid retrieval quality.
- Actual browser testing.
- Security and lifecycle verification.
- Reproducible bug fixes.
- Preparing reusable evidence contracts for Phase 7 and Phase 8.

Do not start SOP/LOR generation or AI interview implementation.

## 3. Preserve existing functionality

Do not rewrite the existing architecture.

Preserve:

- Native PDF and DOCX extraction.
- RapidOCR.
- PaddleOCR.
- Hindi OCR.
- Canonical document representation.
- Existing extraction and review history.
- Multilingual E5 local embeddings.
- Encrypted chunks and vectors.
- Existing PostgreSQL storage.
- Existing bounded retrieval fallback.
- ClamAV scanning.
- AES-GCM encrypted document vault.
- Student confirmation and reconciliation.
- Existing university and visa assessment engines.
- DigiAbroad design system.

Keep external generation and real private-document indexing disabled.

## 4. Verify actual local environment

Inspect and verify:

- Frontend port 3000.
- NestJS backend port 4000.
- Primary OCR port 8000.
- PaddleOCR port 8001.
- Hindi OCR port 8002.
- Embedding worker port 8003.
- PostgreSQL.
- Redis where applicable.
- ClamAV.

Verify actual service health and required model availability.

Use existing project-managed startup scripts.

Do not install privileged infrastructure or introduce Docker.

Do not expose internal services publicly.

## 5. Independent document testing corpus

Create a diverse, reproducible synthetic acceptance corpus that is independent of previous development fixtures.

Target at least 100 new document specimens across genuinely different layouts and document families where practical.

Include:

- Class 10 marksheets.
- Class 12 marksheets.
- University marksheets.
- Academic transcripts.
- Degree certificates.
- Resumes.
- Employment letters.
- Internship certificates.
- English proficiency certificates.
- Synthetic passports.
- Synthetic bank statements.
- Education loan letters.
- Scholarship letters.
- University offer letters.
- Unknown document categories.

Include supported formats:

- Searchable PDF.
- Scanned PDF.
- Hybrid PDF.
- DOCX.
- JPEG.
- PNG.

Use different layouts, typography, table structures and document lengths.

Do not count trivial variations of one template as independent layout coverage.

Maintain explicit ground-truth annotations.

Do not download or use real people's private documents.

Separate development, validation and final held-out fixtures.

Freeze the final held-out set before tuning.

## 6. Complex DOCX testing

Test extraction of:

- Headings and subheadings.
- Long paragraphs.
- Multiple sections.
- Numbered lists.
- Bullet lists.
- Tables.
- Nested tables.
- Merged cells.
- Header and footer tables.
- Textboxes.
- Footnotes and endnotes.
- Hyperlink display text.
- Embedded images containing text.
- Mixed Hindi and English content.

Verify complete readable text and meaningful logical ordering.

Report unsupported structures explicitly.

Do not claim that logical DOCX ordering is equivalent to visual page layout.

Use native parsing wherever possible.

Do not run OCR unnecessarily on machine-readable content.

## 7. Complex PDF testing

Test:

- Multi-page PDFs.
- Multi-column resumes.
- Searchable academic documents.
- Fully scanned documents.
- Mixed searchable and scanned pages.
- Rotated pages.
- Documents containing embedded images.
- Tables spanning multiple pages.
- Repeated headers and footers.
- Incomplete or unreliable text layers.

Verify that native extraction and OCR do not produce unnecessary duplicate text.

Preserve page references and original evidence.

## 8. Image OCR testing

Test realistic synthetic variations involving:

- Rotation.
- Skew.
- Shadows.
- Uneven lighting.
- Low contrast.
- Moderate blur.
- Small text.
- Mobile-camera perspective.
- Mixed Hindi and English.
- Complex academic tables.

Compare primary and selective secondary OCR behavior.

Measure accuracy and processing cost.

Do not run every OCR engine on every document.

## 9. Complete-text verification

Compare extracted text against annotated ground truth.

Measure:

- Character error rate.
- Word error rate.
- Text completeness.
- Missing sections.
- Duplicate content.
- Reading-order accuracy.
- Unicode preservation.
- Numeric accuracy.

Report results separately for each supported format and document family.

Do not hide weak categories behind aggregate scores.

## 10. Structured extraction verification

Verify important fields for academic, employment, identity and financial documents.

Academic:

- Institution.
- Qualification.
- Examination year.
- Subjects.
- Theory and practical marks.
- Grades.
- Total marks.
- Maximum marks.
- Percentage.
- CGPA.

Resume:

- Name.
- Contact information.
- Location.
- Professional summary.
- Education.
- Employment.
- Responsibilities.
- Projects.
- Skills.
- Professional links.

Financial:

- Currency.
- Opening and closing balances.
- Statement dates.
- Transaction amounts.
- Loan amounts.
- Scholarship amounts.
- Tuition amounts.

Verify field precision, recall, F1 and exact numeric accuracy.

Do not invent missing values, denominators, conversion formulas or financial meanings.

Preserve uncertain values for manual review.

## 11. Table extraction verification

Test tables containing:

- Missing cells.
- Merged cells.
- Repeated headers.
- Multiline labels.
- Multiple numeric columns.
- Different decimal formats.
- Academic subject relationships.
- Financial transaction relationships.

Ensure values do not shift into incorrect rows or columns.

Preserve the original table relationships and evidence.

## 12. Performance optimization

Use the previous Phase 6.6 measurements as historical reference:

- Known OCR fields: 49/49.
- Targeted DOCX table cells: 8/8.
- OCR p95: approximately 6.89 seconds on the recorded known corpus.

Measure a fresh comparable baseline before optimization.

Investigate:

- Repeated model initialization.
- Unnecessary image conversions.
- Duplicate native extraction.
- Excessive secondary OCR.
- Repeated full-document processing.
- Large evidence payloads.
- Unnecessary database operations.
- Worker resource contention.

Optimize demonstrated bottlenecks.

Measure cold and warm execution separately.

Record median, p95, maximum latency, CPU and peak RAM.

Do not sacrifice accuracy, evidence or security for speed.

## 13. Hybrid retrieval quality testing

Preserve the existing multilingual E5 embedding foundation.

Create a larger independent retrieval benchmark targeting at least 150 annotated queries where practical.

Include:

- English.
- Hindi.
- Hinglish.
- Semantic paraphrases.
- Exact technical terminology.
- Resume project retrieval.
- Employment history.
- Academic context.
- Multiple-document context.
- Programme information.
- Immigration guidance.
- Missing information.
- Conflicting information.
- Irrelevant queries.
- Stale documents.
- Deleted documents.
- Unauthorized documents.

Compare:

- Keyword retrieval.
- Vector retrieval.
- Hybrid retrieval.
- Exact structured retrieval where appropriate.

Measure:

- Recall@1.
- Recall@3.
- Recall@5.
- Precision@K.
- Mean reciprocal rank.
- Source citation accuracy.
- Retrieval latency.
- Insufficient-evidence behavior.

Previous synthetic Recall@1 was 87.5% on a small 24-query corpus.

Do not treat that result as established real-world accuracy.

Investigate failures, particularly Hinglish queries.

Improve retrieval only where benchmark evidence supports the change.

## 14. Use retrieval only when required

Verify that:

- Exact academic marks come from confirmed structured data.
- Exact CGPA comes from confirmed structured data.
- Financial calculations use the existing deterministic assessment engine.
- Missing documents come from the checklist service.
- University requirements come from verified catalogue records.
- Semantic retrieval is used for relevant passages and contextual information.

Do not run embeddings or vector search for every normal application request.

Do not use an LLM for routine extraction or retrieval.

Do not create a chatbot.

## 15. Retrieval quality and insufficient evidence

Test whether irrelevant queries return irrelevant passages with misleading confidence.

Implement or improve evidence sufficiency checks where justified.

Do not interpret cosine similarity as factual confidence.

Ensure:

- Retrieved passages remain traceable.
- Missing information is explicitly reported.
- Conflicting information remains distinguishable.
- Stale sources are excluded where required.
- Unconfirmed facts are not represented as verified.

Do not fabricate answers or citations.

## 16. Private indexing security

Keep ordinary private-document indexing disabled.

Use only explicitly authorized synthetic accounts and documents for retrieval testing.

Verify:

- Encrypted chunks.
- Encrypted vectors.
- Owner-bound authorization.
- Consultant assignment restrictions.
- Consent enforcement.
- Current document version checks.
- Current review revision checks.
- Clean scan status.
- Immediate denial after revocation.
- Immediate denial after deletion.
- Obsolete index invalidation.
- Retrieval cache isolation.
- Worker cancellation and recovery.

Do not introduce plaintext private search indexes.

Do not enable real private indexing merely to complete testing.

Do not expose private documents or embeddings to external providers.

## 17. PostgreSQL and pgvector

The existing local PostgreSQL installation does not currently provide pgvector.

Preserve the encrypted bounded fallback.

Measure:

- Retrieval latency as authorized chunk counts increase.
- Memory usage.
- Decryption overhead.
- Concurrent synthetic retrieval behavior.
- Storage growth.
- Configured search limits.

Document practical limits of the current fallback.

Do not install pgvector through privileged system changes without approval.

Do not claim production-scale vector search.

Keep future pgvector integration as a documented infrastructure decision.

## 18. Future SOP/LOR context contract

Test the existing future-SOP evidence contract using synthetic student profiles.

Verify retrieval of:

- Academic background.
- Professional experience.
- Projects.
- Skills.
- Achievements.
- Study preferences.
- Selected programme.
- Relevant verified programme information.
- Student-provided motivations.

Distinguish confirmed facts from aspirations.

Ensure irrelevant identity and financial information is excluded.

Return bounded source-linked evidence.

Do not generate SOP or LOR content in this phase.

## 19. Future AI interview context contract

Test the existing future-interview evidence contract.

Use synthetic student resumes, academic records and programme preferences.

Verify topic-specific retrieval for:

- Educational background.
- Professional experience.
- Technical skills.
- Projects.
- Career objectives.
- Selected programme.
- Study motivation.
- Relevant destination guidance.

Test context reuse without repeated unnecessary retrieval.

Verify document version and authorization changes invalidate obsolete context.

Do not implement interview questions, voice, microphone, camera, scoring or interview sessions.

## 20. Actual end-to-end browser testing

Execute real synthetic student journeys using actual running services.

Cover:

1. Registration and authentication.
2. Student onboarding.
3. DOCX upload.
4. Real ClamAV scanning.
5. Native extraction.
6. Complete-text review.
7. Structured information review.
8. Scanned PDF upload.
9. OCR processing.
10. Evidence navigation.
11. Manual correction.
12. Explicit confirmation.
13. Profile reconciliation.
14. Synthetic indexing authorization.
15. Local embedding generation.
16. Hybrid retrieval.
17. Source citation verification.
18. Exact structured retrieval.
19. Document replacement.
20. Obsolete knowledge denial.
21. Document deletion.
22. Consent revocation.
23. University recommendation.
24. Visa assessment.
25. Missing-document checklist.
26. Expert support.
27. Session restoration.

Record actual results and distinguish live tests from mocks.

## 21. Document review UI acceptance

Inspect actual populated document review pages.

Verify:

- Complete extracted text.
- Search within extracted text.
- Search result navigation.
- Long paragraphs.
- Large tables.
- Hindi text.
- Structured fields.
- Original document preview.
- Source evidence.
- Loading states.
- Error states.
- Retry behavior.
- Correction controls.
- Confirmation controls.
- Disabled private-index messaging.

Test at:

- 360px.
- 390px.
- 430px.
- 768px.
- 1024px.
- 1280px.
- 1440px.
- 1920px.

Preserve Plus Jakarta Sans, approved navy/blue colours, white surfaces and shared design components.

Fix demonstrated usability issues without redesigning the entire application.

## 22. Failure and recovery testing

Verify behavior when:

- Primary OCR is unavailable.
- Secondary OCR is unavailable.
- Embedding worker is unavailable.
- Model initialization fails.
- Indexing fails.
- Worker restarts.
- Database connection fails.
- Document processing times out.
- A document is replaced during processing.
- Consent is revoked during retrieval.
- A document is deleted during indexing.

Normal document upload, review and confirmation must not depend on successful RAG indexing.

Do not weaken security to recover from failures.

## 23. Real owner-document acceptance

Prepare a simple private owner testing workflow for:

- Resume PDF.
- Resume DOCX.
- Class 10 marksheet.
- Class 12 marksheet.
- BCA marksheet.
- MCA marksheet.
- Degree certificate.
- Employment or internship certificate.
- Complex DOCX.
- Hindi-English mixed document.

Do not access existing private owner documents without explicit authorization.

Do not send owner documents externally.

Do not index owner documents.

Do not modify confirmed owner information automatically.

Provide a checklist and clear steps for the owner to compare original content against extracted results.

If authorized real documents are unavailable, complete all synthetic testing and mark real-document acceptance pending.

Do not fabricate real-document results.

## 24. Bug-fix protocol

For each reproducible defect:

1. Record the original behavior.
2. Identify the root cause.
3. Add a regression fixture.
4. Implement a minimal generalizable fix.
5. Verify the original defect.
6. Verify related document categories.
7. Re-run relevant regression suites.
8. Record remaining limitations.

Do not hardcode individual owner documents or sample values.

Do not repeatedly tune against the final held-out corpus.

If a held-out failure is used for development, reclassify that fixture and use a new independent acceptance specimen.

## 25. Complete regression testing

Run relevant backend, Python, database integration and frontend suites.

Preserve previous verified functionality:

- Authentication and sessions.
- Onboarding.
- Document vault.
- ClamAV.
- OCR.
- Review and confirmation.
- Profile reconciliation.
- Knowledge retrieval.
- University discovery.
- Visa preparation.
- Missing-document requests.
- Secure upload links.
- Expert support.
- Admin and consultant permissions.

Do not delete tests, weaken assertions or bypass legal consent requirements.

Report obsolete test failures separately with evidence.

## 26. External spending and data protection

No paid AI calls.

No external generation.

No paid embedding APIs.

No new external database services.

No private-document transmission.

No credential exposure.

No privileged infrastructure installation.

No production deployment.

Preserve existing AI usage ledgers and security policies.

## 27. Documentation and permanent context

Create or update:

- docs/planning/PHASE661_ACCEPTANCE.md
- docs/testing/INDEPENDENT_DOCUMENT_BENCHMARK.md
- docs/testing/INDEPENDENT_RETRIEVAL_BENCHMARK.md
- docs/testing/PHASE661_BUG_REGISTER.md
- docs/testing/OWNER_DOCUMENT_ACCEPTANCE.md
- docs/testing/PERFORMANCE_BASELINE.md
- docs/planning/PHASE7_HANDOFF.md

Reuse existing equivalent documentation where appropriate.

Update permanent project memory:

- CURRENT_CONTEXT.md
- PRODUCT_MEMORY.md
- DEVELOPMENT_STATUS.md
- ROADMAP.md
- PENDING_TASKS.md
- docs/INDEX.md
- Session history.
- Architecture decisions where applicable.
- Known issues and lessons.

Preserve historical benchmark results.

Clearly distinguish development, independent synthetic, real owner and production acceptance.

## 28. Final acceptance criteria

Phase 6.6.1 functional testing should establish:

- No critical regression in existing OCR functionality.
- Measured independent extraction quality.
- Measured independent retrieval quality.
- Correct source evidence.
- No unauthorized private-data retrieval.
- No obsolete document retrieval as current evidence.
- No unnecessary OCR or embedding execution.
- Verified future SOP and interview context contracts.
- Working existing student workflows.
- Documented performance limitations.
- Clear remaining owner acceptance steps.

Do not claim universal OCR accuracy, complete real-world RAG accuracy or production readiness.

Do not close unresolved acceptance gates merely because automated tests pass.

## 29. Final delivery

Commit and push verified changes to GitHub.

Leave required local services running.

Return:

1. Final GitHub commit.
2. Number of independently tested document specimens and layout families.
3. Extraction accuracy by format and category.
4. Complete-text accuracy.
5. Table-cell accuracy.
6. Numeric extraction accuracy.
7. Baseline versus final performance.
8. Independent retrieval benchmark results.
9. English, Hindi and Hinglish results.
10. Retrieval failure analysis.
11. Bugs discovered and fixed.
12. Security test results.
13. Actual browser journey results.
14. Backend, Python and frontend test results.
15. Remaining limitations.
16. Owner-document testing instructions.
17. Phase 7 integration readiness.
18. Updated documentation inventory.

Complete all safe automated work without unnecessary interruptions.

Request owner approval only for genuine external dependencies, sensitive document access, privileged infrastructure changes or decisions outside the approved scope.

Do not start Phase 7 or Phase 8.

Wait for explicit owner approval after final delivery.