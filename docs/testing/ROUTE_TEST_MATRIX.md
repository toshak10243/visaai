# Route test matrix ? Phase 6.5 stabilization

17 December 2026. Source inventory is not runtime acceptance. Synthetic browser evidence is in `results/phase65-stabilization-browser.json`; populated document review is additionally exercised in the single-student journey. Planned-module routes are navigation/empty-state checks, not future-feature delivery.

| Route | Source | Verification |
| --- | --- | --- |
| /accept-invitation | `frontend/src/app/(auth)/accept-invitation/page.tsx` | Role/viewport shell inventory; inspect current JSON for exact role scope |
| /auth/callback | `frontend/src/app/(auth)/auth/callback/page.tsx` | Callback contract tests / dedicated synthetic private-upload workflow; owner Google authorization pending |
| /forgot-password | `frontend/src/app/(auth)/forgot-password/page.tsx` | Role/viewport shell inventory; inspect current JSON for exact role scope |
| /login | `frontend/src/app/(auth)/login/page.tsx` | Role/viewport shell inventory; inspect current JSON for exact role scope |
| /register | `frontend/src/app/(auth)/register/page.tsx` | Role/viewport shell inventory; inspect current JSON for exact role scope |
| /reset-password | `frontend/src/app/(auth)/reset-password/page.tsx` | Role/viewport shell inventory; inspect current JSON for exact role scope |
| /verify-email | `frontend/src/app/(auth)/verify-email/page.tsx` | Role/viewport shell inventory; inspect current JSON for exact role scope |
| /academic-support | `frontend/src/app/(dashboard)/academic-support/page.tsx` | Role/viewport shell inventory; inspect current JSON for exact role scope |
| /accommodation | `frontend/src/app/(dashboard)/accommodation/page.tsx` | Role/viewport shell inventory; inspect current JSON for exact role scope |
| /admin/accounts | `frontend/src/app/(dashboard)/admin/accounts/page.tsx` | Role/viewport shell inventory; inspect current JSON for exact role scope |
| /applications | `frontend/src/app/(dashboard)/applications/page.tsx` | Role/viewport shell inventory; inspect current JSON for exact role scope |
| /career-support | `frontend/src/app/(dashboard)/career-support/page.tsx` | Role/viewport shell inventory; inspect current JSON for exact role scope |
| /checklist | `frontend/src/app/(dashboard)/checklist/page.tsx` | Role/viewport shell inventory; inspect current JSON for exact role scope |
| /checklist/preparation | `frontend/src/app/(dashboard)/checklist/preparation/page.tsx` | Role/viewport shell inventory; inspect current JSON for exact role scope |
| /consultants | `frontend/src/app/(dashboard)/consultants/page.tsx` | Role/viewport shell inventory; inspect current JSON for exact role scope |
| /dashboard | `frontend/src/app/(dashboard)/dashboard/page.tsx` | Role/viewport shell inventory; inspect current JSON for exact role scope |
| /documents/[id]/review | `frontend/src/app/(dashboard)/documents/[id]/review/page.tsx` | Published programme detail or populated synthetic OCR review; see journey evidence |
| /documents | `frontend/src/app/(dashboard)/documents/page.tsx` | Role/viewport shell inventory; inspect current JSON for exact role scope |
| /documents/policies | `frontend/src/app/(dashboard)/documents/policies/page.tsx` | Role/viewport shell inventory; inspect current JSON for exact role scope |
| /documents/preparation | `frontend/src/app/(dashboard)/documents/preparation/page.tsx` | Role/viewport shell inventory; inspect current JSON for exact role scope |
| /education-loan | `frontend/src/app/(dashboard)/education-loan/page.tsx` | Role/viewport shell inventory; inspect current JSON for exact role scope |
| /eligibility | `frontend/src/app/(dashboard)/eligibility/page.tsx` | Role/viewport shell inventory; inspect current JSON for exact role scope |
| /eligibility/rules | `frontend/src/app/(dashboard)/eligibility/rules/page.tsx` | Role/viewport shell inventory; inspect current JSON for exact role scope |
| /experts | `frontend/src/app/(dashboard)/experts/page.tsx` | Role/viewport shell inventory; inspect current JSON for exact role scope |
| /financial | `frontend/src/app/(dashboard)/financial/page.tsx` | Role/viewport shell inventory; inspect current JSON for exact role scope |
| /gic | `frontend/src/app/(dashboard)/gic/page.tsx` | Role/viewport shell inventory; inspect current JSON for exact role scope |
| /international-sim | `frontend/src/app/(dashboard)/international-sim/page.tsx` | Role/viewport shell inventory; inspect current JSON for exact role scope |
| /interviews | `frontend/src/app/(dashboard)/interviews/page.tsx` | Role/viewport shell inventory; inspect current JSON for exact role scope |
| /notifications | `frontend/src/app/(dashboard)/notifications/page.tsx` | Role/viewport shell inventory; inspect current JSON for exact role scope |
| /onboarding | `frontend/src/app/(dashboard)/onboarding/page.tsx` | Role/viewport shell inventory; inspect current JSON for exact role scope |
| /plans | `frontend/src/app/(dashboard)/plans/page.tsx` | Role/viewport shell inventory; inspect current JSON for exact role scope |
| /profile | `frontend/src/app/(dashboard)/profile/page.tsx` | Role/viewport shell inventory; inspect current JSON for exact role scope |
| /reviews | `frontend/src/app/(dashboard)/reviews/page.tsx` | Role/viewport shell inventory; inspect current JSON for exact role scope |
| /settings | `frontend/src/app/(dashboard)/settings/page.tsx` | Role/viewport shell inventory; inspect current JSON for exact role scope |
| /settings/security | `frontend/src/app/(dashboard)/settings/security/page.tsx` | Role/viewport shell inventory; inspect current JSON for exact role scope |
| /sop-lor | `frontend/src/app/(dashboard)/sop-lor/page.tsx` | Role/viewport shell inventory; inspect current JSON for exact role scope |
| /support | `frontend/src/app/(dashboard)/support/page.tsx` | Role/viewport shell inventory; inspect current JSON for exact role scope |
| /universities/[id] | `frontend/src/app/(dashboard)/universities/[id]/page.tsx` | Published programme detail or populated synthetic OCR review; see journey evidence |
| /universities/legacy | `frontend/src/app/(dashboard)/universities/legacy/page.tsx` | Role/viewport shell inventory; inspect current JSON for exact role scope |
| /universities | `frontend/src/app/(dashboard)/universities/page.tsx` | Role/viewport shell inventory; inspect current JSON for exact role scope |
| /university-fees | `frontend/src/app/(dashboard)/university-fees/page.tsx` | Role/viewport shell inventory; inspect current JSON for exact role scope |
| /visa-preparation | `frontend/src/app/(dashboard)/visa-preparation/page.tsx` | Role/viewport shell inventory; inspect current JSON for exact role scope |
| /privacy | `frontend/src/app/(legal)/privacy/page.tsx` | Role/viewport shell inventory; inspect current JSON for exact role scope |
| /terms | `frontend/src/app/(legal)/terms/page.tsx` | Role/viewport shell inventory; inspect current JSON for exact role scope |
| /document-upload | `frontend/src/app/document-upload/page.tsx` | Callback contract tests / dedicated synthetic private-upload workflow; owner Google authorization pending |
| / | `frontend/src/app/page.tsx` | Role/viewport shell inventory; inspect current JSON for exact role scope |

19 controller files, 43 backend spec files, 18 Python test files and 32 additive migrations inventoried. API action inventory is source-derived and does not claim every endpoint has a live browser test. The current module coverage includes auth, profiles, vault/intelligence/usage, discovery, visa, stakeholder workflow, notifications, consultants, legacy eligibility/shortlisting/applications and payment adapters. Future services remain future services.

All prior research, legal, private-data, production and owner gates remain open unless explicitly supported by new scoped evidence.
