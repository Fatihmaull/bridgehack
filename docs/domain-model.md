# Domain Model

## Core entities

### Participant

A business represented by a Stellar address in the contract and by a string ID
in the off-chain engine. A participant can be debtor on some invoices and
creditor on others.

### Invoice

An obligation from a debtor/payer to a creditor/payee.

| Field | Meaning |
| --- | --- |
| `id` | Unique invoice identifier |
| `debtor` / `payer` | Participant that owes the amount |
| `creditor` / `payee` | Participant that is owed the amount |
| `amount` | Positive integer USDC minor units |
| `bucket` / `dueBucket` | Settlement due-date grouping |
| `documentHash` | SHA-256 attestation of the off-chain invoice document |
| `status` | Lifecycle state |
| approval flags | Independent debtor and creditor approval |
| `cycleId` | Reserving/locking cycle, or zero/none when unreserved |
| `disputedBy` | Party that opened the current dispute, when applicable |
| `createdAt` | Creation timestamp in the contract |

### Settlement cycle

A selected set of eligible invoices in one due bucket, together with its
participants, consents, committed positions, deposits, deadlines, and status.

### Position

```text
net = total receivable - total payable
```

- `net < 0`: net debtor; deposits `-net`.
- `net > 0`: net creditor; receives `net`.
- `net = 0`: fully offset; no deposit or payout.

### Residual

The amount that must actually move after offsetting obligations. Total residual
deposits equal total residual payouts and equal the sum of positive positions.

### Excluded invoice

An invoice not included in a calculation, always paired with a reason:
`not_dual_approved`, `disputed`, `wrong_currency`, `wrong_due_bucket`,
`already_settled`, or `cancelled` in the engine.

## Invoice states

Contract states:

```text
Proposed ── both approve ──► Approved ── reserve ──► Approved + cycleId
   │                            │                         │
   └──────── dispute ───────────┴────────► Disputed       │ commit
                                              │           ▼
                         uphold ──► Cancelled          Locked
                         reject ──► prior state           │
                                                          ├─ settle ─► Settled
                                                          └─ cancel ─► Approved
```

Rules:

- Only debtor or creditor may propose an invoice naming themselves as a party.
- Approval is party-specific and cannot be repeated.
- Dispute is available only before lock.
- Reserved invoices remain `Approved` but cannot be selected elsewhere.
- Locked invoices cannot be disputed or reused.
- Settled and cancelled are terminal.

The off-chain engine uses `proposed`, `active`, `disputed`, `settled`, and
`cancelled`, plus explicit approval booleans. `active` corresponds to the
contract's dual-approved `Approved` state for netting eligibility.

## Cycle states

```text
Open ── all consent + commit ──► Committed ── fully funded ──► Funded
 │                                  │                            │
 ├─ cancel                          ├─ cancel after deadline     └─ settle
 ▼                                  ▼                               ▼
Cancelled                        Cancelled                       Settled
```

- `Open`: invoices reserved, collecting consent.
- `Committed`: positions verified, invoices locked, collecting deposits.
- `Funded`: required residual collected, or residual is zero.
- `Settled`: creditors paid and invoices settled.
- `Cancelled`: deposits refunded and invoices reactivated/unreserved.

## Deadlines

The contract configuration contains `deposit_window_secs`, used for both:

- consent/commit window after cycle creation;
- deposit window after commit.

The operator may cancel before any deposit exists. After the relevant deadline,
cancellation is permissionless so funds and invoices cannot remain trapped by
an unavailable operator.

## Exposure cap

`exposure_cap` bounds:

- any single invoice amount;
- the absolute net position of any participant in a cycle.

Gross obligations are intentionally not capped; reducing gross flow is the
purpose of netting. The cap limits damage from fictitious, collusive, or
erroneous invoices but does not prove invoice truth.

## Hashes

- `document_hash`: attests to an off-chain invoice document.
- `selection_hash`: attests to the operator's off-chain cycle selection payload.
- `result_hash`: attests to the canonical netting result payload.

Hashes provide audit linkage. They do not prove that off-chain documents are
truthful, and contract safety does not depend on trusting them because the
contract checks state and recomputes positions.

## Invariants

1. Invoice amount is positive and debtor differs from creditor.
2. Eligible invoices are dual-approved, undisputed, same bucket, same currency,
   and unreserved.
3. Cycle invoice IDs are unique.
4. Every participant consents before commit.
5. Positions sum to zero.
6. Supplied positions exactly match contract recomputation.
7. Deposits are exact, single, and only from net debtors.
8. Settlement requires complete funding and sufficient escrow balance.
9. Cancellation refunds all deposits and reactivates invoices.
10. Settled invoices cannot be reused.
