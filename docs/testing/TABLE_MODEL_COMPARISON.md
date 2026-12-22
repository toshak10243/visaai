# Phase 6.6.4 — table model component evaluation

[Actual detections and timings](results/phase664-model-table.json) cover five exposed synthetic pages. On full pages, predicted row counts were 18, 13, 18, 9 and 14 against three annotated rows each. Explicit oracle table crops yielded 3, 4, 3, 3 and 3 rows. Column counts on crops were 3, 4, 3, 5 and 4. Cropping is disclosed oracle information and is not automatic table detection. Counts do not measure ordered cell/value accuracy.

Warm median latency was 1,118.98 ms, p95 2,246.57 ms across ten inferences; sampled peak RSS 783,331,328 bytes. This is a small component sample. An initial Transformers API mismatch rejected a constructor keyword before inference; passing the verified configuration object resolved compatibility without enabling pretrained-backbone downloads or remote code. Three unexpected batch-normalization tracking counters were reported during loading; no learned tensor mismatch was reported. Compatibility warnings are not evidence of model accuracy.

The structure model is not adopted automatically. Native coordinate fragments, explicit empty cells and bounded same-column continuation preserve existing evidence and address demonstrated parser defects without model hallucination. Merged/spanning or ambiguous cells require review. Full detector-to-structure-to-OCR ordered cell comparison, naturally annotated bilingual complex tables and larger unseen layouts remain unverified.

Pinned model/revision/license and file digests are in [preflight](results/phase664-model-preflight.json); [official model](https://huggingface.co/microsoft/table-transformer-structure-recognition).

[Ordered cell association using cached real OCR boxes](results/phase664-model-table-cells.json) additionally scores three exposed pages: full-page 1/27 cells, oracle crops 15/27 cells. This component result preserves all predictions and does not substitute annotated values. Missing/extra rows and columns count against ordered matching. The oracle result cannot be advertised as end-to-end accuracy.
