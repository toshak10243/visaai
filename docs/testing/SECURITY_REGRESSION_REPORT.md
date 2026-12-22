# Local security regression

## Phase 6.6.2 checkpoint — 22 December 2026

Read [current acceptance](../planning/PHASE662_ACCEPTANCE.md) for scoped results and unresolved defects. Current DigiAbroad URL is http://localhost:3001/documents because3000 belongs to another repository. Use `python scripts/acceptance-local.py status --frontend-port 3001`. Keep real indexing and external generation disabled; no new owner-document authorization or real sample was exercised. All prior gates remain open.

Separate support outcomes are unverified heuristics, not entailment or factual confidence. New retrieval heldout rejects53/75negatives but accepts22unsupported queries; positives75/75, while old development rejects30/120valid queries. New OCR fields618/624 coexist with264/324ordered table cells and107/120classification. Future consumers require explicit confirmed facts and manual support checks; no Phase7/8 or final accuracy/production approval. Observed timings do not establish controlled per-stage speedups, peak RAM reductions or capacity. Historical reports below stay unchanged.

17 December 2026. Authorized localhost/synthetic scope, baseline `9377bf6`. This is not penetration-test certification.

Executed isolated PostgreSQL auth suite: 55 checks covering hashed OTP limits/replay, encrypted mail, session rotation/reuse/multi-device expiry, consent, invitations/admin restrictions and reset concurrency. Isolated vault suite: 43 checks for encryption/integrity, ownership, version/replacement preservation, quota races and fenced jobs. Its parser/transport fixtures are distinct from the 34 actual live ClamAV checks, including safe EICAR handling. No real malware or owner-data mutation was used.

Current full backend suite exercises owner/assigned-consultant/admin authorization, source-fetch allowlists and unsafe-address denial, HTML escaping, private reports, monetary validation and current confirmed-evidence gates. Live stakeholder checks additionally cover recipient-only links, invalid files, expiry/reissue/revocation, concurrent one-use redemption and callback encryption/revision/assignment revocation. The fragment is removed from the address bar; merely inspecting a link does not consume it. These scoped checks do not prove all possible injection or SSRF bypasses absent.

Two client authentication races were reproduced before fixing; see BUG_FIX_REGISTER.md. Access tokens remain memory-only and refresh cookies HttpOnly; no long-lived access credential was moved into browser storage. Cookie/state/PKCE validation, legal production signup restriction, current clean-file security gate and explicit OCR confirmation stay enabled.

Google local initiation confirms configured callback, client consistency, random state, S256 challenge and state/verifier cookies. No provider account authorization or token exchange was completed on the owner's behalf. Existing-password secure linking remains required for an unlinked existing account.

Production dependency audit found one moderate nested semver advisory; only a compatible patch update is in scope. Final audit: backend production and frontend full dependency sets report zero known findings. Backend development tooling retains 25 entries (3 low/20 moderate/2 high), including exact-pinned MAU undici/tmp and test-tool chains; forced downgrades are not applied. Exact details are in the stabilization acceptance report. No blind major upgrades or suppression of valid findings.

Reserved example.test mail is erased/expired before SMTP in local acceptance mode, including signup/recovery; real scheduled reminders remain disabled. No new real inbox, external AI, WhatsApp conversation, payment or university submission test was made. All API/provider keys and historical AI approval/usage ledgers remain private and unchanged.

Open: credential rotation and controlled key migration; approved legal/retention policy; production TLS/proxy/distributed limits; live shared storage/IAM; off-host disaster recovery; full manual security review; owner Google/inbox and physical-device acceptance. Tiny local query plans and isolated restore do not close these gates.
