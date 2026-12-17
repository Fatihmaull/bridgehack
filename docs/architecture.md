# Architecture

## Overview

NetCircle has three implemented layers and one integration boundary:

1. a deterministic TypeScript netting engine;
2. a Soroban invoice registry and residual escrow contract;
3. a zero-dependency web dashboard and local server;
4. a server-side Fystack adapter whose operational API calls remain disabled
   until sandbox verification.

```text
Participants / operator
          │
          ▼
┌──────────────────────┐      ┌────────────────────────┐
│ Web application      │─────►│ Netting engine         │
│ registry, consent,   │      │ eligibility, positions,│
│ escrow, audit trail  │      │ canonical payload      │
└──────────┬───────────┘      └───────────┬────────────┘
           │                              │ proposed result
           ▼                              ▼
┌──────────────────────────────────────────────────────┐
│ Soroban contract                                     │
│ dual approval · dispute · reservation · consent      │
│ position recomputation · escrow · settle · refund    │
└──────────────────────────┬───────────────────────────┘
                           │ residual USDC
                           ▼
                    Stellar settlement

Server-side Fystack adapter ──► business treasury / policy / batch payout
                                (operational calls pending verification)
```

## Component responsibilities

### Netting engine

Path: `packages/netting-engine/`

The engine is pure TypeScript with no network or storage dependency. It:

- validates invoice IDs, parties, and positive amounts;
- separates eligible and excluded invoices;
- computes payable, receivable, and net position per participant;
- verifies the zero-sum invariant;
- derives residual deposits and payouts;
- calculates gross-flow reduction in basis points;
- emits a canonical payload for hashing and audit.

See [netting-engine.md](netting-engine.md).

### Soroban contract

Path: `contracts/netcircle/`

One contract combines registry and escrow for the MVP. It is the authority for:

- invoice approval and dispute state;
- cycle reservation and participant consent;
- recomputation of net positions;
- exact residual deposits;
- escrow balance and atomic settlement;
- cancellation, refunds, and invoice reactivation;
- exposure caps and deadlines.

See [smart-contract.md](smart-contract.md).

### Web application

Path: `apps/web/`

The dashboard demonstrates the full product flow with local state and two
fixtures. The Node server serves static assets and exposes
`GET /api/fystack/status`. It does not yet submit Soroban transactions.

See [web-application.md](web-application.md).

### Fystack adapter

Path: `apps/web/server/fystack-adapter.mjs`

The adapter isolates credentials and provider operations from browser code. It
currently validates configuration and payout input, reports honest status, and
refuses operational calls until the real sandbox surface is verified.

See [fystack-integration.md](fystack-integration.md).

## End-to-end flow

1. A debtor or creditor proposes an invoice with a document hash.
2. Both parties approve. Either may dispute before lock.
3. The operator selects eligible invoices in one due bucket.
4. The contract reserves selected invoices and records the selection hash.
5. The engine computes positions and exclusions.
6. Every participant reviews the cycle and consents.
7. The operator commits positions and the result hash.
8. The contract recomputes positions from reserved invoices. A mismatch fails.
9. Invoices lock and the deposit deadline begins.
10. Net debtors deposit exact residual USDC into escrow.
11. When funding is complete, settlement pays all net creditors atomically.
12. If funding is incomplete, cancellation refunds deposits and reactivates
    invoices.

## Data and trust boundaries

- Invoice documents: off-chain with participants or their document systems.
- Document hashes: registered on-chain for integrity attestation.
- Invoice metadata and positions: visible to cycle participants and, when the
  contract is deployed, on-chain.
- Engine result: recomputable by anyone with the eligible invoice set.
- Contract: authority for state transitions and escrow.
- Fystack credentials: server environment only.
- Browser: never receives provider secrets.

## Money representation

All layers use USDC minor units:

```text
1 USDC = 10,000,000 minor units
```

- TypeScript engine: `bigint`
- Soroban contract: `i128`
- Fystack payout boundary: decimal strings with at most seven decimal places
- UI: formatting only; never authoritative arithmetic

## Deployment shape

Current MVP:

- local static dashboard and Node server;
- local deterministic engine;
- Soroban contract compiled and unit-tested;
- testnet deployment pending;
- Fystack sandbox verification pending.

Target hackathon deployment:

- dashboard connected to the deployed testnet contract or accompanied by
  recorded testnet transaction evidence;
- contract ID and transaction hashes recorded in the handoff and README;
- verified Fystack sandbox treasury/policy/batch-payout evidence;
- reproducible local run instructions.

Production would additionally require identity/KYB, participant agreements,
persistent off-chain indexing, monitoring, key management, role separation,
privacy design, and jurisdiction-specific legal review.

## Architectural decisions

- One registry-plus-escrow contract for MVP simplicity.
- Off-chain calculation with on-chain recomputation, rather than trusting a
  submitted result.
- No mandatory database in the MVP.
- All-or-nothing settlement rather than partial settlement.
- Hash-only invoice documents.
- Single-currency USDC cycles before FX or multi-currency netting.
- Provider integration isolated behind a server-side adapter.

Rationale and trade-offs are recorded in
[decisions-and-risks.md](decisions-and-risks.md).
