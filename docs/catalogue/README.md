# Official programme catalogue

The initial file contains **five real, source-backed programme records**, one in each launch destination. It is separate from synthetic test fixtures. This is limited initial coverage, not the requested longer-term coverage objective of 20 Canadian / 10 Irish / 10 Dubai / 20 Australian / 30 UK institutions.

Source review: 16 December 2026. Programme metadata is manually checked against public official pages. Complete admission-policy verification, international equivalencies, fee schedules and future changes still require catalogue operations. All initial records intentionally have `requirementsComplete: false`; none can silently become a Strong Match merely because a preference score is high.

| Destination | Institution | Programme | Official sources / limits |
| --- | --- | --- | --- |
| Canada | University of British Columbia | Master of Data Science | [Programme](https://www.grad.ubc.ca/prospective-students/graduate-degree-programs/master-of-data-science), [admissions](https://masterdatascience.ubc.ca/admissions). International equivalence/prerequisites remain manual; no blanket overseas percentage conversion. |
| Ireland | Trinity College Dublin | Computer Science — Intelligent Systems MSc | [Programme](https://www.tcd.ie/courses/postgraduate/courses/computer-science---intelligent-systems--mscpgraddip/), [school requirements](https://www.tcd.ie/scss/courses/postgraduate/computer-science/application-requirements/). Full English-band details/fees require further verification. |
| UAE — Dubai | University of Wollongong in Dubai | Master of Digital Transformation | [Programme](https://www.uowdubai.ac.ae/degrees/masters/information-technology/master-digital-transformation). Different sections of this page present different English minima; retain a source-conflict/manual finding. Per-subject fees are not presented as annual or whole-programme tuition. |
| Australia | UNSW Sydney | Master of Information Technology | [Programme](https://www.unsw.edu.au/study/postgraduate/master-of-information-technology). Cognate/pathway entry and university-calculated overseas equivalence need review. No domestic fee is reused as an international fee. |
| UK | University of Southampton | Computer Science MSc | [Programme](https://www.southampton.ac.uk/courses/computer-science-masters-msc). Sourced international annual tuition, intake and IELTS thresholds are modelled. Country equivalence and prior-module checks remain manual. |

## Phase 5.1 expansion

`expanded-official-programmes.json` and its lossless CSV equivalent add 47 sourced programmes at 17 additional institutions, across the existing five launch destinations. Combined with the initial release: 52 programmes, 22 institutions. This is programme-presence/partial-fact verification, **not complete admission-rule verification**. The 90-institution target and 5–10 programmes per institution remain unachieved. Do not count planned institutions as database coverage.

The public provenance is embedded per record. `scripts/prepare-expanded-catalogue.py` reproduces the manually reviewed release without fetching URLs, renewing verification dates or sending student information. Notes distinguish dynamic/inaccessible detail, fee audience/period conflicts and incomplete pathways. Unknown information is absent, never zero. Manual academic equivalence checks are deliberate. No university partnership, ranking or scholarship award is implied.

## Local installation

From repository root:

```powershell
npm --prefix backend run build
node --env-file=.env backend/scripts/discovery-local.cjs --catalogue --expanded
```

This loopback-development-only operator tool applies the additive schema and installs only absent repository-reviewed records. It does not overwrite later staff edits, change an account role or pretend an administrator signed in. The audit actor is null for this explicit database-operator installation. It never resets passwords, sends emails, scrapes sites or calls external AI. Production migrations and catalogue release require the normal deployment review.

## Maintaining records

An authenticated administrator opens `/universities` → **Manage catalogue**. Student/consultant sessions cannot use management APIs. No existing student is automatically promoted to admin.

1. Use `initial-official-programmes.json` as the JSON schema example, or choose **Edit current revision** on an existing record.
2. Preserve a stable programme slug and supply the current `revision` when editing. Use a new slug for a genuinely different programme/campus offering.
3. Provide explicit official HTTPS sources for every structured requirement, English minimum, fee, intake and scholarship. Keep unsupported facts absent. Use `manual` requirements for complex policies and unresolved equivalence.
4. Preview validation/duplicate detection. Import as drafts. Updating shared university/campus metadata withdraws affected published programmes to draft for re-review; history is retained.
5. Inspect the sources, verification dates and changed facts. Check the confirmation box and publish the revision. Archive without deleting shortlist references.
6. Reverify before `staleAfterDays` expires. Source changes never automatically overwrite verified facts. Phase 5.2 adds opt-in, permission-gated source observations described below; automatic fact publication remains forbidden.

The import accepts 1–100 JSON or CSV records subject to the server request-size cap, at most 60 KB per programme and the field/table array limits in `discovery.model.ts`. Larger catalogues should use smaller reviewed batches. The parser's 1 MB defensive ceiling does not enlarge the existing HTTP body limit. A 413 response requires splitting the batch, not retrying an unchanged payload.

CSV has exactly one `record_json` column. Each data cell contains the complete JSON record, quoted according to RFC 4180 (embedded quotes doubled). Embedded newlines, commas, Unicode, nested rules and source relationships round-trip without flattening. A spreadsheet is a transport/editor, never an executed formula source. Both formats use the same validation, current-revision checks, transactional draft workflow and publication review. The supplied 47-record CSV is below the default request-size cap; larger edited facts may need splitting. API: POST `/api/v1/discovery/management/csv` with `{csv, previewOnly: true|false}`. Existing JSON endpoints are preserved.

**Refresh coverage & import history** in management shows per-destination/state counts, incomplete rules, missing international tuition/English/intakes, stale records, subjects/levels, source-date range and 30 successful atomic import batches. History is additive from this migration; it does not fabricate earlier batch history. Rejected imports make no changes and are not represented as successful batches. Revisions and audit history preserve prior programme facts. A lost import response is recovered by previewing current slugs/revisions and inspecting batch history before retrying; repeating a stale import cannot silently overwrite newer records.

An explicit operator-only `--refresh-reviewed` may correct **untouched repository-installed revision 1** records after source review, retaining immutable revision 1 and adding an audited revision 2. It skips staff-edited, archived and later revisions. It is not an unattended updater and never resets verification dates. Normal maintenance uses authenticated admin draft/review/publication.

Academics use exact explicit qualification/subject labels and the same grading scale. Any equivalence must be separately sourced and represented with its specific constraints; an arbitrary numeric conversion is not supported. English alternatives are not cross-converted. Budgets require matching currency and period. No dated exchange-rate feed is currently connected, so incompatible amounts stay unknown. Tuition/living estimates are labelled and incomplete totals never establish overall affordability.

Default ranking weights are proposed product settings, not calibrated admission probabilities. Admin changes are versioned/audited and apply to new runs. Initial source records with incomplete rules remain Potential/verification-needed even if their metadata is useful for discovery.

## Phase 5.2 reviewed amendments and source observations

The immutable Phase 5.1 files remain the baseline. Apply `phase52-reviewed-updates.json` by slug to obtain current public facts. Each amendment includes exact previous facts/campus for conflict detection. `python scripts/prepare-phase52-catalogue.py` reproduces those amendments with the fixed actual review date; execution is not re-verification.

After building the backend, local operators run:

```powershell
node --env-file=.env backend/scripts/discovery-local.cjs
node --env-file=.env backend/scripts/discovery-reviewed-update.cjs
node --env-file=.env scripts/check-discovery-release.cjs
```

The update transaction requires published repository-installed records and exact previous facts/campus. It adds an immutable revision and operator audit; actor is not a fabricated staff account. Any staff change aborts the batch for manual reconciliation. Repeating the identical release skips applied amendments. It does not reset accounts, delete history or alter student preferences/shortlists. Production deployment is separately gated.

`tuitionOptions` and `durationOptions` bind each fee/duration to an explicitly listed intake. If options exist, an unlisted or unspecified intake stays unknown rather than borrowing a global value. A fee retains its explicit academic year, currency, audience and period. `admissionNotes` preserve sourced alternative pathways, country-equivalence, waiver and conditional policies for manual review; they do **not** automatically establish an OR branch, waiver or equivalence. Full automated branching remains future catalogue/rule work. Complex notes prevent unsupported Strong Match.

Admin **Prioritize catalogue gaps** filters academic-detail, English, international-fee, dated-intake/deadline, incomplete-rule and stale records. A recorded manual academic detail is not complete machine admission coverage. The coverage dashboard exposes both missing detail and incomplete rules separately.

Admin **Source freshness and admission-data maintenance** → **Sync source inventory** registers published/draft programme source URLs without fetching them. Controls default paused, every source defaults unapproved. A source-specific terms/access evidence note, interval (24–720 hours), explicit permission and global enable are required before HTTP. Review terms individually; do not treat public visibility or this implementation as permission to automate access. Robots must return 200 and allow the route; unsupported patterns or excessive crawl-delay fail closed.

One observation job/minute is dispatched across replicas under a PostgreSQL lock. Jobs have claim tokens, two-minute leases and bounded crash recovery (three attempts); page failures are retried on the configured next interval. Each job waits 30 seconds after robots. Permission/global pause is checked again before the page request. HTTPS-only connections resolve and pin vetted public IPv4, reject private/documentation/multicast ranges, disallow cross-origin redirects/custom ports, cap redirects at two, DNS at three seconds, requests at eight seconds and bodies at 1 MB. IPv6-only sites/PDFs and dynamic content require manual review; never bypass restrictions.

The HTML/text adapter hashes normalized visible text and approximate tuition/admission/intake/deadline sections. It records baseline/change, unavailable/error and possible archive observations. These are **change heuristics, not extracted verified facts**; UI noise can trigger changes and client-rendered information can be missed. It stores digests, section names and safe status metadata, not fetched page text. Approved source-specific fact extraction adapters and live website-policy validation remain open. No live automated source was approved or fetched in this delivery.

Expired programme verification generates a review observation per source/programme/revision, including while external checks are paused. Acknowledgement is audited and single-use but does not change facts, dates or publication. Use the normal current-revision draft editor and reviewed publication to resolve a finding. Old revisions, observation evidence and failure history remain intact.

Local verification:

```powershell
node --env-file=.env scripts/check-discovery-maintenance.cjs
$env:DISCOVERY_EVIDENCE_PHASE='phase52'
python scripts/benchmark-discovery-local.py
node --env-file=.env scripts/check-discovery-browser.cjs
$env:BROWSER_DISCOVERY_ADMIN='true'
node --env-file=.env scripts/check-discovery-browser.cjs
```

Maintenance DB checks use an isolated temporary PostgreSQL schema and offline transport with an accelerated synthetic delay. They never scrape a real source. Browser/API accounts are synthetic and disabled after testing. Pace repeated suites to retain the existing five-logins/minute protection. The maintenance inventory displays at most 200 sources and 100 pending observations; larger operational inventory needs pagination and deployment measurement. These local checks do not establish production capacity or global accessibility compliance.
