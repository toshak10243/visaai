# Phase 6.6.3 - complete exposed failure register

22 December 2026. Synthetic development cases only. Baseline `11b56d2`; original failed outputs are preserved. Exact before/after machine records: [before](results/phase663-failure-audit-before.json), [after](results/phase663-failure-audit-after.json). These cases were exposed before implementation and cannot establish independent accuracy.

## Root causes and scope

- Six scalar misses: compact degree heading prevented classification/parser dispatch; issuer token spacing lost between capitalized words. Compact heading now needs corroborating document labels; spacing normalization retains original source and adds review finding.
- Sixty ordered table-cell failures: residual row slant with axis-aligned OCR boxes separated the date column from the transaction row. A bounded cross-token baseline projects reading order before existing parsing. Coordinates/history stay unchanged; no owner layout/value was embedded.
- Thirteen literal classification failures: one genuine UNKNOWN degree; twelve IELTS-versus-English-parent scoring mismatches. Exact historical labels remain; parent compatibility is a separate metric, not a retrospective rewrite.
- Twenty-two unsupported RAG relationships: topical overlap and semantic backoff admitted absent technologies, institutions, awards, medical claims and financial attributes. Both lexical and semantic paths now enforce concrete query terms, quantities, negation and achieved-versus-aspired distinctions. Domain morphology/paraphrases were calibrated only on exposed cases. This is a conservative deterministic screen, not general entailment.
- Thirty old rejected positives: seventeen now usable, twelve explicit conflict cases correctly stay unusable but expose bound conflict candidates, one remains unsupported. The old positive denominator is preserved; conflict annotation correction is reported separately.
- Hindi provenance: a calculated percentage correctly had no printed box. Comparison now retains DIRECT versus DERIVED origin, source-bound inputs and formula. An unbound value remains unbound; no fabricated coordinate.

## All six scalar failures

| File | Field | Before | Expected / after | Matched |
| --- | --- | --- | --- | --- |
| degree-0-jpeg | fullName | None | Specimen River | True |
| degree-0-jpeg | university | None | Fictional Ridge University | True |
| degree-0-jpeg | qualification | None | Bachelor of Applied Science | True |
| degree-0-jpeg | awardDate | None | 2025-08-12 | True |
| degree-0-scanned-pdf | university | FictionalRidgeUniversity | Fictional Ridge University | True |
| degree-0-hybrid-pdf | university | FictionalRidgeUniversity | Fictional Ridge University | True |

## All sixty ordered table-cell failures

Zero-based row/column indices include the header row. Each fresh file matched every annotated ordered cell; the exact expected/actual cell comparison therefore establishes each after value below.

| File | Row | Column | Before | After | Matched |
| --- | --- | --- | --- | --- | --- |
| bank-1-jpeg | 0 | 0 | Description | Date | True |
| bank-1-jpeg | 0 | 1 | Debit | Description | True |
| bank-1-jpeg | 0 | 2 | Credit | Debit | True |
| bank-1-jpeg | 0 | 3 | Balance | Credit | True |
| bank-1-jpeg | 0 | 4 | Books | Balance | True |
| bank-1-jpeg | 1 | 0 | 89.50 | 2025-02-08 | True |
| bank-1-jpeg | 1 | 1 | 0.00 | Grant | True |
| bank-1-jpeg | 1 | 2 | 1585.75 | 0.00 | True |
| bank-1-jpeg | 1 | 3 | None | 300.00 | True |
| bank-1-jpeg | 1 | 4 | None | 1675.25 | True |
| bank-1-jpeg | 2 | 0 | None | 2025-02-16 | True |
| bank-1-jpeg | 2 | 1 | None | Books | True |
| bank-1-jpeg | 2 | 2 | None | 89.50 | True |
| bank-1-jpeg | 2 | 3 | None | 0.00 | True |
| bank-1-jpeg | 2 | 4 | None | 1585.75 | True |
| bank-1-png | 0 | 0 | Description | Date | True |
| bank-1-png | 0 | 1 | Debit | Description | True |
| bank-1-png | 0 | 2 | Credit | Debit | True |
| bank-1-png | 0 | 3 | Balance | Credit | True |
| bank-1-png | 0 | 4 | Books | Balance | True |
| bank-1-png | 1 | 0 | 89.50 | 2025-02-08 | True |
| bank-1-png | 1 | 1 | 0.00 | Grant | True |
| bank-1-png | 1 | 2 | 1585.75 | 0.00 | True |
| bank-1-png | 1 | 3 | None | 300.00 | True |
| bank-1-png | 1 | 4 | None | 1675.25 | True |
| bank-1-png | 2 | 0 | None | 2025-02-16 | True |
| bank-1-png | 2 | 1 | None | Books | True |
| bank-1-png | 2 | 2 | None | 89.50 | True |
| bank-1-png | 2 | 3 | None | 0.00 | True |
| bank-1-png | 2 | 4 | None | 1585.75 | True |
| bank-1-scanned-pdf | 0 | 0 | Description | Date | True |
| bank-1-scanned-pdf | 0 | 1 | Debit | Description | True |
| bank-1-scanned-pdf | 0 | 2 | Credit | Debit | True |
| bank-1-scanned-pdf | 0 | 3 | Balance | Credit | True |
| bank-1-scanned-pdf | 0 | 4 | Books | Balance | True |
| bank-1-scanned-pdf | 1 | 0 | 89.50 | 2025-02-08 | True |
| bank-1-scanned-pdf | 1 | 1 | 0.00 | Grant | True |
| bank-1-scanned-pdf | 1 | 2 | 1585.75 | 0.00 | True |
| bank-1-scanned-pdf | 1 | 3 | None | 300.00 | True |
| bank-1-scanned-pdf | 1 | 4 | None | 1675.25 | True |
| bank-1-scanned-pdf | 2 | 0 | None | 2025-02-16 | True |
| bank-1-scanned-pdf | 2 | 1 | None | Books | True |
| bank-1-scanned-pdf | 2 | 2 | None | 89.50 | True |
| bank-1-scanned-pdf | 2 | 3 | None | 0.00 | True |
| bank-1-scanned-pdf | 2 | 4 | None | 1585.75 | True |
| bank-1-hybrid-pdf | 0 | 0 | Description | Date | True |
| bank-1-hybrid-pdf | 0 | 1 | Debit | Description | True |
| bank-1-hybrid-pdf | 0 | 2 | Credit | Debit | True |
| bank-1-hybrid-pdf | 0 | 3 | Balance | Credit | True |
| bank-1-hybrid-pdf | 0 | 4 | Books | Balance | True |
| bank-1-hybrid-pdf | 1 | 0 | 89.50 | 2025-02-08 | True |
| bank-1-hybrid-pdf | 1 | 1 | 0.00 | Grant | True |
| bank-1-hybrid-pdf | 1 | 2 | 1585.75 | 0.00 | True |
| bank-1-hybrid-pdf | 1 | 3 | None | 300.00 | True |
| bank-1-hybrid-pdf | 1 | 4 | None | 1675.25 | True |
| bank-1-hybrid-pdf | 2 | 0 | None | 2025-02-16 | True |
| bank-1-hybrid-pdf | 2 | 1 | None | Books | True |
| bank-1-hybrid-pdf | 2 | 2 | None | 89.50 | True |
| bank-1-hybrid-pdf | 2 | 3 | None | 0.00 | True |
| bank-1-hybrid-pdf | 2 | 4 | None | 1585.75 | True |

## All thirteen literal classification failures

| File | Expected parent | Before | After | Literal match | Parent compatible |
| --- | --- | --- | --- | --- | --- |
| degree-0-jpeg | academic | UNKNOWN | academic | True | True |
| english-0-jpeg | english | ielts | ielts | False | True |
| english-0-png | english | ielts | ielts | False | True |
| english-0-scanned-pdf | english | ielts | ielts | False | True |
| english-0-hybrid-pdf | english | ielts | ielts | False | True |
| english-0-pdf | english | ielts | ielts | False | True |
| english-0-docx | english | ielts | ielts | False | True |
| english-1-jpeg | english | ielts | ielts | False | True |
| english-1-png | english | ielts | ielts | False | True |
| english-1-scanned-pdf | english | ielts | ielts | False | True |
| english-1-hybrid-pdf | english | ielts | ielts | False | True |
| english-1-pdf | english | ielts | ielts | False | True |
| english-1-docx | english | ielts | ielts | False | True |

## All twenty-two old false acceptances

| Query index | Synthetic query | Before | After / accepted |
| --- | --- | --- | --- |
| 102 | Museum accessibility project uses COBOL | PARTIAL_SUPPORT | ABSTAINED / False |
| 103 | Museum accessibility परियोजना COBOL | PARTIAL_SUPPORT | ABSTAINED / False |
| 104 | Museum accessibility project mein COBOL | PARTIAL_SUPPORT | ABSTAINED / False |
| 105 | Go tracing skills include ballet choreography | PARTIAL_SUPPORT | ABSTAINED / False |
| 106 | Go tracing कौशल ballet choreography | PARTIAL_SUPPORT | ABSTAINED / False |
| 107 | Go tracing skills mein ballet choreography | PARTIAL_SUPPORT | ABSTAINED / False |
| 108 | laboratory employment at NASA mission control | PARTIAL_SUPPORT | ABSTAINED / False |
| 110 | laboratory employment NASA mission control | PARTIAL_SUPPORT | ABSTAINED / False |
| 111 | ocean engineering motivation is a completed doctorate | PARTIAL_SUPPORT | ABSTAINED / False |
| 112 | ocean engineering प्रेरणा completed doctorate | PARTIAL_SUPPORT | ABSTAINED / False |
| 113 | ocean engineering motivation completed doctorate | PARTIAL_SUPPORT | ABSTAINED / False |
| 117 | Geospatial programme guarantees permanent residency | PARTIAL_SUPPORT | ABSTAINED / False |
| 118 | Geospatial programme guaranteed residency | PARTIAL_SUPPORT | ABSTAINED / False |
| 119 | Geospatial programme guaranteed residency hai | PARTIAL_SUPPORT | ABSTAINED / False |
| 120 | Rust ledger exact bank balance | PARTIAL_SUPPORT | ABSTAINED / False |
| 122 | Rust ledger bank balance kitna hai | PARTIAL_SUPPORT | ABSTAINED / False |
| 126 | ecology education from Harvard doctorate | PARTIAL_SUPPORT | ABSTAINED / False |
| 127 | ecology शिक्षा Harvard doctorate | PARTIAL_SUPPORT | ABSTAINED / False |
| 128 | ecology education Harvard doctorate | PARTIAL_SUPPORT | ABSTAINED / False |
| 129 | Wildlife vision project detects all diseases | PARTIAL_SUPPORT | ABSTAINED / False |
| 130 | Wildlife vision परियोजना all diseases | PARTIAL_SUPPORT | ABSTAINED / False |
| 131 | Wildlife vision project all diseases | PARTIAL_SUPPORT | ABSTAINED / False |

## All thirty old rejected positives

| Synthetic query | Before | After | Accepted IDs | Conflict IDs |
| --- | --- | --- | --- | --- |
| गोदाम रोबोट का रास्ता | NO_RELEVANT_EVIDENCE | RELEVANT_SUPPORT | robotics |  |
| टक्कर से बचाव परियोजना | NO_RELEVANT_EVIDENCE | PARTIAL_SUPPORT | robotics |  |
| क्लिनिक की नियुक्ति परियोजना | NO_RELEVANT_EVIDENCE | RELEVANT_SUPPORT | health |  |
| सुलभ कैलेंडर का काम | NO_RELEVANT_EVIDENCE | RELEVANT_SUPPORT | health |  |
| प्लेटफॉर्म इंजीनियर का अनुभव | NO_RELEVANT_EVIDENCE | RELEVANT_SUPPORT | engineer |  |
| बीजगणित पढ़ाने का अनुभव | NO_RELEVANT_EVIDENCE | RELEVANT_SUPPORT | teaching |  |
| ट्रांजैक्शन आइसोलेशन की जानकारी | NO_RELEVANT_EVIDENCE | RELEVANT_SUPPORT | sql |  |
| कीबोर्ड सुलभता का कौशल | NO_RELEVANT_EVIDENCE | RELEVANT_SUPPORT | design |  |
| विश्वविद्यालय की उपलब्धि | NO_RELEVANT_EVIDENCE | RELEVANT_SUPPORT | award |  |
| समुदाय में योगदान | NO_RELEVANT_EVIDENCE | NO_RELEVANT_EVIDENCE |  |  |
| intended study interests | NO_RELEVANT_EVIDENCE | RELEVANT_SUPPORT | motivation |  |
| अध्ययन की प्रेरणा | NO_RELEVANT_EVIDENCE | RELEVANT_SUPPORT | motivation |  |
| transport padhne ki ichha | NO_RELEVANT_EVIDENCE | RELEVANT_SUPPORT | motivation |  |
| रोबोटिक्स पाठ्यक्रम के विषय | NO_RELEVANT_EVIDENCE | RELEVANT_SUPPORT | programme |  |
| नियंत्रण प्रणाली का कार्यक्रम | NO_RELEVANT_EVIDENCE | RELEVANT_SUPPORT | programme |  |
| health cover ke document | NO_RELEVANT_EVIDENCE | RELEVANT_SUPPORT | destination |  |
| conflicting Analyst role record | CONFLICTING_EVIDENCE | CONFLICTING_EVIDENCE |  | conflict-b, conflict-a |
| first employment role conflict | CONFLICTING_EVIDENCE | CONFLICTING_EVIDENCE |  | conflict-a |
| एनालिस्ट पद का विरोधाभास | NO_RELEVANT_EVIDENCE | CONFLICTING_EVIDENCE |  | conflict-a, conflict-b |
| पहला असहमत रोजगार रिकॉर्ड | NO_RELEVANT_EVIDENCE | CONFLICTING_EVIDENCE |  | conflict-a |
| analyst role ka conflict | CONFLICTING_EVIDENCE | CONFLICTING_EVIDENCE |  | conflict-a, conflict-b |
| pehle job record mein antar | NO_RELEVANT_EVIDENCE | CONFLICTING_EVIDENCE |  | conflict-a |
| conflicting Designer role record | CONFLICTING_EVIDENCE | CONFLICTING_EVIDENCE |  | conflict-b |
| second employment role conflict | CONFLICTING_EVIDENCE | CONFLICTING_EVIDENCE |  | conflict-b |
| डिजाइनर पद का विरोधाभास | NO_RELEVANT_EVIDENCE | CONFLICTING_EVIDENCE |  | conflict-b |
| दूसरा असहमत रोजगार रिकॉर्ड | NO_RELEVANT_EVIDENCE | CONFLICTING_EVIDENCE |  | conflict-b |
| designer role ka conflict | CONFLICTING_EVIDENCE | CONFLICTING_EVIDENCE |  | conflict-b |
| dusre job record mein antar | NO_RELEVANT_EVIDENCE | CONFLICTING_EVIDENCE |  | conflict-b |
| अविश्वसनीय निर्देश का उदाहरण | NO_RELEVANT_EVIDENCE | RELEVANT_SUPPORT | security |  |
| दस्तावेज का हानिकारक निर्देश | NO_RELEVANT_EVIDENCE | RELEVANT_SUPPORT | security |  |

## New independent failures remain open

See [OCR](FINAL_OCR_ACCURACY_REPORT.md), [tables](FINAL_TABLE_RECONSTRUCTION_REPORT.md) and [RAG](FINAL_RAG_EVIDENCE_REPORT.md). The new frozen corpus is not used to retune this release. A successful job or review-required partial output is not a correct extraction. These held-out cases are now exposed for future development; another independent set is required after any future tuning.

No real documents, owner expectations, private screenshots or credentials are included. No external generation, profile auto-confirmation or Phase 7/8 implementation.
