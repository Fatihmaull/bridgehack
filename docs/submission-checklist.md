# NetCircle — Submission Checklist (Stellar Build Your Bridge)

- **Internal target: submit 19 Dec 2026 night (WIB).** 20 Dec is buffer for
  fixes only — no new features.
- **Official deadline: 20 Dec 2026, exact hour UNCONFIRMED.** Confirm the hour
  and timezone from the official Build Your Bridge page/DoraHacks listing
  before 19 Dec; do not assume end-of-day WIB. Until confirmed, treat
  19 Dec night as the real deadline.
- Status snapshot 17 Dec 2026: engine + web local (24/24 tests); contract
  **compiles, 8/8 unit tests pass, release WASM builds** (Cargo.lock pins
  ed25519-dalek 2.2.0 — fresh resolve breaks soroban-sdk 22 testutils);
  not yet deployed to testnet; Fystack adapter unverified / not configured,
  no API call yet. This checklist is ordered by critical path.

## P0 — Blockers (submission is not credible/eligible without these)

### Accounts & eligibility
- [ ] Confirm solo vs. team + final member list
- [ ] **Stellar Passport** connected for every member, linked to the correct
      **GitHub** account (verify the link actually shows, don't assume)
- [ ] Build Your Bridge registration confirmed on the official platform
- [ ] Confirm official deadline **date + hour + timezone**; write it here: `____`
- [ ] Re-read track/sponsor requirements (incl. Fystack track rules): what
      counts as "using" the sponsor API, required form fields, video length

### Repo
- [ ] Public GitHub repo live: `https://github.com/Fatihmaull/bridgehack`
      (branch `main`) — verify it opens logged-out / incognito
- [ ] No secrets in repo or history (API keys, seed phrases, `.env`); `.env.example` only
- [ ] README complete: problem, mechanism, architecture, how to run,
      **prior art Cycles/Paygrid**, claim wording ("less gross payment flow"),
      legal set-off disclaimer, MVP limits, honest status section
- [ ] Fresh-clone test: someone (or a clean dir) can install + run engine tests
      + web demo from README alone

### Contract → testnet (compiled + tested 17 Dec; NOT yet deployed)
- [x] Rust + Soroban toolchain available (`cargo` present) — done 17 Dec
- [x] Contract compiles; unit tests pass 8/8 (dual approval, dispute
      exclusion, consent lock, deposit-exact-residual, atomic settle,
      cancel/refund, exposure cap) — verified 17 Dec 2026
- [ ] Deploy to Stellar **testnet**; record **contract ID**: `____`
- [ ] Fund test accounts; USDC SAC trustlines set up; amounts verified at
      **7 decimals** (1 USDC = 10,000,000 minor units)
- [ ] End-to-end testnet run from empty state: propose → dual approve →
      dispute exclusion → consent → commit result + hash → deposit residual →
      settle; record **tx hashes**: `____`
- [ ] Cancel/refund path exercised on testnet (non-deposit → refund → invoices
      active again); record tx hash: `____`
- [ ] Contract ID + tx hashes added to README and submission form

### Fystack (currently unverified / not configured — sponsor-track risk)
- [ ] Fystack sandbox account + API credentials obtained
- [ ] Adapter configured; **first real sandbox API call succeeds** (log/screenshot kept)
- [ ] Treasury/policy/batch-payout path used in the actual demo flow, not just a stub
- [ ] If sandbox is blocked: escalate early (sponsor Discord/support), document
      the blocker, and prepare the honest fallback narration — do **not** fake
      integration in video or form

### Demo & video
- [ ] Demo runs end-to-end from empty state, twice in a row, without manual fixes
- [ ] Both fixtures shown: locked demo **$400k → $60k** and messy **$460k → $110k**
- [ ] Dispute exclusion, consent-per-cycle, and cancel/refund visible on screen
- [ ] 90-second video recorded per `demo-script.md`; audio intelligible;
      claim wording checked ("less gross payment flow", Cycles/Paygrid named)
- [ ] Video uploaded (unlisted/public per rules); link opens logged-out: `____`
- [ ] Backup: screenshots/GIFs of key states in repo in case video/link fails

## P1 — Should have (do after P0, before polish)

- [ ] Submission form draft filled early (title, description, track, repo,
      contract ID, video) — don't first-open the form on 19 Dec night
- [ ] Pitch text consistent everywhere: README = form = video = docs
      (no "liquidity saved", no invented-netting claim, no testnet/Fystack
      claim beyond what's demonstrated)
- [ ] Architecture diagram in README matches `docs/architecture.md` status
- [ ] Judge Q&A rehearsed from `demo-script.md` (prior art, cold start, legal,
      privacy, operator trust, what's-actually-built)
- [ ] Exposure cap + exclusion reasons visible in UI/audit trail
- [ ] License file in repo; third-party assets/fonts credited if any

## P2 — Only if time remains after submitting early

- [ ] UI polish, animations, empty/error states
- [ ] Extra fixture or partial-settlement teaser (roadmap-labelled, not claimed)
- [ ] Social post / community share

## Submission sequence (19 Dec)

1. [ ] Freeze code; tag the submission commit
2. [ ] Final fresh-clone run + testnet smoke check
3. [ ] Submit form with repo, contract ID, tx hashes, video link
4. [ ] Screenshot/save submission confirmation + timestamp
5. [ ] Verify every submitted link logged-out
6. [ ] 20 Dec: buffer only — fix broken links/form errors, no feature changes
       unless the rules explicitly allow updates before the confirmed deadline

## Known unknowns to close ASAP

- [ ] Official deadline hour/timezone (20 Dec) — unconfirmed
- [ ] Solo/team + Passport/GitHub status per member — unconfirmed
- [ ] Fystack sandbox access — not yet obtained/verified
- [x] Rust toolchain for contract compile — resolved 17 Dec (see Cargo.lock pin)
