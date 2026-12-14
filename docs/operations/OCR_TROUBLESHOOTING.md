# OCR troubleshooting and recovery

- Security approval required: inspect document/version status and real scan result. Start/update ClamAV; use existing eligible security Retry action. Never set READY via SQL or enable unscanned bypass.
- Model unavailable/integrity mismatch: run the explicit verification/setup script; check reviewed version/hash/provenance. Requests never download a model. Do not fabricate output.
- Worker busy: request remains in durable queue with bounded retry; do not add competing unlimited workers.
- Processing unavailable/timeout: original stays encrypted; inspect sanitized job status, limits and private worker availability. Parent kills a stuck OCR process; a subsequent request creates a new bounded process. No successful result is published without the active claim/source checks.
- Changed/replaced/deleted document: reload. Old result access is denied on deletion; historical non-current results cannot mutate current review/profile. No source or key is reset automatically.
- Ambiguous date/number, unsupported template/table or uncertain quality: compare original, correct/mark unavailable or request expert review. OCR success is not issuer verification. Do not infer missing CGPA scales or dates.
- Profile update rejected: choose the correct existing owned record, current confirmed review and latest portfolio revision; honor Phase 2 grading/date/required-field validation. Account identity updates belong to secure settings.
- External AI disabled: expected. Do not add paid keys or flip a flag to bypass consent, quota/pricing and privacy review.

Results/history and backups remain subject to approved retention; no immediate irreversible-erasure promise. Live services are local development processes, not production certification. Browser checks and all earlier infrastructure/legal/load gates remain open.
