# Smart Contract

Path: `contracts/netcircle/`

The Soroban contract combines the dual-approved invoice registry, cycle
consent, position verification, and residual USDC escrow.

## Configuration

`initialize(admin, token, exposure_cap, deposit_window_secs)` is one-time and
requires admin authorization.

| Field | Meaning |
| --- | --- |
| `admin` | Operator and dispute resolver in the MVP |
| `token` | USDC Stellar Asset Contract address used for escrow |
| `exposure_cap` | Maximum single invoice and absolute participant net position |
| `deposit_window_secs` | Consent window and, separately, deposit window |

Invalid zero or negative configuration is rejected.

## Interface

### Invoice functions

```rust
propose_invoice(proposer, debtor, creditor, amount, bucket, document_hash)
approve_invoice(invoice_id, approver)
dispute_invoice(invoice_id, disputer)
resolve_dispute(admin, invoice_id, uphold_dispute)
```

Rules:

- proposer must be debtor or creditor;
- debtor and creditor must differ;
- amount must be positive and within the exposure cap;
- document hash must be non-zero;
- bucket is a Soroban `Symbol`, so use values such as `2026W51`, not
  `2026-W51`;
- both parties must approve before the invoice is eligible;
- either party may dispute before lock;
- upholding a dispute cancels the invoice; rejecting it restores the invoice
  according to its recorded approvals.

### Cycle functions

```rust
create_cycle(operator, bucket, invoice_ids, selection_hash) -> cycle_id
consent_cycle(cycle_id, participant)
commit_netting_result(operator, cycle_id, positions, result_hash)
deposit_residual(cycle_id, depositor, amount)
settle_cycle(caller, cycle_id)
cancel_cycle(caller, cycle_id)
```

Cycle creation:

- admin/operator only;
- at least two invoices, at most 64;
- no duplicate invoice IDs;
- every invoice approved, undisputed, unreserved, and in the same bucket;
- at least two participants;
- selection hash non-zero;
- invoices reserved but not locked;
- consent deadline set from configuration.

Commit:

- admin/operator only;
- every participant must have consented;
- consent deadline must not have passed;
- supplied positions must exactly match contract recomputation;
- absolute positions must respect the exposure cap;
- result hash must be non-zero;
- invoices become locked;
- deposit deadline begins;
- zero-residual cycles become funded immediately.

Deposit:

- only a net debtor may deposit;
- amount must exactly equal the required residual;
- duplicate deposits are rejected;
- deposit must occur by the deposit deadline;
- cycle becomes funded when total deposits equal total payout.

Settlement:

- caller authorizes the call;
- cycle must be funded;
- escrow token balance must cover total payout;
- every positive position is paid;
- invoices become settled;
- cycle becomes settled.

Cancellation:

- operator may cancel before deposits exist;
- after the applicable deadline, anyone may cancel;
- all deposits are refunded;
- invoices return to approved and unreserved;
- cycle becomes cancelled.

### Read functions

```rust
get_config()
get_invoice(invoice_id)
get_cycle(cycle_id)
get_invoice_count()
get_cycle_count()
has_consented(cycle_id, participant)
get_position(cycle_id, participant)
required_deposit(cycle_id, participant)
get_deposit(cycle_id, participant)
```

## Storage

Data keys:

- `Config`
- `NextInvoiceId`
- `NextCycleId`
- `Invoice(u64)`
- `Cycle(u64)`

Config and counters use instance storage. Invoices and cycles use persistent
storage. TTL extension is applied to instance and persistent entries.

## Events and errors

State-changing functions emit Soroban events for indexing and audit. Errors are
typed contract errors covering initialization, authorization, invalid amounts,
invoice/cycle state, bucket mismatch, exposure cap, consent, deadlines, exact
deposits, insufficient escrow, invalid hashes, and overflow.

Do not renumber existing error variants casually; clients and tests may depend
on their numeric values.

## Security properties

- Authorization is required from the relevant party or admin.
- Positions are recomputed from reserved invoices at commit.
- Deposits are exact and cannot be duplicated.
- Settlement checks both cycle funding and actual token balance.
- Cancellation provides a refund path if funding fails.
- Checked arithmetic protects totals and positions.
- Cycle size is bounded for predictable recomputation.

## Known limitations

- Admin, operator, and dispute resolver are one account.
- Hashes are attestations; the contract cannot verify off-chain document truth.
- Dual approval does not prove delivery or prevent collusive fictitious
  invoices.
- Participant identities, cycle membership, and positions are visible on-chain.
- The contract has not been described as deployed until testnet evidence is
  recorded in `project-status-and-handoff.md`.

## Build and test

```bash
cargo test --manifest-path contracts/netcircle/Cargo.toml
cargo build --manifest-path contracts/netcircle/Cargo.toml \
  --target wasm32-unknown-unknown --release
```

Keep `Cargo.lock` committed. It pins `ed25519-dalek 2.2.0`, required for the
Soroban SDK 22 test utilities in this project.

## Change rules

- Add tests for authorization, state transitions, deadlines, refunds, and money
  movement.
- Test both happy paths and adversarial paths.
- Do not weaken recomputation, consent, exact-deposit, or refund invariants.
- Update this document and the domain model when interface or state semantics
  change.
- Record deployment contract IDs and transaction hashes only after verification.
