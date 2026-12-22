# Phase6.6.4 exhaustive root-cause audit - before model/technique selection

Baseline fb27410096c8259f191f019fe349963a7b6f93ad. Previous held-out samples are now exposed development cases. Original outputs/truth/hashes remain unchanged. [All individual failures](results/phase664-failure-audit-before.json) enumerate106 scalar outcomes,113 ordered cells,22 numeric associations,two classifications and20 queries. Numeric/classification categories overlap scalar errors and must not be added as independent defects.

| Root cause | Affected observations | Evidence / planned general correction |
| --- | --- | --- |
| Generated OCR row separator leaks into value |97 scalar values | Actual label/value fragments contain no pipe; associate evidence-preserving field views instead of stripping signs/identifiers. |
| Compact ACADEMICTRANSCRIPT blocks specialized dispatch |6 missing fields /2 files; overlaps2 classifications | Heading plus independent student/institution/subject context, never upload-category proof. |
| Generated delimiter plus OCR token spacing |3 scalar values | Original says Bank7 in OCR; remove only known generated delimiter. Do not invent missing spaces to satisfy expected data; evaluate local secondary evidence. |
| Native header/context or cell boundaries |72 ordered cells | Native PDF already has readable text. Missing generic table headers / fragments, not unreadable image. Compare native geometry before OCR/models. |
| Empty cell dropped and subsequent row shifted |25 ordered cells | Filtering empty strings discards real column positions. Preserve empty cells and align original token coordinates. |
| Wrapped cell continuation omitted |16 ordered cells | Original continuation token present, parser ignores standalone nonnumeric line. Join only supported nearby same-column fragments, preserve both sources. |
| Query morphology/transliteration/support mismatch |20 valid queries:1English/10Hindi/9Hinglish | Candidate ranks usually correct; every missing Latin term is treated as concrete unsupported attribute. Separate query normalization, topic intent and relation safeguards; compare multilingual reranker and NLI rather than lowering global cosine threshold. |

Five representative synthetic files were reprocessed locally before selection: compact heading, omitted empty cell, wrapped subject, wrapped financial description and native generic amount table. No real student file was read. Full raw diagnosis stays ignored/private; public audit includes synthetic expected/actual values only. Stage attribution is evidence-based; a found number is not an associated cell, and a source reference is not issuer authenticity.

Implementation/evaluation outcomes will be recorded separately after regression. No test is passed in advance. Existing blocked synthetic-index journeys remain blocked; no index activation or external generation is authorized here.
