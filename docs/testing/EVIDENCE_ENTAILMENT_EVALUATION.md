# Phase 6.6.4 — multilingual evidence entailment component

[Frozen manifest](results/phase664-entailment-manifest.json) contains 12 semantic families / 36 authored claim pairs: nine development, nine validation and eighteen final-heldout. Translations are correlated and are not independent intents. This is synthetic component evaluation, not independent human annotation or question-to-claim conversion. No thresholds were tuned on final-heldout results.

[Actual offline mDeBERTa outputs](results/phase664-model-nli.json): argmax classification 31/36 overall; English 11/12, Hindi 9/12, Hinglish 11/12. Tests include employer substitution, unsupported awards, quantities, aspiration versus completion and both negation polarities. Model errors remain recorded with all probabilities; no failed example was removed or relabelled.

Cold initialization 13,971.57 ms; 18 batches had median 6,965.91 ms / p95 14,142.50 ms. Sampled peak RSS 1,359,613,952 bytes, total CPU 263 seconds, wall time 150.92 seconds. Resource contention occurred near the end; these are not isolated capacity figures. The model is not adopted for automatic support decisions. An entailment label is not official authenticity or an admission/visa determination.

Runtime deterministic support now rejects unknown constraints in all scripts and checks negation polarity in both directions, including Hinglish `nahi/nahin`. It remains conservative lexical screening, not a complete relation or contradiction reasoner. Implicit cross-document conflicts and high-recall native-language paraphrases remain open.

Official model: [mDeBERTa MNLI/XNLI](https://huggingface.co/MoritzLaurer/mDeBERTa-v3-base-mnli-xnli); upstream MIT declaration. Revision and verified hashes are in [preflight](results/phase664-model-preflight.json). No model code, pickle weights, owner documents, paid calls or private indexing were used.

Binary entailment versus abstention is34/36 in this small component test: one Hindi false acceptance (entailment probability0.9189) and one Hindi false rejection. The31/36 figure measures three-way labels; neutral-versus-contradiction differences also count there. No threshold was tuned to erase these failures. Current scoped structured conflict detection is separate from this unadopted model and is limited to explicit confirmed organization/predicate/date-scope metadata within authorized candidates.
