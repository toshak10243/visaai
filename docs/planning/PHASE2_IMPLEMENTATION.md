# Phase 2 implementation - first delivery

## Reused and improved

Shared Next App Router layout, navy/gold/Instrument Sans tokens, notification entry point, student/admin/consultant navigation, existing profile identity and dashboard contracts remain. Existing business modules and bookmarks remain operational; they were not replaced by future-phase placeholders. The previous ProfileEditor export delegates to the new structured editor.

## Student workflow

`/onboarding` and `/profile` share the eight-section editor: destinations, personal details, multiple education records, language tests/plans/exemptions, employment/gaps/Fresher, study preferences, explicit-currency budgets and immigration review. Account name, email and phone remain in secure existing Account Settings. No passport number/bank account collection.

Drafts save after 1.4 seconds without edits, with one in-flight request, save/exit/back/continue, persisted step, restart/device resume and explicit conflict/reload handling. Save failures stop automatic retries and retain edits. A browser unload warning protects dirty edits. Navigation links outside the editor still need real-browser unsaved-navigation review; in-app route blocking is not claimed.

The complete profile supports section editing and record add/remove, photo replacement/removal, genuine verified-email display, server-derived completion, account-security entry and a read-only reference to earlier saved annual-budget/work/goal facts. There is no AI processing in this module.

## Application shell

Existing canonical paths remain. Native account dropdown links both profile entry points to `/profile`; Escape/outside-pointer dismisses it. Desktop compact sidebar preference stores no sensitive data. Existing mobile workspace menu retained. Added sidebar groups for finance and student services.

Intentional future-service pages (HTTP 200, honest under-development state): `/sop-lor`, `/experts`, `/education-loan`, `/gic`, `/university-fees`, `/accommodation`, `/international-sim`, `/academic-support`, `/career-support`, `/support`. Definitions are centralized in `planned-modules.ts`; existing active modules remain in `workspace-navigation.ts`. Support is not represented as an active helpdesk.

Custom 404 has a local lightweight travel SVG, dashboard/home/sign-in/back navigation and native Next not-found behaviour.

## Data and APIs

See [student profile architecture](../architecture/STUDENT_PROFILE.md), [indexing](../architecture/DATABASE_INDEXING.md) and [design system](../architecture/DESIGN_SYSTEM.md). Additive migrations create eight normalized section tables and profile revision/state columns; follow-up retains six-decimal academic precision. No legacy account, document, application or profile facts deleted. Academic/test facts imported where explicitly known; other preserved facts displayed for review instead of inventing new meanings.

GET `/api/v1/profiles/portfolio`; PUT `/api/v1/profiles/portfolio/:section`; POST `/api/v1/profiles/portfolio/complete`. Photo GET/POST/DELETE `/api/v1/profiles/avatar`. GET/PUT schema is described by the safe server metadata in the snapshot and static OpenAPI reference.

## Scope and gates

No new paid APIs, AI calls, SMS or MFA. Draft legal registration block remains. Live Google account acceptance and credential rotation still need owner action. Visual checks explicitly deferred by owner after automatic browser approval rejected opening a tab based on the prior deferral. No screenshots or visual acceptance claims.

This delivery is not full Phase 2 acceptance: see acceptance backlog for pagination/filtering, service health/observability, representative performance testing and browser acceptance. Do not start Phase 3.
