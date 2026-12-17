# Security, Trust, and Legal Model

## Security goals

- Only authorized parties can approve, dispute, consent, deposit, or administer.
- Ineligible invoices cannot enter settlement.
- Participants cannot be locked into a cycle without consent.
- Operator-submitted positions cannot override contract recomputation.
- Escrow cannot settle partially or pay more than its funded residual.
- Failed funding leads to refunds, not trapped deposits.
- Provider secrets never reach the browser or repository.

## Trust model

NetCircle's MVP is not fully trustless.

The operator:

- selects eligible invoices for a proposed cycle;
- runs the off-chain engine;
- commits the result;
- resolves disputes through the admin account;
- is responsible for cycle liveness.

Protections against operator abuse:

- invoice eligibility and reservation are enforced by contract;
- engine output is deterministic and recomputable;
- participants consent before lock;
- contract recomputes positions;
- deposits are exact;
- escrow settlement is atomic;
- cancellation refunds deposits;
- hashes and events create an audit trail.

Remaining trusted areas:

- fairness of cycle selection when not every eligible invoice is selected;
- dispute-resolution judgment;
- off-chain invoice truth;
- operator availability before deadlines;
- admin key security.

## Invoice truth

Dual approval proves both parties agree on the same record. It does not prove:

- goods were delivered;
- services were completed;
- price was fair;
- invoice was not financed, assigned, or sold elsewhere;
- parties are not colluding.

Current mitigations are dual approval, dispute exclusion, exposure caps,
participant consent, and auditability. Production mitigations should include
KYB, purchase-order and delivery verification, ERP/accounting checks,
cross-platform deduplication, audit sampling, and participant agreements.

## Privacy

Invoice documents remain off-chain and only hashes are registered. However,
participant addresses, invoice relationships, buckets, cycle membership, and
net positions may be visible on-chain. That metadata can reveal trading
relationships and approximate exposure.

Confidential positions, commitments, selective disclosure, or ZK mechanisms are
future work and must be evaluated against audit and dispute requirements.

## Smart-contract risks

Review these areas before deployment or major changes:

- authorization on every state transition;
- reservation and double-selection;
- consent completeness;
- position recomputation and participant ordering;
- exposure-cap checks;
- exact-deposit and duplicate-deposit handling;
- settle/cancel behavior around deadlines;
- escrow token balance versus recorded deposits;
- refund completeness;
- checked arithmetic and overflow;
- storage TTL and archival behavior;
- admin key compromise;
- token contract assumptions and trustlines.

## Application and provider security

- Keep Fystack credentials server-side.
- Validate all payout input before provider calls.
- Require and persist idempotency keys.
- Treat provider timeouts as uncertain outcomes.
- Redact secrets from logs and errors.
- Protect static-file serving from path traversal.
- Do not add browser-exposed environment variables for secrets.
- Use separate sandbox and production credentials.

## Legal set-off

Netting extinguishes obligations through set-off, which is a legal act rather
than only arithmetic. Production use requires:

- a master netting agreement;
- participant authority and identity verification;
- review of assignment and set-off restrictions in trade contracts;
- currency, tax withholding, late-interest, and dispute-forum analysis;
- insolvency and preferential-transfer review;
- jurisdiction-specific legal advice.

A smart contract marking an invoice settled does not by itself guarantee that
the underlying debt is discharged in every court. NetCircle's MVP is a consent
and settlement mechanism.

## Claim discipline

Allowed demo claim:

> $400k of obligations settled with $60k of residual movement — 85% less gross
> payment flow in this demo.

Do not claim:

- 85% cash saved;
- 85% liquidity saved;
- NetCircle invented multilateral netting;
- automatic legal settlement;
- live Fystack integration before verified sandbox evidence;
- testnet deployment before a contract ID and transactions exist.
