# Project Brief

## One-sentence product

NetCircle is a clearing network that cancels circular cross-border SME trade
debts multilaterally and settles only the residual in USDC on Stellar.

## Problem

Small and medium-sized businesses that trade across borders often form chains
or circles of obligations. A supplier in one country is owed by a buyer in
another, while that buyer is itself owed by a third business, and so on.

The conventional process pays every invoice separately. That creates:

- many cross-border transfers for obligations that mostly offset;
- repeated transfer fees and FX spread;
- operational reconciliation across banks, currencies, and time zones;
- chain-delay risk when a participant waits to be paid before paying the next
  supplier;
- working-capital pressure from gross rather than net exposure.

Multilateral netting solves this in corporate treasury and financial markets,
but smaller trading businesses generally do not have access to a shared
clearing arrangement for their trade payables.

## Product idea

Participants register trade invoices in a shared registry. An invoice becomes
eligible only when both payer and payee approve the same record. Eligible
invoices in the same currency and due bucket are grouped into a settlement
cycle. NetCircle computes each participant's net position, obtains explicit
consent from every participant, collects residual deposits from net debtors,
and distributes the residual atomically to net creditors.

Example:

- Six SMEs owe each other $400k in a circular network.
- Their net positions require only $60k of residual movement.
- The demo therefore shows 85% less gross payment flow.

This is not a promise of 85% cash or liquidity saved. Sequential bilateral
payments can reuse cash. The defensible benefits are fewer transfers, lower
fees and FX spread, coordinated settlement, and reduced chain-delay risk.

## Target users

Primary users are finance operators at cross-border SMEs, especially businesses
already connected through:

- B2B marketplaces;
- exporter or importer associations;
- distributor networks;
- supply-chain clusters;
- corporate groups with recurring intercompany or supplier invoices.

The network needs overlapping obligations. A dense existing trading community
is therefore a much stronger starting point than isolated SMEs recruited one by
one.

Secondary users include platform operators that already hold buyer-supplier
invoice data and could embed netting as a clearing feature.

## Positioning

Multilateral netting is proven prior art. Cycles builds multilateral netting
as a core product, and Paygrid provides netting for stablecoin payment service
providers. NetCircle must not claim to have invented the mechanism.

NetCircle's differentiation is:

1. the cross-border SME trade-payables segment;
2. a dual-approved invoice registry on Soroban;
3. explicit participant consent for every cycle;
4. deterministic, recomputable net positions;
5. residual-only USDC settlement on Stellar;
6. all-or-nothing escrow with refund protection;
7. a business-treasury path through Fystack.

## Why Stellar and Soroban

Stellar is designed for cross-border payments and USDC settlement. Soroban
provides the shared registry and escrow logic needed to enforce:

- dual approval;
- dispute exclusion;
- participant consent;
- position recomputation;
- exact residual deposits;
- atomic payout;
- cancellation and refunds;
- an auditable cycle history without storing invoice documents on-chain.

## MVP scope

Included:

- single-currency USDC cycles;
- invoice proposal, dual approval, dispute, and dispute resolution;
- due-bucket grouping;
- deterministic netting with explicit exclusions;
- participant consent;
- Soroban residual escrow;
- atomic settlement and cancel/refund;
- interactive dashboard and audit trail;
- server-side Fystack adapter boundary.

Excluded from the MVP:

- multi-currency netting and FX conversion;
- lending, credit pools, advances, or invoice financing;
- ERP and accounting integrations;
- automatic legal novation or set-off;
- confidential positions or ZK privacy;
- local-currency cash-out as a core dependency;
- partial settlement.

## Business model hypotheses

Possible models include a small fee on successfully netted gross obligations,
a treasury subscription for recurring participants, or an API/platform fee for
marketplaces and trade communities. Pricing must remain below the combined
cost of transfers, FX spread, reconciliation, and delayed settlement that
participants avoid.

These are hypotheses, not validated revenue claims.

## Success criteria for the hackathon MVP

- A judge can run the dashboard and understand gross obligations, exclusions,
  consent, net positions, residual deposits, settlement, and refunds.
- The perfect-circle and branching scenarios produce the documented results.
- The Soroban contract behavior is demonstrated by tests and, once deployed,
  testnet transactions.
- Fystack usage is demonstrated only with verified sandbox evidence.
- Public claims distinguish implemented, tested, deployed, integrated, and
  planned work.
