# NetCircle

**Clearing network for cross-border SME trade payables on Stellar.**

SMEs that trade across borders often owe each other money in circles. Today,
each invoice is usually paid separately through a cross-border transfer, even
when most of those obligations could cancel each other out. NetCircle registers
dual-approved trade invoices, computes every participant's net position, and
settles only the residual in USDC on Stellar.

> Multilateral netting is proven in corporate treasury. NetCircle brings it to
> cross-border SME trade payables, with a dual-approved invoice registry and
> residual-only USDC settlement on Stellar.

Built for **Stellar Build Your Bridge**.

## Demo

NetCircle includes two deterministic settlement scenarios:

- **Circular trade network:** $400k of obligations across six SMEs settles with
  $60k of residual movement — **85% less gross payment flow in this demo**.
- **Branching trade network:** $460k of obligations across eight SMEs settles
  with $110k of residual movement across four net debtors — **76.08% less gross
  payment flow**.

The benefit is fewer cross-border transfers, less FX spread and transfer fees,
and one coordinated settlement instead of a chain of bilateral payments waiting
on each previous payer.

## How it works

1. A supplier registers an invoice with its payer, payee, amount, due bucket,
   and document hash. The invoice document itself stays off-chain.
2. The invoice becomes eligible only after **both payer and payee approve** it.
   Either party can dispute it; disputed invoices are excluded with a visible
   reason.
3. Eligible invoices in the same currency and due bucket form a settlement
   cycle. Every participant reviews and consents to the cycle before invoices
   are locked.
4. The deterministic netting engine computes each participant's net position.
   The Soroban contract recomputes those positions when the cycle is committed.
5. Net debtors deposit exactly their residual USDC into escrow.
6. Once the residual is complete, escrow distributes it atomically to net
   receivers. If funding is incomplete by the deadline, the cycle can be
   cancelled, deposits are refunded in full, and invoices become active again.

Amounts use USDC minor units throughout: **1 USDC = 10,000,000 minor units**
(7 decimals) in the engine, contract, and interface.

## Why Stellar

- **USDC settlement:** residuals move on a fast, low-cost payment network built
  for cross-border value transfer.
- **Soroban registry and escrow:** dual approval, participant consent, position
  verification, exact residual deposits, atomic settlement, and refunds are
  enforced by contract.
- **Auditable cycles:** invoice approvals, exclusions, consent, deposits, and
  settlement form a clear trail without placing invoice documents on-chain.
- **Business treasury path:** the server-side Fystack adapter is designed for
  participant treasury, policy controls, and batch residual payouts.

## What's built

- Deterministic TypeScript netting engine with exclusion reasons, zero-sum
  validation, canonical cycle payloads, and both demo scenarios.
- Soroban invoice registry and residual escrow with dual approval, dispute
  handling, participant consent, exposure caps, on-chain position recomputation,
  exact deposits, atomic settlement, and cancel/refund.
- Interactive dashboard covering invoice approval and disputes, cycle consent,
  net positions, escrow funding, settlement, debtor non-deposit, cancellation,
  refunds, and the audit trail.
- Server-side Fystack adapter interface for treasury, policy, and batch payout
  workflows.

The contract is deployed on **Stellar testnet** and initialized with Circle's
testnet USDC Stellar Asset Contract (exposure cap 100,000 USDC, 24-hour
deposit window):

- Main contract: [`CCONWIPM2UERBU53TLPFRX4IBYY634AZUN6VKLHZJTUFBOIPY6HGU6OQ`](https://stellar.expert/explorer/testnet/contract/CCONWIPM2UERBU53TLPFRX4IBYY634AZUN6VKLHZJTUFBOIPY6HGU6OQ)
- Deploy transaction: [`e5141207…`](https://stellar.expert/explorer/testnet/tx/e5141207468985b67aed03e8776a6aee31119d866fb0d097cbac2bba15947005)
- Initialize transaction: [`cfd30eef…`](https://stellar.expert/explorer/testnet/tx/cfd30eef1000f431ac9a068ce95e3a69b714b5fa12701d77324eeea382ae7f94)

A second instance of the same WASM was smoke-tested end to end on testnet with
a mintable test token (Circle testnet USDC requires a captcha faucet): dual
approval, a disputed invoice excluded from the cycle, participant consent,
on-chain position recomputation, exact residual deposit, atomic settlement, and
an incomplete cycle cancelled after its deadline with a full refund. Smoke
contract: [`CAJ3WOGLM6P3RKCP45E43Z4YMVCWU2M373HFMXSXHYBKX7PXK7EYQY5J`](https://stellar.expert/explorer/testnet/contract/CAJ3WOGLM6P3RKCP45E43Z4YMVCWU2M373HFMXSXHYBKX7PXK7EYQY5J); settlement
[`f3cbb1c3…`](https://stellar.expert/explorer/testnet/tx/f3cbb1c355ca20632605c18c9751eea3bd9a16b35200b5e10ba1d262dbd0b38c),
cancel/refund
[`d9dc8180…`](https://stellar.expert/explorer/testnet/tx/d9dc818033e71f1c63b141e181075546aa4b63c286b15fd2ed1257c3fced412e).
Fystack sandbox verification is the remaining integration step.

## Run the demo

```bash
cd apps/web
npm start
# open http://localhost:4173
```

Run the test suites:

```bash
cd packages/netting-engine && npm test
cd apps/web && npm test
cd contracts/netcircle && cargo test
```

## Repository

```text
apps/web/                  Interactive demo and Fystack adapter
contracts/netcircle/       Soroban invoice registry and residual escrow
packages/netting-engine/   Deterministic netting engine and scenarios
docs/                      Complete design and implementation documentation
```

## Scope

The MVP focuses on single-currency USDC cycles. Multi-currency netting, FX
conversion, ERP integrations, and local-currency cash-out are future extensions.
NetCircle provides the consent and settlement mechanism; production use also
requires a master netting agreement and jurisdiction-specific legal review.
