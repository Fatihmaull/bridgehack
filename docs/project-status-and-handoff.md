# Project Status and Handoff

Last updated: 17 December 2026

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
- Release WASM built at approximately 53 KB.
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

As of 17 December 2026:

- engine and web tests: 24/24 passed in the integrated build;
- Soroban contract tests: 8/8 passed;
- release WASM: built successfully;
- public repository pushed to GitHub;
- README rewritten judge-facing;
- complete design and agent documentation added under `docs/`.

Re-run tests before relying on these numbers after code changes.

## Not yet done

### P0: Testnet deployment

- [ ] Install or confirm Stellar CLI.
- [ ] Prepare funded testnet admin.
- [ ] Confirm testnet USDC SAC contract ID.
- [ ] Deploy contract.
- [ ] Initialize contract.
- [ ] Record contract ID and deployment/initialization transactions.
- [ ] Run happy-path smoke scenario.
- [ ] Run cancel/refund smoke scenario.
- [ ] Publish verified evidence in README and this handoff.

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
- Testnet deployment evidence does not yet exist.
- Exact Build Your Bridge deadline time not yet confirmed.
- Solo/team status and build hours not yet confirmed.
- Stellar Passport/GitHub status for all team members not yet confirmed.
- Initial dense SME community for production validation not yet identified.

## Next-agent instructions

1. Read `AGENTS.md`, `docs/README.md`, and this file.
2. Check `git status` and preserve unrelated changes.
3. Re-run relevant tests before changing status claims.
4. Prioritize P0 work in order: testnet evidence, Fystack verification,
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
