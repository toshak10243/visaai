# Phase 6.6.5 — complete targeted failure audit

24 December 2026, baseline `0973744`. Historical truth and results remain unchanged.

| Group | Observed cause / actual outcome |
| --- | --- |
| Three exposed spacing errors | Primary OCR fused a word/digit boundary despite high confidence. Upright crop recognizer recovered the printed space in all three diagnostic files. Primary history stays unchanged; alternative evidence is not automatic correction. |
| Two earlier heldout spacing errors | These are now exposed development cases. Upright crops recover the printed institution space. Do not relabel as independent. |
| Two earlier heldout numeric cells | Primary line orientation produced `06` at ~0.99996 confidence. Upright original crop reads `90`; inverted reads `06`. A confidence-only trigger misses the issue. General bounded short-numeric review replaces no digits automatically. |
| 38 rejected Hindi positives | 26 now include their historical gold source; 12 still abstain. Unknown constraints are retained instead of globally lowering semantic thresholds. Every case is in the linked JSON. |
| Five rejected Hinglish positives | Three recover, two remain. Unsupported query rejection stays 100/100 on the old exposed set. |
| New retrieval first pass | Gold source found for 150/150 positives, but ten Hinglish positive cases include extra cross-record evidence. Strict accepted-source-set correctness 140/150. Frozen single-source annotations may underdescribe some broad-topic questions; no post-hoc gold expansion. |
| New authored heldout documents | 15/18 fields, 30/39 cells. Fee receipt UNKNOWN/three missing fields; native loan table absent. Raw specialized categories and parent families are reported separately. No tuning of these first-pass results. |

[All old Hindi/Hinglish outcomes and traces](results/phase665-exposed-support.json), [numeric/spacing crop observations](results/phase665-known-region-diagnosis.json), [fresh exposed OCR](results/phase665-exposed-documents.json), [new document first pass](results/phase665-new-documents-first-pass.json), [new multilingual first pass](results/phase665-new-retrieval-first-pass.json).

Implementation failures are not passed tests: forced acceptance mode initially denied three offline mock-provider assertions; test-only isolation corrected the harness. Auth fixture synthetic-email suppression and populated browser fixture timeout are explicitly recorded, with final outcomes in [acceptance](../planning/PHASE665_ACCEPTANCE.md). An ordinary inventory initially used the legacy output label; its new observation was moved to a Phase665 artifact and the historical tracked result restored. No historical performance or accuracy evidence was silently replaced.

All blocked full-index/security/outage groups stay open. New scoped unit/UI checks are not claims to have executed those operations. No owner document, annotation, credential or screenshot is included here.
