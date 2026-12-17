# NetCircle

**Clearing network for cross-border SME trade payables on Stellar.**
Circular trade debts are cancelled multilaterally; only the residual moves in USDC.

> Multilateral netting is proven in corporate treasury. NetCircle brings it to cross-border SME trade payables, with dual-approved invoices and residual-only USDC settlement on Stellar.

Built for **Stellar Build Your Bridge** (Payments & Remittances / PayFi, Fystack sponsor track).

## The honest demo claim

- Perfect-circle fixture: **$400k of obligations settled with $60k of residual movement — 85% less gross payment flow in this demo.**
- Messy branching fixture: **$460k → $110k residual — 76.08% less gross payment flow**, with four net debtors and four excluded invoices.
- This is **not** a claim of 85% cash or liquidity saved. Sequential bilateral payment can reuse the same cash. The honest wins are fewer cross-border transfers, less FX spread and fees, and no chain-delay risk while waiting for the previous payer.

## How it works

1. An invoice is proposed to the Soroban registry with payer, payee, amount, due bucket, and a document hash. The document itself stays off-chain.
2. The invoice becomes active only after **both payer and payee approve**. Either side can dispute; disputed invoices are excluded with a visible reason.
3. An operator proposes a cycle selection. The selection is recorded for audit, and **every participant must consent to the cycle before invoices are locked**.
4. The deterministic TypeScript netting engine computes net positions. The contract recomputes and verifies positions at commit; the canonical payload hash is recorded on-chain.
5. Net debtors deposit exactly their residual into Soroban escrow before a short deadline.
6. Settlement is all-or-nothing: complete residual is distributed atomically; incomplete residual means cancel after deadline, full refund, and invoices become active again.

Amounts everywhere are USDC minor units: **1 USDC = 10,000,000 minor units (7 decimals)** in the engine (`bigint`), contract (`i128`), and UI formatting.

## Repository layout

```text
apps/web/                  Local interactive demo dashboard + Fystack adapter (server-side)
contracts/netcircle/       Soroban registry + escrow contract (Rust)
packages/netting-engine/   Deterministic netting engine, fixtures, tests
docs/                      Architecture, demo script, devil's-advocate fixes, submission checklist
```

## Run the demo

No external dependencies are required for the web demo.

```bash
cd apps/web
npm start
# open http://localhost:4173
```

Run tests:

```bash
cd packages/netting-engine && npm test
cd apps/web && npm test
```

Contract tests require a Rust/Soroban toolchain:

```bash
cd contracts/netcircle
cargo test
```

## Current status — read this before judging

- ✅ Netting engine, both fixtures, exclusion reasons, canonical payload: implemented and tested.
- ✅ Local dashboard: registry/approval/dispute, participant consent, cycle builder, perfect + messy results, escrow settle, debtor-withholds → cancel/refund, audit trail.
- ✅ Soroban contract: **compiled and unit-tested 17 Dec 2026** — `cargo test` 8/8 pass, release WASM builds (53 KB). `Cargo.lock` is committed on purpose: a fresh resolve pulls `ed25519-dalek 3.0`, which breaks `soroban-env-host 22.1.3` testutils; the lockfile pins `ed25519-dalek 2.2.0`. **Not yet deployed to testnet** — no contract ID is claimed yet.
- ⚠️ Fystack: server-side adapter and honest `not_configured` status are implemented. **No Fystack API call has been made yet** and no endpoint has been invented. Sandbox credentials and endpoint verification are still required; see `docs/architecture.md`.
- ⚠️ Legal: MVP is a consent + settlement mechanism. It is **not** automatic legal novation or set-off. A master netting agreement and jurisdiction review are required for production.

## Prior art

Multilateral netting is not new. **Cycles** builds it as a core product for groups/invoices and trading firms, and **Paygrid** provides netting for stablecoin payment service providers. NetCircle does not claim to be first. The differentiation is the segment and rail: cross-border SME trade payables (LatAm–APAC–Türkiye), dual-approved invoice registry on Soroban, participant consent per cycle, residual-only USDC settlement on Stellar, and Fystack treasury/policy for participants.

## Cold start

Netting only works when the network is dense enough to form cycles. The wedge is not selling to isolated SMEs one by one; it is one already-transacting community — a B2B marketplace, exporter association/cooperative, distributor network, or corporate group — where buyer–supplier invoices already overlap.

## Docs

- [Architecture](docs/architecture.md)
- [Demo script](docs/demo-script.md)
- [Devil's-advocate fixes](docs/devil-advocate-fixes.md)
- [Submission checklist](docs/submission-checklist.md)
