# Project Status and Handoff

Last updated: 18 December 2026

This is the first status document a future agent should read after
`AGENTS.md`. Update it whenever implementation, deployment, integration, or
submission status changes.

## Current objective

Complete NetCircle for Stellar Build Your Bridge with:

- a working judge-facing demo;
- verified Soroban contract behavior;
- Stellar testnet evidence;
- verified Fystack sandbox usage if sponsor-track eligibility is claimed;
- an accurate public repository and submission package.

Internal target: submit on 19 December 2026 evening. Treat 20 December 2026 as
buffer and confirm the exact official deadline time.

## Implemented

### Netting engine

- Deterministic TypeScript engine in `packages/netting-engine/`.
- USDC minor units with `bigint`.
- Dual-approval, dispute, currency, bucket, settled, and cancelled exclusions.
- Zero-sum positions, residual deposits/payouts, gross-flow reduction, and
  canonical payload.
- Circular fixture: $400k gross to $60k residual.
- Branching fixture: $460k gross to $110k residual.

### Soroban contract

- Registry and escrow in `contracts/netcircle/`.
- Dual approval, dispute/resolve, reservation, consent, recomputation, exact
  deposits, atomic settlement, cancellation, refunds, exposure caps, deadlines,
  events, typed errors, and TTL extension.
- Contract compiled and unit tests passed on 17 December 2026.
- Release WASM built for `wasm32v1-none` (the `wasm32-unknown-unknown` build
  was rejected by testnet simulation with `WasmVm InvalidAction`).
- Deployed to Stellar testnet on 18 December 2026 (see Verified evidence).
- `Cargo.lock` pins `ed25519-dalek 2.2.0`.

### Web dashboard

- Zero-dependency local dashboard in `apps/web/`.
- Circular and branching scenarios.
- Approval, dispute, exclusion, consent, deposit, settlement, cancel/refund,
  and audit-trail demonstration.
- Fystack status endpoint without secret disclosure.

### Fystack adapter

- Server-side configuration boundary.
- Honest `not_configured`, `invalid_configuration`, and
  `configured_unverified` states.
- Batch-payout input and idempotency validation.
- Operational calls fail closed until sandbox verification.

## Verified evidence

As of 18 December 2026:

- engine and web tests: 24/24 passed in the integrated build;
- Soroban contract tests: 8/8 passed;
- release WASM: built successfully;
- public repository pushed to GitHub;
- README rewritten judge-facing;
- complete design and agent documentation added under `docs/`;
- main testnet contract `CCONWIPM2UERBU53TLPFRX4IBYY634AZUN6VKLHZJTUFBOIPY6HGU6OQ`
  initialized with Circle testnet USDC SAC
  `CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA`, exposure cap
  100,000 USDC, deposit window 86,400s; config read back on-chain and matched.
  Deploy tx `e5141207468985b67aed03e8776a6aee31119d866fb0d097cbac2bba15947005`,
  initialize tx `cfd30eef1000f431ac9a068ce95e3a69b714b5fa12701d77324eeea382ae7f94`;
- smoke instance `CAJ3WOGLM6P3RKCP45E43Z4YMVCWU2M373HFMXSXHYBKX7PXK7EYQY5J` (same WASM)
  with mintable test token `NCTEST`
  (`CAATKVNWVPQVBSZA5DGDSJSSABABWW2T7EKNHTTG6U534WXKPCF6NNG7`), 240s windows:
  happy cycle A→B 100, B→C 80, C→A 60 settled with A depositing exactly 40 and
  B/C receiving 20 each (settle tx
  `f3cbb1c355ca20632605c18c9751eea3bd9a16b35200b5e10ba1d262dbd0b38c`); a disputed
  25-token invoice was excluded; failure cycle A→B 100, C→B 50, B→D 80, D→C 30
  had A deposit 100, C withhold 20, then cancel after the deposit deadline with
  A refunded in full (cancel tx
  `d9dc818033e71f1c63b141e181075546aa4b63c286b15fd2ed1257c3fced412e`). Final
  balances matched expectations exactly. Full transaction list is in the
  operator's local testnet state record; key hashes above are the public proof.

Re-run tests before relying on these numbers after code changes.

## Not yet done

### P0: Testnet deployment

- [x] Install or confirm Stellar CLI.
- [x] Prepare funded testnet admin.
- [x] Confirm testnet USDC SAC contract ID.
- [x] Deploy contract.
- [x] Initialize contract.
- [x] Record contract ID and deployment/initialization transactions.
- [x] Run happy-path smoke scenario.
- [x] Run cancel/refund smoke scenario.
- [x] Publish verified evidence in README and this handoff.

### P0: Fystack sandbox

- [ ] Obtain sandbox access.
- [ ] Verify official API documentation and Stellar/USDC capability.
- [ ] Implement treasury operation.
- [ ] Implement policy check.
- [ ] Implement batch payout with persisted idempotency.
- [ ] Test success, failure, timeout, and retry behavior.
- [ ] Record non-secret sandbox evidence.
- [ ] Update public claims only after verification.

### P0: Submission readiness

- [ ] Confirm solo/team composition.
- [ ] Confirm Stellar Passport and GitHub connection for every team member.
- [ ] Confirm exact submission deadline and track eligibility.
- [ ] Confirm whether main-track and sponsor-track entry can coexist.
- [ ] Record demo video.
- [ ] Finalize submission copy.
- [ ] Fresh-clone test.
- [ ] Submit internally on 19 December 2026 evening.

### P1: Product integration

- [ ] Wire dashboard to deployed contract or indexer.
- [ ] Add wallet authorization flows.
- [ ] Persist operator cycle selections and audit records.
- [ ] Add transaction pending, failure, and reconciliation states.
- [ ] Separate admin, operator, and dispute-resolver roles.

## Blockers and unknowns

- Fystack sandbox account/API access not yet confirmed.
- Exact Build Your Bridge deadline time not yet confirmed.
- Solo/team status and build hours not yet confirmed.
- Stellar Passport/GitHub status for all team members not yet confirmed.
- Initial dense SME community for production validation not yet identified.

## Next-agent instructions

1. Read `AGENTS.md`, `docs/README.md`, and this file.
2. Check `git status` and preserve unrelated changes.
3. Re-run relevant tests before changing status claims.
4. Prioritize P0 work in order: Fystack verification,
   submission readiness.
5. Do not invent endpoints, contract IDs, transaction hashes, or eligibility.
6. Update this file with dated evidence as work completes.
7. Keep the root README judge-facing; put internal detail in `docs/`.

## Repository map

```text
AGENTS.md                         Agent rules and required reading
README.md                         Judge-facing project entry point
apps/web/                         Dashboard, server, Fystack adapter
contracts/netcircle/              Soroban registry and escrow
packages/netting-engine/          Deterministic netting engine
docs/                             Complete design and handoff record
```
