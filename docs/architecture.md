# NetCircle Architecture

NetCircle is a clearing network for cross-border SME trade payables. SMEs
register invoices they owe each other, both sides approve each invoice, a
deterministic engine computes every participant's net position for a settlement
cycle, and only the residual moves as USDC on Stellar.

## System overview

```text
┌─────────────────────────────┐
│ Web application             │  Invoice registry, cycle consent,
│ apps/web                    │  net positions, escrow, audit trail
└──────────────┬──────────────┘
               │
┌──────────────▼──────────────┐
│ Netting engine              │  Deterministic TypeScript, BigInt minor
│ packages/netting-engine     │  units, exclusion rules, zero-sum check
└──────────────┬──────────────┘
               │ cycle result
┌──────────────▼──────────────┐      ┌──────────────────────────────┐
│ Soroban contract            │◄────►│ Fystack adapter              │
│ contracts/netcircle         │      │ Treasury, policy, and batch  │
│ Registry + residual escrow  │      │ residual payout interface    │
└─────────────────────────────┘      └──────────────────────────────┘
```

## Netting engine

The engine is pure and deterministic: the same eligible invoices always produce
the same net positions and canonical cycle payload.

- Amounts are USDC minor units represented as `bigint`:
  **1 USDC = 10,000,000 minor units**.
- An invoice is eligible only when it is active, approved by both payer and
  payee, denominated in the cycle currency, and assigned to the cycle's due
  bucket.
- Ineligible invoices are excluded with an explicit reason, such as disputed,
  not dual-approved, wrong currency, or wrong due bucket.
- Net positions must sum to exactly zero. A non-zero-sum result is rejected.
- The demo includes a six-SME circular network ($400k gross obligations, $60k
  residual) and an eight-SME branching network ($460k gross obligations, $110k
  residual).

## Soroban contract

One contract combines the invoice registry and residual escrow. It supports:

- invoice proposal with payer, payee, amount, due bucket, and document hash;
- separate payer and payee approval before an invoice becomes active;
- dispute and dispute resolution;
- settlement-cycle creation from eligible invoices;
- explicit consent from every participant before invoices are locked;
- on-chain recomputation and verification of net positions at commit;
- exact residual deposits from net debtors;
- atomic distribution to net receivers once escrow is fully funded;
- cancellation after the deposit deadline, full refunds, and invoice
  reactivation;
- participant exposure caps.

### Contract invariants

1. An invoice becomes active only after both payer and payee approve it.
2. Disputed, unapproved, wrong-currency, and wrong-bucket invoices cannot enter
   a cycle.
3. Net positions in a committed cycle sum to zero.
4. No participant's invoices are locked before that participant consents to the
   cycle.
5. Escrow cannot settle until every net debtor has deposited in full.
6. Net debtors deposit exactly their residual amount.
7. Settlement is atomic: all net receivers are paid, or none are.
8. A cancelled cycle refunds every deposit in full and reactivates its
   invoices.
9. A settled invoice cannot be reused in another cycle.

## Web application

The dashboard demonstrates the complete cycle:

- gross obligations and net positions;
- invoice approval and dispute states;
- excluded invoices and their reasons;
- participant consent;
- residual deposits and atomic settlement;
- debtor non-deposit, cancellation, and refunds;
- an audit trail for invoices and cycles.

## Fystack adapter

The server-side adapter defines the business-treasury boundary for NetCircle:
participant treasury accounts, policy-controlled approvals, and batch residual
payouts. Credentials remain server-side, and payout requests require
idempotency keys.

## Trust and privacy model

Invoice documents remain off-chain; the registry stores only their hashes.
Dual approval proves that payer and payee agree on the same invoice record. It
does not by itself prove delivery, service completion, or that an invoice has
not been financed elsewhere.

The operator proposes cycle selections and commits engine results, while
participants retain three protections: they can recompute the deterministic
result, withhold consent before invoices lock, and recover deposits in full if
a cycle does not fund. The contract verifies positions and controls escrow
release.

## Scope

The MVP supports single-currency USDC settlement cycles. Multi-currency
netting, FX conversion, ERP integration, confidential positions, credit, and
local-currency cash-out are outside the current scope. Production deployment
also requires a master netting agreement and jurisdiction-specific legal
review.
