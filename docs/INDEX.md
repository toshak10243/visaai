# DigiAbroad documentation index

## Current Phase6.6.5 - 25 December 2026

- [Acceptance and owner actions](planning/PHASE665_ACCEPTANCE.md).
- [Failure audit](testing/PHASE665_FAILURE_AUDIT.md), [multilingual evaluation](testing/MULTILINGUAL_RAG_FINAL_EVALUATION.md).
- [OCR](testing/FINAL_OCR_ACCURACY_REPORT.md), [tables](testing/FINAL_TABLE_RECONSTRUCTION_REPORT.md), [evidence](testing/FINAL_RAG_EVIDENCE_REPORT.md), [private owner workflow](testing/OWNER_DOCUMENT_ACCEPTANCE.md).
- [Phase7handoff - unauthorized](planning/PHASE7_HANDOFF.md). Historical reports and all deferred gates remain preserved.

## Phase 6.6.4 delivery / open accuracy gates

- [Acceptance and remaining work](planning/PHASE664_ACCEPTANCE.md)
- [Complete root-cause audit](testing/PHASE664_FAILURE_AUDIT.md) and [all after outcomes](testing/results/phase664-regression-summary.json)
- [Local document model comparison](testing/LOCAL_DOCUMENT_MODEL_COMPARISON.md)
- [Table model comparison](testing/TABLE_MODEL_COMPARISON.md)
- [Multilingual retrieval](testing/MULTILINGUAL_RETRIEVAL_COMPARISON.md)
- [Evidence entailment](testing/EVIDENCE_ENTAILMENT_EVALUATION.md)
- [New frozen document results](testing/results/phase664-new-document-summary.json)

No final accuracy/production acceptance or Phase7/8 start. Historical reports below remain unchanged evidence for their own scope.

## Phase 6.6.3 current evidence

- [Acceptance](planning/PHASE663_ACCEPTANCE.md) and [complete failure register](testing/PHASE663_BUG_REGISTER.md).
- [OCR accuracy](testing/FINAL_OCR_ACCURACY_REPORT.md), [table reconstruction](testing/FINAL_TABLE_RECONSTRUCTION_REPORT.md).
- [RAG evidence](testing/FINAL_RAG_EVIDENCE_REPORT.md), [false acceptance analysis](testing/RETRIEVAL_FALSE_ACCEPTANCE_ANALYSIS.md).
- [Controlled performance](testing/CONTROLLED_PERFORMANCE_REPORT.md), [owner acceptance](testing/OWNER_DOCUMENT_ACCEPTANCE.md), [Phase7 handoff](planning/PHASE7_HANDOFF.md).
- [Before](testing/results/phase663-failure-audit-before.json) / [after](testing/results/phase663-failure-audit-after.json) audit, frozen [OCR](testing/results/phase663-heldout-manifest.json) / [retrieval](testing/results/phase663-retrieval-manifest.json) manifests, [runtime](testing/results/phase663-runtime.json).

Historical reports remain unchanged; final accuracy/owner/production acceptance and Phase7/8 authorization remain open.


Updated 22 December 2026: **130 first-party Markdown files**. Recover through [AGENTS](../AGENTS.md), [current context](../CURRENT_CONTEXT.md) and [Phase 6.6.2 acceptance](planning/PHASE662_ACCEPTANCE.md). Historical evidence is preserved, not current production approval. JSON/CSV/code/assets require the repository; private artifacts and dependencies are excluded from the sanitized Markdown ZIP.

Latest: [document benchmark](testing/FINAL_DOCUMENT_QUALITY_BENCHMARK.md), [retrieval benchmark](testing/FINAL_RETRIEVAL_QUALITY_BENCHMARK.md), [defect register](testing/PHASE662_BUG_REGISTER.md). Quality targets remain partly unmet. Phase7/8 are not authorized; real indexing/external generation remain disabled.

## Markdown inventory

### backend

- [backend/README.md](../backend/README.md)

### docs

- [docs/INDEX.md](INDEX.md)

### docs/architecture

- [docs/architecture/DATABASE_INDEXING.md](architecture/DATABASE_INDEXING.md)
- [docs/architecture/DESIGN_SYSTEM.md](architecture/DESIGN_SYSTEM.md)
- [docs/architecture/DOCUMENT_CLASSIFICATION.md](architecture/DOCUMENT_CLASSIFICATION.md)
- [docs/architecture/DOCUMENT_ENCRYPTION.md](architecture/DOCUMENT_ENCRYPTION.md)
- [docs/architecture/DOCUMENT_EXTRACTION_SCHEMAS.md](architecture/DOCUMENT_EXTRACTION_SCHEMAS.md)
- [docs/architecture/DOCUMENT_INTELLIGENCE_ARCHITECTURE.md](architecture/DOCUMENT_INTELLIGENCE_ARCHITECTURE.md)
- [docs/architecture/DOCUMENT_MANAGEMENT.md](architecture/DOCUMENT_MANAGEMENT.md)
- [docs/architecture/DOCUMENT_PROCESSING_QUEUE.md](architecture/DOCUMENT_PROCESSING_QUEUE.md)
- [docs/architecture/OCR_ARCHITECTURE.md](architecture/OCR_ARCHITECTURE.md)
- [docs/architecture/OCR_JOB_PROCESSING.md](architecture/OCR_JOB_PROCESSING.md)
- [docs/architecture/PROFILE_RECONCILIATION.md](architecture/PROFILE_RECONCILIATION.md)
- [docs/architecture/RAG_ARCHITECTURE.md](architecture/RAG_ARCHITECTURE.md)
- [docs/architecture/SCALABILITY.md](architecture/SCALABILITY.md)
- [docs/architecture/SECURE_STORAGE.md](architecture/SECURE_STORAGE.md)
- [docs/architecture/STUDENT_PROFILE.md](architecture/STUDENT_PROFILE.md)

### docs/catalogue

- [docs/catalogue/README.md](catalogue/README.md)
- [docs/catalogue/RESEARCH_BACKLOG.md](catalogue/RESEARCH_BACKLOG.md)

### docs/design

- [docs/design/DESIGN_SYSTEM.md](design/DESIGN_SYSTEM.md)
- [docs/design/DIGIABROAD_DOMAIN_CHECKLIST.md](design/DIGIABROAD_DOMAIN_CHECKLIST.md)
- [docs/design/SCREENSHOT_REFERENCES.md](design/SCREENSHOT_REFERENCES.md)
- [docs/design/UI_COMPONENT_GUIDELINES.md](design/UI_COMPONENT_GUIDELINES.md)

### docs/memory

- [docs/memory/ARCHITECTURE_DECISIONS.md](memory/ARCHITECTURE_DECISIONS.md)
- [docs/memory/KNOWN_ISSUES_AND_LESSONS.md](memory/KNOWN_ISSUES_AND_LESSONS.md)
- [docs/memory/OWNER_PREFERENCES.md](memory/OWNER_PREFERENCES.md)
- [docs/memory/SESSION_HISTORY.md](memory/SESSION_HISTORY.md)

### docs/operations

- [docs/operations/OCR_LOCAL_SETUP.md](operations/OCR_LOCAL_SETUP.md)
- [docs/operations/OCR_OWNER_ACCEPTANCE.md](operations/OCR_OWNER_ACCEPTANCE.md)
- [docs/operations/OCR_PHASE41_SETUP.md](operations/OCR_PHASE41_SETUP.md)
- [docs/operations/OCR_PHASE42_GEMINI_SETUP.md](operations/OCR_PHASE42_GEMINI_SETUP.md)
- [docs/operations/OCR_TROUBLESHOOTING.md](operations/OCR_TROUBLESHOOTING.md)
- [docs/operations/RAG_LOCAL_SETUP.md](operations/RAG_LOCAL_SETUP.md)

### docs/planning

- [docs/planning/ABROAD_OS_MASTER_BLUEPRINT.md](planning/ABROAD_OS_MASTER_BLUEPRINT.md)
- [docs/planning/AI_MOCK_INTERVIEW.md](planning/AI_MOCK_INTERVIEW.md)
- [docs/planning/AUTH_ENVIRONMENT.md](planning/AUTH_ENVIRONMENT.md)
- [docs/planning/Applications_Offer_Tracking.md](planning/Applications_Offer_Tracking.md)
- [docs/planning/CONSULTANT_REVIEW_PROGRESS.md](planning/CONSULTANT_REVIEW_PROGRESS.md)
- [docs/planning/COUNTRY_RULES_RESEARCH.md](planning/COUNTRY_RULES_RESEARCH.md)
- [docs/planning/Consultant_Assignment_Notifications.md](planning/Consultant_Assignment_Notifications.md)
- [docs/planning/DASHBOARD_REDESIGN_20261214.md](planning/DASHBOARD_REDESIGN_20261214.md)
- [docs/planning/DEMO_REFINEMENT_20261214.md](planning/DEMO_REFINEMENT_20261214.md)
- [docs/planning/DEVELOPMENT_STATUS.md](planning/DEVELOPMENT_STATUS.md)
- [docs/planning/DIGIABROAD_REBRAND_ACCEPTANCE.md](planning/DIGIABROAD_REBRAND_ACCEPTANCE.md)
- [docs/planning/DOCUMENT_CONTROLS_AND_QUOTAS.md](planning/DOCUMENT_CONTROLS_AND_QUOTAS.md)
- [docs/planning/DOCUMENT_VERIFICATION_PROGRESS.md](planning/DOCUMENT_VERIFICATION_PROGRESS.md)
- [docs/planning/Email_Razorpay_Initial_Integration.md](planning/Email_Razorpay_Initial_Integration.md)
- [docs/planning/GOOGLE_OAUTH_SETUP.md](planning/GOOGLE_OAUTH_SETUP.md)
- [docs/planning/OCR_BENCHMARK_AND_DEMO.md](planning/OCR_BENCHMARK_AND_DEMO.md)
- [docs/planning/OCR_PROVIDER_COST_EVALUATION.md](planning/OCR_PROVIDER_COST_EVALUATION.md)
- [docs/planning/P0_P2_COMPLETION_TRACKER.md](planning/P0_P2_COMPLETION_TRACKER.md)
- [docs/planning/PHASE1_AUTH_ACCEPTANCE.md](planning/PHASE1_AUTH_ACCEPTANCE.md)
- [docs/planning/PHASE1_AUTH_AUDIT.md](planning/PHASE1_AUTH_AUDIT.md)
- [docs/planning/PHASE2_ACCEPTANCE.md](planning/PHASE2_ACCEPTANCE.md)
- [docs/planning/PHASE2_AUDIT.md](planning/PHASE2_AUDIT.md)
- [docs/planning/PHASE2_IMPLEMENTATION.md](planning/PHASE2_IMPLEMENTATION.md)
- [docs/planning/PHASE3_ACCEPTANCE.md](planning/PHASE3_ACCEPTANCE.md)
- [docs/planning/PHASE3_AUDIT.md](planning/PHASE3_AUDIT.md)
- [docs/planning/PHASE3_IMPLEMENTATION.md](planning/PHASE3_IMPLEMENTATION.md)
- [docs/planning/PHASE41_ACCEPTANCE.md](planning/PHASE41_ACCEPTANCE.md)
- [docs/planning/PHASE42_ACCEPTANCE.md](planning/PHASE42_ACCEPTANCE.md)
- [docs/planning/PHASE42_INITIAL_BATCH.md](planning/PHASE42_INITIAL_BATCH.md)
- [docs/planning/PHASE43_ACADEMIC_ACCEPTANCE.md](planning/PHASE43_ACADEMIC_ACCEPTANCE.md)
- [docs/planning/PHASE43_FINAL_ACCEPTANCE.md](planning/PHASE43_FINAL_ACCEPTANCE.md)
- [docs/planning/PHASE43_REPORT_EXPORT_FIX.md](planning/PHASE43_REPORT_EXPORT_FIX.md)
- [docs/planning/PHASE43_RESUME_COMPLETENESS_FIX.md](planning/PHASE43_RESUME_COMPLETENESS_FIX.md)
- [docs/planning/PHASE43_RESUME_REVIEW_FIX.md](planning/PHASE43_RESUME_REVIEW_FIX.md)
- [docs/planning/PHASE43_SKILLS_STATUS_FIX.md](planning/PHASE43_SKILLS_STATUS_FIX.md)
- [docs/planning/PHASE44_FINAL_ACCEPTANCE.md](planning/PHASE44_FINAL_ACCEPTANCE.md)
- [docs/planning/PHASE4_ACCEPTANCE.md](planning/PHASE4_ACCEPTANCE.md)
- [docs/planning/PHASE4_AUDIT.md](planning/PHASE4_AUDIT.md)
- [docs/planning/PHASE4_IMPLEMENTATION.md](planning/PHASE4_IMPLEMENTATION.md)
- [docs/planning/PHASE51_CATALOGUE_ACCEPTANCE.md](planning/PHASE51_CATALOGUE_ACCEPTANCE.md)
- [docs/planning/PHASE52_CATALOGUE_ACCEPTANCE.md](planning/PHASE52_CATALOGUE_ACCEPTANCE.md)
- [docs/planning/PHASE5_ACCEPTANCE.md](planning/PHASE5_ACCEPTANCE.md)
- [docs/planning/PHASE65_STABILIZATION_ACCEPTANCE.md](planning/PHASE65_STABILIZATION_ACCEPTANCE.md)
- [docs/planning/PHASE65_UI_ACCEPTANCE.md](planning/PHASE65_UI_ACCEPTANCE.md)
- [docs/planning/PHASE661_ACCEPTANCE.md](planning/PHASE661_ACCEPTANCE.md)
- [docs/planning/PHASE662_ACCEPTANCE.md](planning/PHASE662_ACCEPTANCE.md)
- [docs/planning/PHASE66_ACCEPTANCE.md](planning/PHASE66_ACCEPTANCE.md)
- [docs/planning/PHASE6_ACCEPTANCE.md](planning/PHASE6_ACCEPTANCE.md)
- [docs/planning/PHASE6_AUDIT.md](planning/PHASE6_AUDIT.md)
- [docs/planning/PHASE7_HANDOFF.md](planning/PHASE7_HANDOFF.md)
- [docs/planning/PRODUCT_MEMORY.md](planning/PRODUCT_MEMORY.md)
- [docs/planning/Preliminary_Eligibility_Engine.md](planning/Preliminary_Eligibility_Engine.md)
- [docs/planning/ROADMAP.md](planning/ROADMAP.md)
- [docs/planning/STAKEHOLDER_UPDATE_ACCEPTANCE.md](planning/STAKEHOLDER_UPDATE_ACCEPTANCE.md)
- [docs/planning/University_Shortlisting.md](planning/University_Shortlisting.md)

### docs/planning/requirements

- [docs/planning/requirements/PHASE661_OWNER_REQUIREMENTS.md](planning/requirements/PHASE661_OWNER_REQUIREMENTS.md)
- [docs/planning/requirements/PHASE66_OWNER_REQUIREMENTS.md](planning/requirements/PHASE66_OWNER_REQUIREMENTS.md)

### docs/security

- [docs/security/AI_FALLBACK_SECURITY.md](security/AI_FALLBACK_SECURITY.md)
- [docs/security/CLAMAV_LOCAL_SETUP.md](security/CLAMAV_LOCAL_SETUP.md)
- [docs/security/FILE_UPLOAD_SECURITY.md](security/FILE_UPLOAD_SECURITY.md)
- [docs/security/KNOWLEDGE_INDEX_SECURITY.md](security/KNOWLEDGE_INDEX_SECURITY.md)
- [docs/security/OCR_DATA_SECURITY.md](security/OCR_DATA_SECURITY.md)
- [docs/security/PHASE43_EXTERNAL_VERIFICATION.md](security/PHASE43_EXTERNAL_VERIFICATION.md)

### docs/testing

- [docs/testing/BUG_FIX_REGISTER.md](testing/BUG_FIX_REGISTER.md)
- [docs/testing/DOCUMENT_PERFORMANCE_TESTING.md](testing/DOCUMENT_PERFORMANCE_TESTING.md)
- [docs/testing/END_TO_END_TEST_REPORT.md](testing/END_TO_END_TEST_REPORT.md)
- [docs/testing/FINAL_DOCUMENT_QUALITY_BENCHMARK.md](testing/FINAL_DOCUMENT_QUALITY_BENCHMARK.md)
- [docs/testing/FINAL_RETRIEVAL_QUALITY_BENCHMARK.md](testing/FINAL_RETRIEVAL_QUALITY_BENCHMARK.md)
- [docs/testing/INDEPENDENT_DOCUMENT_BENCHMARK.md](testing/INDEPENDENT_DOCUMENT_BENCHMARK.md)
- [docs/testing/INDEPENDENT_RETRIEVAL_BENCHMARK.md](testing/INDEPENDENT_RETRIEVAL_BENCHMARK.md)
- [docs/testing/OCR_ACCURACY_BENCHMARK.md](testing/OCR_ACCURACY_BENCHMARK.md)
- [docs/testing/OCR_EXTRACTION_BENCHMARK.md](testing/OCR_EXTRACTION_BENCHMARK.md)
- [docs/testing/OCR_PERFORMANCE_TESTING.md](testing/OCR_PERFORMANCE_TESTING.md)
- [docs/testing/OWNER_ACCEPTANCE_CHECKLIST.md](testing/OWNER_ACCEPTANCE_CHECKLIST.md)
- [docs/testing/OWNER_DOCUMENT_ACCEPTANCE.md](testing/OWNER_DOCUMENT_ACCEPTANCE.md)
- [docs/testing/PERFORMANCE_BASELINE.md](testing/PERFORMANCE_BASELINE.md)
- [docs/testing/PERFORMANCE_TESTING.md](testing/PERFORMANCE_TESTING.md)
- [docs/testing/PHASE661_BUG_REGISTER.md](testing/PHASE661_BUG_REGISTER.md)
- [docs/testing/PHASE662_BUG_REGISTER.md](testing/PHASE662_BUG_REGISTER.md)
- [docs/testing/PHASE66_TEST_MATRIX.md](testing/PHASE66_TEST_MATRIX.md)
- [docs/testing/PROGRAMME_DETAIL_SPACING.md](testing/PROGRAMME_DETAIL_SPACING.md)
- [docs/testing/RAG_RETRIEVAL_BENCHMARK.md](testing/RAG_RETRIEVAL_BENCHMARK.md)
- [docs/testing/REMEMBERED_SESSION_FIX.md](testing/REMEMBERED_SESSION_FIX.md)
- [docs/testing/ROUTE_TEST_MATRIX.md](testing/ROUTE_TEST_MATRIX.md)
- [docs/testing/SECURITY_REGRESSION_REPORT.md](testing/SECURITY_REGRESSION_REPORT.md)

### docs/visa

- [docs/visa/README.md](visa/README.md)
- [docs/visa/RESEARCH_INTEGRATION_BACKLOG.md](visa/RESEARCH_INTEGRATION_BACKLOG.md)

### frontend

- [frontend/AGENTS.md](../frontend/AGENTS.md)
- [frontend/README.md](../frontend/README.md)

### frontend/public/branding/digiabroad

- [frontend/public/branding/digiabroad/README.md](../frontend/public/branding/digiabroad/README.md)

### root

- [AGENTS.md](../AGENTS.md)
- [CURRENT_CONTEXT.md](../CURRENT_CONTEXT.md)
- [DEVELOPMENT_STATUS.md](../DEVELOPMENT_STATUS.md)
- [PENDING_TASKS.md](../PENDING_TASKS.md)
- [PRODUCT_MEMORY.md](../PRODUCT_MEMORY.md)
- [README.md](../README.md)
- [ROADMAP.md](../ROADMAP.md)
