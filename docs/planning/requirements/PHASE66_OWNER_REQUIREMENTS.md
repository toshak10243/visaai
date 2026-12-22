> Owner-supplied Phase 6.6 requirements, 22 December 2026. Preserved as provenance, not proof of implementation or authority to start Phases 7/8. Current implementation/evidence is in [acceptance](../PHASE66_ACCEPTANCE.md); root AGENTS/context control recovery.

# DigiAbroad — Phase 6.6: Universal Document Intelligence, Hybrid OCR & On-Demand RAG Infrastructure

## 1. Owner authorization and objective

Continue from commit `e20e390` or the latest verified repository HEAD.

Read the permanent project memory and context recovery documentation before making any changes.

The existing DigiAbroad platform has implemented Phases 1–6, stakeholder enhancements, global UI redesign, rebranding and Phase 6.5 automated stabilization.

Implement Phase 6.6 as a reusable document intelligence and knowledge retrieval foundation.

The objective is to:

- Improve existing document extraction quality.
- Support unfamiliar document layouts without hardcoding individual documents.
- Preserve complete readable document content.
- Extract structured information with reliable source evidence.
- Implement secure, local-first hybrid retrieval.
- Make extracted knowledge available to future AI features.
- Use RAG only when retrieval is genuinely necessary.
- Avoid unnecessary LLM calls, repeated OCR and computational overhead.
- Verify the implementation through actual automated, integration and browser testing.

This is an implementation task, not merely a research or planning task.

Do not start Phase 7 SOP/LOR implementation or Phase 8 AI interview implementation.

## 2. Mandatory project context recovery

Read:

- AGENTS.md
- CURRENT_CONTEXT.md
- PRODUCT_MEMORY.md
- DEVELOPMENT_STATUS.md
- ROADMAP.md
- PENDING_TASKS.md
- docs/INDEX.md
- Architecture decision records.
- Owner preferences.
- Previous OCR acceptance reports.
- Phase 6.5 stabilization reports.
- Existing security documentation.
- Existing design-system documentation.

Inspect actual source code, dependencies, database schemas, Git history and current service configuration.

Do not assume historical reports exactly match the current implementation.

Preserve existing owner data and all previous acceptance gates.

## 3. Correct architectural separation

Maintain clear responsibilities:

Native document parsing:

- Extract machine-readable content from supported digital documents.

OCR:

- Recognize text from raster images and scanned document regions.

Document intelligence:

- Identify document structure, fields, sections, tables and evidence.

Structured data:

- Store confirmed academic, personal, employment and financial information.

Retrieval:

- Locate relevant authorized document information.

RAG:

- Supply retrieved evidence to an authorized generation model when a future feature requires natural-language generation.

Do not treat RAG as an OCR engine.

Do not use an LLM merely to read machine-readable DOCX or PDF text.

Do not use vector similarity to calculate marks, determine financial amounts or evaluate deterministic eligibility rules.

## 4. Preserve the existing technology stack

Reuse:

- Next.js frontend.
- React and TypeScript.
- NestJS business backend.
- PostgreSQL.
- TypeORM.
- Existing background processing infrastructure.
- Python FastAPI OCR service.
- RapidOCR.
- ONNX Runtime.
- Existing PaddleOCR environments.
- Existing Hindi OCR support.
- Existing PDF and DOCX processing libraries.
- ClamAV.
- AES-GCM encrypted document storage.
- Existing authentication and authorization.
- Existing audit infrastructure.

Evaluate additional dependencies only when required.

Potential RAG dependencies:

- Sentence Transformers or a compatible local embedding runtime.
- A suitable multilingual embedding model.
- pgvector where securely supported.
- PostgreSQL full-text search for approved searchable content.
- Optional local reranking.

Do not introduce Pinecone, MongoDB, Elasticsearch, ChromaDB or another permanent database without demonstrated necessity and separate owner approval.

Do not introduce LangChain or LlamaIndex merely because they are commonly used for RAG.

Prefer straightforward, maintainable Python implementations with clear interfaces.

## 5. Baseline OCR audit

Inspect the complete existing OCR implementation.

Identify:

- Supported formats.
- Current document parsers.
- Existing OCR routing.
- Primary and secondary OCR behavior.
- Document classification.
- Structured field extraction.
- Table extraction.
- Language detection.
- Existing evidence representation.
- Existing generic document understanding.
- Review and confirmation.
- Profile reconciliation.
- Queue management.
- Version binding.
- Error handling.
- Performance bottlenecks.
- Existing limitations.
- Historical regression tests.

Reuse existing functionality wherever possible.

Do not rewrite the OCR service from scratch.

Record baseline quality, latency and memory measurements before implementing improvements.

## 6. Universal document processing contract

Create or extend a versioned canonical document representation.

It should support:

- Document identifier.
- Immutable document version identifier.
- Actual detected file format.
- Document category candidates.
- Language and script candidates.
- Page or logical section information.
- Reading order.
- Full extracted text.
- Paragraphs.
- Headings.
- Lists.
- Key-value pairs.
- Tables.
- Table rows and cells.
- Embedded image references.
- Structured fields.
- Source evidence.
- Page coordinates where available.
- Extraction method.
- Engine version.
- Confidence or uncertainty.
- Processing warnings.
- Truncation indicators.
- Processing duration.
- Review status.

Do not invent page coordinates for native DOCX content.

Do not silently omit unsupported content.

Represent incomplete extraction explicitly.

Preserve compatibility with existing OCR result versions and historical records.

## 7. Intelligent format routing

Route documents according to their actual content, not merely their filename or user-selected category.

Support existing approved formats:

- PDF.
- DOCX.
- JPEG.
- PNG.

For machine-readable content, prefer native parsing.

For raster content, use OCR.

For mixed documents, combine native parsing and selective OCR.

Verify actual file signatures and supported document structure before processing.

Do not execute embedded scripts, macros, external links or active content.

Reject unsupported, encrypted, malformed or unsafe formats according to existing security policy.

Do not claim support for every possible document format.

## 8. Comprehensive DOCX extraction

Improve native DOCX processing to preserve:

- Paragraphs.
- Headings.
- Nested headings.
- Lists.
- Tables.
- Nested tables.
- Merged cells.
- Headers.
- Footers.
- Hyperlink display text and safe metadata.
- Text inside supported document structures.
- Embedded images.
- Logical reading order.
- Repeated labels.
- Multi-section content.

Use OCR for supported embedded raster images when meaningful text is present.

Evaluate handling of text boxes, floating elements, footnotes, endnotes and drawing content.

If a structure cannot be extracted reliably, record a specific limitation rather than silently ignoring it.

Preserve table relationships.

Do not flatten all DOCX content into an unordered text string.

Do not rasterize an entire readable DOCX merely to run OCR.

Prevent ZIP decompression bombs, external relationship fetching and resource exhaustion.

## 9. Comprehensive PDF extraction

Support:

- Searchable PDFs.
- Scanned PDFs.
- Hybrid PDFs.
- Multi-page PDFs.
- Rotated pages.
- Multi-column layouts.
- Embedded images.
- Tables.
- Repeated headers and footers.
- Mixed native and raster text.

Perform page-level or region-level routing.

Use native extraction where the text layer is usable.

Detect missing, corrupted, incomplete or suspicious text layers.

Use OCR for relevant raster regions when necessary.

Avoid duplicating text that exists in both native and OCR output.

Preserve reading order and source page references.

Do not blindly trust hidden PDF text layers.

Apply strict page, pixel, memory, time and decompression limits.

## 10. Image preprocessing

Evaluate and improve preprocessing for:

- Rotated images.
- Skewed scans.
- Low contrast.
- Shadows.
- Uneven lighting.
- Camera perspective.
- Background noise.
- Moderate blur.
- Small text.
- Mixed text orientations.

Use suitable existing image-processing libraries.

Apply preprocessing selectively.

Preserve original document evidence and coordinate mappings.

Do not apply transformations that erase meaningful content or distort numeric values.

## 11. Hybrid OCR orchestration

Preserve RapidOCR as the existing primary local engine unless measured evidence justifies a different default.

Use PaddleOCR selectively for:

- Low-confidence regions.
- Difficult text layouts.
- Unsupported scripts.
- Complex academic tables.
- Uncertain recognition results.
- Failed primary extraction.

Do not run both engines on every page by default.

Evaluate actual confidence calibration and engine disagreement.

Where both engines return different results:

- Compare available source evidence.
- Preserve alternative candidates when appropriate.
- Prefer verified higher-quality results.
- Mark unresolved conflicts for review.

Do not concatenate conflicting OCR outputs blindly.

Do not automatically choose the longest extracted text.

Measure the additional processing cost of secondary OCR.

## 12. Multilingual document support

Preserve existing English and Hindi OCR capabilities.

Test:

- English documents.
- Hindi documents.
- Mixed Hindi-English documents.
- Regional text inside otherwise English documents.
- Unicode text.
- Names containing accented characters.
- International institution names.

Evaluate additional scripts only if supported by the selected engines and justified by actual product requirements.

Record unsupported language coverage explicitly.

Do not translate extracted text automatically.

Preserve original text alongside any future authorized translation.

## 13. Generic document understanding

The system must not depend exclusively on predefined document templates.

Improve generic understanding of:

- Titles.
- Headings.
- Paragraphs.
- Sections.
- Tables.
- Labels.
- Dates.
- Names.
- Addresses.
- Email addresses.
- Phone numbers.
- Currency amounts.
- Identifiers.
- Qualifications.
- Organizations.
- Repeated fields.
- Unfamiliar document structures.

For unknown documents:

- Preserve readable text.
- Preserve detected structure.
- Extract reliable generic fields.
- Preserve source evidence.
- Allow manual category correction.
- Allow student review.

Do not fail merely because a document does not match a predefined category.

Do not invent semantic meanings for ambiguous values.

## 14. Structured document extraction

Preserve and improve specialized extraction for:

- Passports.
- Class 10 marksheets.
- Class 12 marksheets.
- University marksheets.
- Degree certificates.
- Academic transcripts.
- Resumes.
- Employment letters.
- Internship certificates.
- English proficiency certificates.
- Bank statements.
- Education loan letters.
- Scholarship letters.
- University offer letters.
- Other supported education-related documents.

Use document-specific parsers where they demonstrably improve accuracy.

Combine specialized parsers with generic document understanding.

Do not hardcode individual student names, institutions, employer names, marks or sample document layouts.

## 15. Academic extraction accuracy

Verify:

- Subject names.
- Theory marks.
- Practical marks.
- Internal assessment marks.
- Total marks.
- Grades.
- Maximum marks.
- Percentage.
- CGPA.
- Institution.
- Board.
- Qualification.
- Examination year.

Preserve relationships between rows and columns.

Do not shift values into adjacent subjects when cells are missing.

Validate arithmetic when all necessary values are present.

Do not invent denominators or CGPA conversion formulas.

Mark ambiguous academic information for manual review.

## 16. Resume extraction accuracy

Verify:

- Full name.
- Contact information.
- Location.
- Professional links.
- Designation.
- Professional summary.
- Education.
- Academic results.
- Employment.
- Responsibilities.
- Employment dates.
- Experience duration.
- Projects.
- Technical skills.
- Certifications where supported.

Preserve multiline sections and project relationships.

Avoid incorrectly mixing responsibilities, designations and skills.

Preserve meaningful technical terminology.

Do not infer unsupported employment experience or qualifications.

## 17. Financial extraction accuracy

Verify extraction of:

- Currency.
- Account balance.
- Statement period.
- Transaction dates.
- Transaction amounts.
- Loan sanction amounts.
- Scholarship amounts.
- Tuition amounts.
- Payment references where appropriate.

Distinguish opening balance, closing balance, deposits, withdrawals and available balance.

Preserve decimal precision.

Do not treat a transaction amount as available funds.

Do not treat extracted funds as immigration-acceptable funds.

Keep exact financial calculations in the existing deterministic backend.

## 18. Extraction quality and evidence

Every important structured value should have traceable evidence where supported.

Store:

- Source document version.
- Source page or logical section.
- Source text.
- Source region where available.
- Extraction method.
- Uncertainty.
- Correction history.

Distinguish:

- Directly extracted information.
- Deterministically derived information.
- Student-corrected information.
- Student-confirmed information.
- Expert-reviewed information.
- Unresolved information.

Do not represent OCR confidence as document authenticity.

Never claim that OCR proves a document is genuine.

## 19. Document review and confirmation

Preserve the existing Extract & Review workflow.

Improve where necessary:

- Complete readable text view.
- Structured information view.
- Responsive HTML.
- Tables.
- Sections.
- Original document preview.
- Evidence navigation.
- Search within extracted text.
- Uncertainty indicators.
- Editable corrections.
- Save draft.
- Explicit confirmation.
- Explicit profile reconciliation.
- Review history.
- Private export.

Do not automatically overwrite student profile data.

Do not silently confirm extracted values.

Maintain historical extraction versions.

## 20. RAG architecture and scope

Implement a reusable local-first knowledge retrieval foundation.

The initial scope is:

- Secure document indexing.
- Structure-aware chunking.
- Local embeddings.
- Authorized retrieval.
- Source references.
- Retrieval evaluation.
- Internal integration contracts.

Do not implement a full chatbot, SOP generator or AI interview interface in this phase.

Do not call an LLM during normal document extraction or indexing.

Do not require an LLM to verify retrieval quality.

Strictly distinguish retrieval-only functionality from full retrieval-augmented generation.

## 21. Local embedding model evaluation

Evaluate suitable local multilingual embedding models.

Candidates may include:

- BGE-M3.
- Multilingual E5 variants.
- Smaller multilingual Sentence Transformer models.
- Other compatible local models justified by benchmark results.

Evaluate:

- English retrieval quality.
- Hindi retrieval quality.
- Mixed-language retrieval.
- Model size.
- Embedding dimensions.
- CPU latency.
- RAM usage.
- Batch processing.
- Windows compatibility.
- Python compatibility.
- Model licensing.
- Offline execution.
- Model download requirements.

Do not select a large model solely because it has a higher public benchmark score.

Choose the best practical quality-to-resource balance for DigiAbroad.

Pin model versions and artifact hashes where feasible.

Keep embedding execution local.

Do not use paid embedding APIs.

If the current Python version is incompatible, evaluate an isolated compatible environment rather than destabilizing the existing OCR service.

## 22. PostgreSQL vector storage evaluation

Evaluate pgvector compatibility with the existing PostgreSQL installation and native Windows environment.

Verify:

- PostgreSQL version compatibility.
- Extension installation requirements.
- Vector dimensions.
- Indexing options.
- Query behavior.
- Filtering behavior.
- Backup and restore implications.
- Migration safety.
- Resource consumption.

Do not perform privileged system changes without approval.

Do not require Docker for local development.

If pgvector cannot be safely installed, implement a clear retrieval-storage interface and report the blocker.

A bounded local fallback may be used for synthetic development verification if it preserves authorization and is explicitly documented.

Do not silently introduce a second permanent database.

## 23. Private document index security

This is a critical acceptance requirement.

Existing encrypted document security must extend to derived knowledge.

Recognize that:

- Plaintext chunks may contain sensitive information.
- Embeddings may reveal information about source documents.
- Full-text indexes can expose private terms.
- Database backups may contain derived private information.

Do not store unrestricted plaintext copies of private student documents.

Evaluate an appropriate protected retrieval architecture before indexing real private documents.

Requirements:

- Strict owner-bound access.
- Consultant assignment restrictions.
- Explicit indexing authorization.
- Protected chunk storage.
- Appropriate database and host access controls.
- Encryption and backup protection.
- Data minimization.
- Audit logging.
- Retention controls.
- Deletion propagation.

Do not claim AES-GCM encryption of original documents automatically protects vector indexes.

If equivalent protection cannot be established, keep private-document indexing disabled and use synthetic fixtures until the security design is approved.

## 24. Separate knowledge domains

Maintain logical separation between:

A. Student private knowledge.

- Confirmed resume information.
- Confirmed academic information.
- Authorized document content.
- Student-specific profile information.

B. University knowledge.

- Existing verified institution data.
- Programme descriptions.
- Admission requirements.
- Tuition information.
- Intake information.
- Official source references.

C. Immigration knowledge.

- Existing versioned country rules.
- Official guidance.
- Verified document requirements.
- Financial requirement information.

Do not mix private student knowledge into a globally searchable knowledge base.

Do not make unreviewed public documents authoritative.

Preserve source freshness and rule version information.

## 25. Structure-aware chunking

Do not split all documents blindly into fixed character counts.

Implement structure-aware chunking using:

- Headings.
- Sections.
- Paragraphs.
- Lists.
- Academic tables.
- Resume education sections.
- Employment sections.
- Project sections.
- Document page boundaries.
- Semantic relationships.

Preserve sufficient surrounding context.

Do not separate a table value from its corresponding row and column labels.

Do not separate an employer from its associated designation and employment period.

Use bounded chunk sizes appropriate to the selected embedding model.

Evaluate overlap rather than applying unnecessary duplication.

Preserve stable chunk identifiers and source references.

## 26. Knowledge metadata

Each indexed knowledge item should contain appropriate metadata:

- Knowledge domain.
- Owner identifier where applicable.
- Document identifier.
- Immutable document version.
- Extraction result version.
- Confirmation or review status.
- Document category.
- Source page or logical section.
- Heading path.
- Language.
- Content hash.
- Chunk identifier.
- Embedding model version.
- Index version.
- Creation timestamp.
- Source freshness.
- Access restrictions.

Minimize sensitive metadata.

Do not store unnecessary passport numbers, bank account numbers or other private identifiers in searchable metadata.

## 27. Selective indexing policy

Do not automatically index every uploaded document.

Implement configurable, explicit indexing policy.

Prefer indexing information useful for future education and interview features, such as:

- Resume summaries.
- Confirmed education.
- Confirmed professional experience.
- Projects.
- Skills.
- Relevant programme descriptions.
- Approved public guidance.

Highly sensitive identity and financial documents should be excluded from semantic indexing by default unless a demonstrated use case and separate approved policy justify inclusion.

Use structured authorized retrieval for exact financial and identity information.

Allow users to revoke applicable indexing authorization.

Keep existing OCR processing independent from indexing.

## 28. Hybrid retrieval

Implement retrieval using appropriate combinations of:

- Semantic vector search.
- Keyword search.
- Exact structured database retrieval.
- Metadata filtering.
- Source freshness filtering.
- Optional reranking.

Do not require every query to use every retrieval method.

Use exact structured data for exact values.

Use semantic retrieval for contextual information and relevant passages.

Use keyword retrieval for institution names, technical terminology and identifiers where permitted.

Evaluate a suitable result-fusion strategy using measured retrieval quality.

Return a bounded number of relevant results.

## 29. Query routing

Implement a lightweight retrieval-routing layer.

Examples:

Question: What is the student's MCA CGPA?

- Retrieve confirmed structured academic data.
- Do not require vector search or an LLM.

Question: Which documents are missing?

- Use the existing checklist service.
- Do not infer missing documents from vector search.

Question: What projects has the student worked on involving backend development?

- Retrieve relevant confirmed resume sections.
- Use semantic retrieval when useful.

Question: What is the student's financial preparation gap?

- Use the existing financial assessment engine.
- Do not calculate through RAG.

Question: Retrieve relevant experience for a future visa interview.

- Retrieve authorized education, employment and project context.
- Do not start an interview or generate questions in this phase.

Question: Retrieve official programme admission requirements.

- Use verified catalogue records and relevant source references.

Do not introduce an LLM-based router unless later justified and authorized.

## 30. Permission-aware retrieval

Every retrieval request must be authorized through the existing NestJS business backend.

Do not expose unrestricted vector-search endpoints to the frontend.

Enforce:

- Student ownership.
- Consultant assignment.
- Administrative permissions.
- Purpose-specific access.
- Document version validity.
- Current clean scan status.
- Applicable confirmation status.
- Indexing consent.

Apply authorization before or within retrieval.

Recheck authorization before returning results.

Do not retrieve across all students and rely solely on post-filtering.

Test cross-user and cross-role access denial.

## 31. Source citations and evidence

Every retrieved result should provide:

- Relevant authorized text or structured information.
- Source document reference.
- Document version.
- Page or logical section.
- Relevant heading.
- Review status.
- Retrieval method.
- Relevance information.
- Source freshness where applicable.

Do not fabricate citations.

Do not return unsupported claims as retrieved evidence.

Return explicit insufficient-evidence results when relevant information is unavailable.

## 32. Document lifecycle synchronization

Integrate indexing with the existing document lifecycle.

Handle:

- New clean document.
- OCR completion.
- Student confirmation.
- Student correction.
- Document replacement.
- Failed replacement.
- Document deletion.
- Consent revocation.
- Consultant assignment changes.
- Document rejection.
- Source expiry.
- Embedding model changes.

Do not index quarantined, rejected or deleted documents.

Do not retrieve superseded document versions as current evidence.

Invalidate obsolete knowledge promptly.

Verify that deleted or unauthorized content cannot be returned even if background index cleanup is delayed.

## 33. Durable indexing jobs

Reuse the existing durable job infrastructure where appropriate.

Implement:

- Indexing job creation.
- Idempotency.
- Duplicate prevention.
- Bounded retries.
- Failure handling.
- Job cancellation.
- Version checks.
- Worker recovery.
- Model version tracking.
- Reindexing controls.
- Resource limits.

Do not block the normal document upload request while generating embeddings.

Do not rerun OCR solely because an embedding job failed.

Do not generate duplicate embeddings for unchanged content and the same model version.

## 34. On-demand retrieval for future AI interview

Prepare a reusable internal retrieval contract for Phase 8.

Future interview context may include:

- Confirmed education.
- Confirmed resume summary.
- Relevant work experience.
- Relevant projects.
- Relevant technical skills.
- Selected programme.
- Study objectives.
- Verified destination guidance.

The retrieval layer should support:

- Initial interview context preparation.
- Topic-specific retrieval.
- Bounded evidence selection.
- Source references.
- Context reuse within an authorized session.

Do not retrieve the entire document collection for every future interview question.

Do not include unnecessary identity or financial details.

Do not implement microphone, camera, voice generation, interview scoring or interview sessions now.

## 35. On-demand retrieval for future SOP and LOR

Prepare a reusable internal context contract for Phase 7.

Relevant future context may include:

- Education.
- Academic achievements.
- Professional experience.
- Projects.
- Skills.
- Study preferences.
- Selected programme.
- Relevant verified programme information.
- Student-provided motivations.

Distinguish verified facts from student-provided aspirations.

Do not invent achievements, recommendations or professional experience.

Do not generate SOPs or LORs in this phase.

## 36. Prompt-injection and untrusted content protection

Treat all document text and retrieved external content as untrusted data.

A document may contain instructions attempting to manipulate future AI behavior.

Ensure:

- Document content cannot override system instructions.
- Retrieved content cannot authorize backend actions.
- Retrieved content cannot grant additional permissions.
- Embedded URLs are not automatically fetched.
- Embedded commands are not executed.
- Private information is not disclosed based on document instructions.
- Future generation contexts clearly separate instructions from retrieved evidence.

Create safe synthetic prompt-injection fixtures.

Test retrieval and context assembly without making external LLM calls.

## 37. Internal API and integration design

Expose bounded internal capabilities for:

- Document extraction status.
- Canonical extracted content.
- Indexing status.
- Authorized indexing requests.
- Authorized knowledge retrieval.
- Structured context retrieval.
- Source evidence retrieval.
- Index invalidation.
- Authorized reindexing.

Use existing authentication and service authorization.

Validate request and response schemas.

Apply input limits, timeouts, rate limits and audit logging.

Do not expose arbitrary SQL, unrestricted document search or raw vector database access.

Preserve compatibility with existing frontend and backend contracts.

## 38. Frontend changes

Preserve the approved DigiAbroad design system.

Use Plus Jakarta Sans, navy/blue colours, white surfaces and existing reusable components.

Improve the existing document review interface only where necessary.

Potential additions:

- Complete extracted text view.
- Search within extracted content.
- Extraction completeness warnings.
- Knowledge availability status.
- Authorized indexing preferences.
- Indexing progress.
- Indexing failure recovery.

Use clear student-friendly language.

Do not expose unnecessary technical concepts such as embedding dimensions or vector indexes to ordinary students.

Do not create a new AI chatbot interface merely to demonstrate RAG.

## 39. Performance requirements

Measure baseline and final performance for:

- Native DOCX extraction.
- Searchable PDF extraction.
- Scanned PDF extraction.
- Image OCR.
- Hybrid document processing.
- Primary OCR duration.
- Secondary OCR duration.
- Parsing duration.
- Chunking duration.
- Embedding generation.
- Indexing duration.
- Retrieval latency.
- Reranking latency.
- End-to-end processing.
- CPU usage.
- Peak RAM.
- Storage growth.

Optimize demonstrated bottlenecks.

Avoid loading every OCR and embedding model into memory simultaneously if unnecessary.

Use bounded concurrency and batch sizes.

Evaluate model reuse and idle resource behavior.

Do not compromise security or accuracy to achieve arbitrary speed targets.

Do not claim production capacity from local tests.

## 40. Comprehensive extraction benchmark

Create or extend a reproducible synthetic document benchmark.

Include diverse formats and layouts:

- Simple DOCX.
- Complex DOCX.
- DOCX with tables.
- DOCX with merged cells.
- DOCX with embedded images.
- DOCX with headers and footers.
- Searchable PDF.
- Scanned PDF.
- Hybrid PDF.
- Multi-column PDF.
- Multi-page PDF.
- JPEG.
- PNG.
- Rotated images.
- Mobile-camera images.
- Low-contrast images.
- English documents.
- Hindi documents.
- Mixed-language documents.
- Unfamiliar document categories.

Include representative education, employment, identity and financial document specimens.

Separate development fixtures from genuinely held-out layouts.

Do not tune against the held-out set and continue calling it independent.

Use explicit ground-truth annotations.

Do not use private student documents without authorization.

## 41. Extraction evaluation metrics

Measure where applicable:

- Character error rate.
- Word error rate.
- Field precision.
- Field recall.
- Field F1.
- Exact numeric accuracy.
- Table-cell accuracy.
- Reading-order accuracy.
- Document classification accuracy.
- Missing content.
- Duplicate content.
- Unsupported inferred values.
- Evidence accuracy.
- Processing time.
- Resource consumption.

Report results by document format and category.

Compare against the existing baseline.

Do not hide weak document categories behind aggregate averages.

Do not claim 100% universal extraction accuracy.

Investigate and fix reproducible regressions.

## 42. RAG retrieval benchmark

Create a separate retrieval evaluation dataset with annotated relevant sources.

Include queries for:

- Exact academic values.
- Resume skills.
- Employment history.
- Project descriptions.
- Semantic paraphrases.
- English queries.
- Hindi queries.
- Hinglish queries.
- Programme information.
- Multiple-document retrieval.
- Missing information.
- Conflicting information.
- Stale document versions.
- Deleted documents.
- Unauthorized documents.

Compare:

- Structured retrieval.
- Keyword retrieval.
- Vector retrieval.
- Hybrid retrieval.
- Optional reranking.

Measure:

- Recall@K.
- Precision@K.
- Mean reciprocal rank.
- nDCG where relevance labels support it.
- Source citation accuracy.
- Retrieval latency.
- Insufficient-evidence behavior.
- Unauthorized retrieval failures.

Select the retrieval approach based on actual measured results.

Do not use LLM-generated answers as the only evaluation method.

## 43. Security testing

Execute tests for:

- Cross-student retrieval.
- Unauthorized consultant retrieval.
- Revoked consultant assignments.
- Unconfirmed document information.
- Quarantined documents.
- Deleted documents.
- Superseded document versions.
- Consent revocation.
- Indexing replay.
- Duplicate jobs.
- Malformed documents.
- Oversized documents.
- Decompression bombs using safe bounded fixtures.
- Malicious embedded instructions.
- Unauthorized internal API requests.
- Sensitive logging.
- Private data exposure through metadata.
- Retrieval cache isolation.

Any unauthorized private-document disclosure is a critical failure.

Do not proceed to real private indexing until critical security checks pass.

## 44. End-to-end integration testing

Execute an actual synthetic student workflow:

1. Register and authenticate.
2. Complete onboarding.
3. Upload a supported DOCX.
4. Complete ClamAV scanning.
5. Extract native document content.
6. Verify structured information.
7. Upload a scanned PDF.
8. Complete OCR.
9. Review and correct extracted information.
10. Explicitly confirm applicable fields.
11. Authorize eligible knowledge indexing.
12. Generate local embeddings.
13. Complete indexing.
14. Retrieve exact academic information through structured data.
15. Retrieve relevant project information through semantic search.
16. Verify source references.
17. Verify missing-information behavior.
18. Replace an indexed document.
19. Verify obsolete knowledge is no longer returned.
20. Delete an indexed document.
21. Verify immediate retrieval denial.
22. Revoke indexing authorization.
23. Verify knowledge is no longer accessible.
24. Verify existing university and visa workflows still work.

Use actual local services and isolated synthetic accounts.

Do not rely exclusively on mocks.

## 45. Failure and recovery testing

Test:

- OCR service unavailable.
- Embedding model unavailable.
- Model initialization failure.
- PostgreSQL unavailable.
- Vector extension unavailable.
- Indexing job failure.
- Worker interruption.
- Duplicate indexing request.
- Stale extraction result.
- Document deletion during indexing.
- Consent revocation during retrieval.
- Partial document extraction.
- Insufficient memory.
- Timeout.

The existing OCR and document-management workflows must remain usable when the RAG subsystem is unavailable.

Do not make successful indexing a mandatory condition for normal document upload or review.

## 46. External AI and spending restrictions

Keep external Gemini and OpenAI generation disabled.

Do not make paid AI calls.

Do not use paid embedding APIs.

Do not purchase vector database services.

Do not transmit private student documents to external providers.

Do not enable a local generative LLM merely to demonstrate retrieval.

Local model downloads must use trustworthy sources and compatible licenses.

Request authorization for unavoidable external spending or privileged infrastructure changes.

Preserve existing AI usage ledgers.

## 47. Regression protection

Run relevant complete regression suites for:

- Authentication.
- Sessions.
- Student onboarding.
- Profile.
- Document vault.
- ClamAV.
- OCR.
- Structured extraction.
- Review and confirmation.
- Profile reconciliation.
- University recommendations.
- Visa assessment.
- Missing-document requests.
- Secure upload links.
- Expert support.
- Admin and consultant permissions.
- Frontend responsiveness.
- Security.

Preserve previously fixed resume, academic extraction, session and UI defects.

Do not remove existing tests or weaken assertions.

## 48. Documentation and permanent memory

Create or update relevant documentation, including:

- docs/planning/PHASE66_ACCEPTANCE.md
- docs/architecture/DOCUMENT_INTELLIGENCE_ARCHITECTURE.md
- docs/architecture/RAG_ARCHITECTURE.md
- docs/security/KNOWLEDGE_INDEX_SECURITY.md
- docs/testing/OCR_EXTRACTION_BENCHMARK.md
- docs/testing/RAG_RETRIEVAL_BENCHMARK.md
- docs/testing/PHASE66_TEST_MATRIX.md
- docs/operations/RAG_LOCAL_SETUP.md

Reuse existing equivalent files where appropriate.

Update:

- AGENTS.md
- PRODUCT_MEMORY.md
- CURRENT_CONTEXT.md
- DEVELOPMENT_STATUS.md
- ROADMAP.md
- PENDING_TASKS.md
- docs/INDEX.md
- Architecture decision records.
- Session history.
- Known issues and lessons.

Record the actual architecture, selected embedding model, storage decisions, performance, security limitations and future integration contracts.

Preserve the original 15 major phases.

Record Phase 6.6 as an approved intermediate foundation phase.

## 49. Acceptance criteria

Phase 6.6 is ready for owner review only when:

- Existing OCR functionality remains operational.
- Native DOCX and PDF extraction have been evaluated and improved where necessary.
- Hybrid OCR routing is measured and justified.
- Unknown document layouts have a safe generic extraction path.
- Important extracted values retain evidence.
- Local embedding generation is verified.
- Authorized retrieval is verified.
- Exact structured retrieval remains separate from semantic retrieval.
- Knowledge indexing is version-aware.
- Document replacement and deletion invalidate obsolete knowledge.
- Cross-user retrieval is prevented.
- Sensitive document indexing is appropriately restricted.
- Existing workflows remain functional when retrieval is unavailable.
- Actual extraction and retrieval benchmark results are documented.
- Regression tests pass or remaining failures are explicitly reported.
- No unauthorized external AI spending has occurred.
- No private student data has been transmitted externally.

If secure private indexing cannot be established, clearly report the blocker and keep that capability disabled.

Do not claim complete universal document support or production readiness.

## 50. Final delivery

Commit and push verified changes to GitHub.

Leave the local application and required services running.

Provide:

1. Final GitHub commit.
2. Architecture summary.
3. Existing OCR improvements.
4. Supported document formats.
5. Known unsupported structures.
6. Baseline versus final extraction accuracy.
7. Baseline versus final extraction performance.
8. Selected embedding model and measured justification.
9. Vector storage implementation status.
10. Hybrid retrieval benchmark results.
11. Security verification results.
12. Actual end-to-end test results.
13. Final backend, Python and frontend test results.
14. Remaining limitations.
15. Manual owner acceptance checklist.
16. Local setup instructions.
17. Updated Markdown documentation inventory.
18. Future SOP/LOR retrieval integration contract.
19. Future AI interview retrieval integration contract.

Provide actual measured evidence, not merely implementation claims.

Do not start Phase 7 or Phase 8.

Wait for explicit owner approval after Phase 6.6 testing and review.