# Product Requirements

## Actors

- **Debtor / payer:** business that owes an invoice amount.
- **Creditor / payee:** business that is owed an invoice amount.
- **Participant:** a debtor or creditor included in a settlement cycle.
- **Operator:** proposes eligible invoice selections and commits cycle results.
- **Admin:** initializes the contract and resolves disputes. In the MVP the
  admin, operator, and dispute resolver are the same account.
- **Treasury provider:** Fystack boundary for business treasury, policy, and
  batch payout workflows.

## Functional requirements

### Invoice registry

- FR-01: A debtor or creditor can propose an invoice with debtor, creditor,
  positive amount, due bucket, and document hash.
- FR-02: Self-invoices are rejected.
- FR-03: Invoice documents remain off-chain; only hashes are stored.
- FR-04: Debtor and creditor approve independently.
- FR-05: An invoice becomes active/approved only after both approvals.
- FR-06: Either party can dispute an unlocked invoice.
- FR-07: A disputed invoice is excluded from netting until resolved.
- FR-08: The admin can uphold a dispute, cancelling the invoice, or reject it,
  restoring the prior approval state.
- FR-09: Settled and cancelled invoices can never re-enter a cycle.

### Cycle formation

- FR-10: A cycle contains invoices from one due bucket and, in the MVP, one
  settlement currency: USDC.
- FR-11: Only dual-approved, undisputed, unreserved invoices can be selected.
- FR-12: Duplicate invoice selection is rejected.
- FR-13: A cycle requires at least two invoices and two participants and is
  capped at 64 invoices in the contract.
- FR-14: Selected invoices are reserved so they cannot be selected by another
  cycle while consent is collected.
- FR-15: Every participant must explicitly consent before the cycle can commit
  and lock invoices.
- FR-16: Consent and commit must occur before the consent deadline.

### Netting calculation

- FR-17: Net position equals total receivables minus total payables.
- FR-18: Negative positions deposit the absolute residual; positive positions
  receive their position; zero positions do neither.
- FR-19: Positions must sum to exactly zero.
- FR-20: Excluded invoices carry explicit reasons.
- FR-21: The engine output is deterministic regardless of input order.
- FR-22: The canonical payload binds currency, bucket, included invoice IDs,
  positions, gross obligations, and residual.
- FR-23: The contract recomputes positions from reserved invoices and rejects
  mismatched supplied positions.

### Escrow and settlement

- FR-24: Net debtors deposit exactly their required residual before the deposit
  deadline.
- FR-25: Duplicate, excess, insufficient, and unnecessary deposits are
  rejected.
- FR-26: Settlement is unavailable until required residual funding is complete,
  except for a valid zero-residual cycle.
- FR-27: Settlement pays every net creditor atomically and marks invoices
  settled.
- FR-28: The operator may cancel before deposits exist.
- FR-29: After the relevant deadline, cancellation must not depend on the
  operator being available.
- FR-30: Cancellation refunds every deposit in full and reactivates and
  unreserves invoices.
- FR-31: Exposure caps bound a single invoice and the absolute net position of
  a participant in a cycle.

### Dashboard

- FR-32: The dashboard shows gross obligations, net positions, residual
  movement, and gross-flow reduction.
- FR-33: It shows invoice approval, dispute, exclusion, consent, deposit,
  settlement, cancellation, and refund states.
- FR-34: It includes both the circular and branching demo scenarios.
- FR-35: It demonstrates debtor non-deposit leading to cancellation and refund.
- FR-36: It exposes an audit trail for cycle events.
- FR-37: It reports Fystack configuration status without leaking secrets.

### Fystack

- FR-38: Fystack credentials are read only on the server.
- FR-39: Missing or invalid configuration is reported explicitly.
- FR-40: Operational calls are refused until sandbox endpoints and request
  shapes are verified.
- FR-41: Batch payout input requires an idempotency key.
- FR-42: Payout amounts are positive decimal strings with at most seven decimal
  places.
- FR-43: A verified integration must persist idempotency keys and provider
  references so retries cannot duplicate payouts.

## Non-functional requirements

- NFR-01: Money uses integer minor units; no floating point.
- NFR-02: Netting is deterministic and independently recomputable.
- NFR-03: Authorization is checked for every state-changing contract call.
- NFR-04: Contract arithmetic is checked and overflow-safe.
- NFR-05: Escrow cannot partially settle.
- NFR-06: Secrets never reach browser code, git, logs, or documentation.
- NFR-07: Public status claims are evidence-based and dated.
- NFR-08: The local demo runs without external dependencies.
- NFR-09: Contract storage TTL is extended for config, invoices, and cycles.
- NFR-10: Cycle size is bounded to control on-chain recomputation cost.

## Acceptance scenarios

1. Six-SME circle: $400k gross, $60k residual, one net debtor.
2. Eight-SME branching graph: $460k gross, $110k residual, four net debtors.
3. Disputed invoice excluded without changing eligible positions.
4. Invoice missing one approval excluded.
5. Wrong currency or due bucket excluded.
6. Participant with zero net position neither deposits nor receives.
7. Missing consent prevents commit.
8. Incorrect supplied position is rejected by the contract.
9. Exact deposits fund escrow and settlement pays all creditors.
10. Debtor non-deposit prevents settlement; cancellation refunds depositors and
    reactivates invoices.
11. Duplicate invoice IDs, self-invoices, and non-positive amounts are rejected
    by the engine.
12. Fystack status never exposes secret values and unverified operations fail
    closed.
