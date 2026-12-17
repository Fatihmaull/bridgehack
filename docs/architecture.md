# NetCircle — Architecture

> Status as of 16 Dec 2026 (honest snapshot, not a roadmap promise):
> netting engine + web demo run **locally**; the Soroban contract is written but
> **has not been compiled** (no `cargo` in the build environment yet), **not
> deployed to testnet**, and the Fystack adapter is **unverified / not
> configured** — no Fystack API call has been made. Anything below marked
> *(planned)* or *(unverified)* must not be presented to judges as working
> until it is demonstrated end-to-end.

## What NetCircle is

A clearing network for cross-border SME **trade payables**. SMEs that owe each
other money across borders register invoices, both sides approve them, a
deterministic engine computes each participant's net position for a settlement
cycle, and only the **residual** moves — as USDC on Stellar — instead of every
gross invoice being paid cross-border one by one.

Pitch: *Multilateral netting is proven in corporate treasury. NetCircle brings
it to cross-border SME trade payables, with dual-approved invoices and
residual-only USDC settlement on Stellar.*

### Prior art (read this before claiming novelty)

Multilateral netting is **not new**, and we do not claim it is:

- **Cycles** already builds multilateral netting as its core product.
- **Paygrid** already serves stablecoin payment service providers with netting.

NetCircle's differentiation is narrow and specific: the **cross-border SME
trade-payables segment**, a **dual-approved invoice registry on Soroban**,
**residual-only USDC settlement on Stellar**, and a **Fystack treasury** path
for sponsor-track eligibility. If a judge asks "isn't this Cycles?", the answer
is "the mechanism is proven prior art; the segment + registry + Stellar/Fystack
settlement path is our wedge" — never "we invented netting."

## Components

```text
┌─────────────────────────────┐
│ apps/web (local demo)       │  graph of gross obligations → net positions,
│                             │  consent step, audit trail, cancel/refund path
└──────────────┬──────────────┘
               │ calls
┌──────────────▼──────────────┐
│ packages/netting-engine     │  deterministic TypeScript, BigInt minor units,
│ (local, unit-tested)        │  exclusion rules, zero-sum check
└──────────────┬──────────────┘
               │ result + result_hash          ┌──────────────────────────┐
┌──────────────▼──────────────┐               │ Fystack adapter          │
│ contracts/netcircle         │◄──────────────│ (unverified / not        │
│ Soroban registry + escrow   │  residual     │  configured; no API call │
│ (compiled + tested,        │  deposit /    │  has been made yet)      │
│  NOT yet deployed)              │  payout       └──────────────────────────┘
└─────────────────────────────┘
```

### 1. Netting engine (`packages/netting-engine`) — local, working

- Pure, deterministic TypeScript. Same input → same output, so any participant
  (or judge) can recompute a cycle result and compare it against the committed
  `result_hash`.
- Amounts are **USDC minor units as `BigInt`: 1 USDC = 10,000,000 minor units
  (7 decimals)**, matching the Stellar USDC SAC. No floats anywhere near money.
- An invoice enters a cycle only if **all** hold: status `active`,
  payer-approved **and** payee-approved, currency matches the cycle currency,
  due bucket matches the cycle bucket. Everything else is excluded **with a
  surfaced reason** (disputed / not dual-approved / wrong bucket / wrong
  currency) — exclusions are shown in the UI/audit trail, never silently dropped.
- Output: per-participant net position. Invariant: positions sum to exactly
  zero; the engine refuses to emit a non-zero-sum result.
- Two fixtures ship with tests:
  - **Locked demo:** 6 SMEs, $400k gross circular obligations → $60k residual
    (one net debtor), plus one disputed invoice that must be excluded.
  - **Messy fixture:** 8 SMEs, branching graph, $460k gross → $110k residual
    across 4 net debtors / 4 net receivers, with 4 excluded invoices covering
    every exclusion reason. This exists because the perfect circle is
    cherry-picked; see `devil-advocate-fixes.md`.

### 2. Web demo (`apps/web`) — local

- Visualises gross obligation graph → net positions → residual transfers.
- Shows the **consent-per-cycle** step (below), exclusion reasons, audit trail
  per invoice/cycle, and the cancel/refund path.
- Runs against local engine state. Wiring to a deployed testnet contract is
  *(planned)*, pending testnet deploy (contract compiles + tests pass).

### 3. Soroban contract (`contracts/netcircle`) — compiled + tested, NOT yet deployed

One contract combining invoice registry + residual escrow for the MVP
(splitting is a post-hackathon refactor, not a 3-day task).

**Current status, stated plainly:** as of 17 Dec 2026 the contract
**compiles, passes 8/8 unit tests, and builds a 53 KB release WASM**
(`cargo test`; `cargo build --target wasm32-unknown-unknown --release`).
`Cargo.lock` must stay committed: a fresh dependency resolve pulls
`ed25519-dalek 3.0`, which fails to compile against `soroban-env-host
22.1.3` testutils (`ChaCha20Rng: CryptoRng` not satisfied); the lockfile
pins `ed25519-dalek 2.2.0`. Still **no testnet deployment, no contract ID,
and no transaction hash** — deploy is the next step, and until it lands,
on-chain behaviour is demonstrated by unit tests, not by a live network.

Planned interface:

| Function | Purpose |
|---|---|
| `initialize(admin, token)` | Set operator admin + USDC SAC token address |
| `propose_invoice(payer, payee, amount, due_bucket, doc_hash)` | Register invoice; `doc_hash` only, document stays off-chain |
| `approve_invoice(invoice_id, approver)` | Payer and payee must **both** approve → status `active` |
| `dispute_invoice(invoice_id, actor)` | Either party disputes → excluded from netting |
| `create_cycle(bucket)` | Open a settlement cycle for a due bucket |
| `commit_netting_result(cycle_id, invoice_ids, positions, result_hash)` | Operator commits engine output; hash binds result to inputs |
| `consent_to_cycle(cycle_id, participant)` | Participant explicitly consents to **this** cycle's positions before invoices lock |
| `deposit_residual(cycle_id, participant, amount)` | Net debtors deposit exactly their residual into escrow |
| `settle_cycle(cycle_id)` | Atomic all-or-nothing payout to net receivers |
| `cancel_cycle(cycle_id)` | Abort: full refund of deposits, invoices return to `active` |
| `get_invoice` / `get_cycle` / `get_participant_position` | Read-only views |

Invariants the contract must enforce (and tests must cover):

1. Invoice is active only after **both** payer and payee approve.
2. Disputed / unapproved / wrong-bucket / wrong-currency invoices never enter a cycle.
3. Net positions in a committed cycle sum to zero.
4. **Consent per cycle:** no participant's invoices lock into a cycle they have
   not explicitly consented to, with the exact positions visible beforehand.
5. Escrow cannot settle until every net debtor has deposited in full.
6. Only net debtors deposit, exactly their residual — no more, no less.
7. Settlement is atomic: everyone is paid or no one is.
8. **Cancel/refund:** if the deposit deadline passes or the cycle is cancelled,
   every deposit is refunded in full and invoices return to `active`. Nobody
   can lose escrowed funds to another participant's refusal — they can only
   lose time (see griefing note in `devil-advocate-fixes.md`).
9. A settled invoice can never be reused in another cycle.
10. **Exposure cap:** a participant's total registered exposure per cycle is
    capped (configurable per participant), bounding damage from fictitious or
    collusive invoices.

### 4. Fystack adapter — unverified / not configured

- Intended role: treasury / policy / batch-payout path for residual deposits
  and payouts (sponsor track). Gaian is roadmap-only for local cash-out and is
  **not** part of the MVP.
- **Current status:** adapter code is a stub/interface only. It is **not
  configured** (no sandbox credentials wired in) and **no Fystack API call has
  been made or verified**. Do not claim "integrated with Fystack" until a real
  sandbox call succeeds and is shown in the demo or logs.
- Fallback if sandbox access stalls: demo the treasury flow against the local
  escrow path and state clearly that Fystack is pending — but note sponsor-track
  eligibility likely requires actually using the API, so this is a deadline
  risk, not a cosmetic one.

## Trust model — who can do what

NetCircle MVP is **not trustless**, and pretending otherwise is the fastest way
to lose a judge. The operator still: selects which eligible invoices enter a
cycle, runs the engine, and commits the result. What the design does about it:

- **Operator transparency:** cycle inputs (invoice IDs), positions, and
  `result_hash` are committed on-chain *(once deployed)*; the engine is
  deterministic and open, so any participant can recompute the result from the
  committed inputs and detect a manipulated commit before consenting/depositing.
- **Consent per cycle** means the operator cannot lock anyone into positions
  they haven't seen and accepted.
- **Escrow all-or-nothing + cancel/refund** means the operator cannot redirect
  or partially release deposits.
- What remains trusted in MVP: cycle *selection* fairness (which eligible
  invoices get picked when not all fit), liveness (operator must run cycles),
  and off-chain invoice truth (below).

## Privacy: hash-only on-chain

- Invoice **documents never go on-chain** — only `doc_hash` (integrity proof:
  the document hasn't changed since hashing; it does **not** prove the
  document's contents are true).
- No ZK in MVP. Honest limitation: participant identities, cycle membership,
  and net positions are visible on-chain, which leaks commercially sensitive
  metadata (who trades with whom, roughly how much, how often). Commitment/ZK
  schemes are roadmap, and even they don't fully solve metadata leakage.

## What dual approval does and does not prove

Dual approval proves payer and payee agree on the same record. It does **not**
prove goods shipped, services rendered, price fairness, or that the invoice
hasn't been financed/sold elsewhere. Collusive fictitious invoices are possible
in MVP; mitigations are exposure caps now, and KYB / PO-ERP verification /
cross-platform dedup / audit sampling later — all explicitly out of MVP scope.

## Legal set-off disclaimer

Netting extinguishes obligations by **set-off**, which is a legal act, not just
arithmetic. Trade contracts may prohibit assignment/set-off, mandate a payment
currency, or impose withholding tax / late-interest / dispute-forum terms. In
insolvency, pre-bankruptcy netting can be challenged as a preferential transfer
depending on jurisdiction. **A smart contract marking an invoice "settled" does
not by itself discharge the debt in court.** NetCircle MVP is a consent +
settlement mechanism; a production product needs a master netting agreement
and per-jurisdiction legal review. This disclaimer belongs in the README and
pitch, not buried.

## Claim discipline: gross payment flow, not "liquidity saved"

- Locked demo: $400k gross → $60k residual = **85% less gross payment flow in
  this demo**. Messy fixture: $460k → $110k = **~76% less gross payment flow**.
- Do **not** claim "85% liquidity saved" as a general promise: with optimally
  sequenced bilateral payments, the same cash can be reused down a chain, so
  peak external cash injection can be similar to the residual. The honest wins
  are: far fewer cross-border transfers, less FX spread/fees, no chain-delay
  risk waiting on the previous payer, and one coordinated settlement instead of
  N bilateral ones.

## Cold-start wedge

NetCircle is worthless to the first, second, or tenth SME unless they owe each
other money — value appears only past a network-density threshold. So the wedge
is **one dense community first** (a marketplace, trade association, distributor
network, or supply-chain cluster with recurring, verifiable invoice density in
one currency + due bucket), onboarded as a network — never SME-by-SME
cold outreach. Kill criterion: if no such community exists with verifiable
density, NetCircle is a clearing *feature* inside someone else's platform, not
a standalone company. We say this out loud; judges respect it more than
"SMEs will come."

## Out of scope (MVP freeze)

Multi-currency netting / FX conversion · ZK privacy · ERP/accounting
integration · automatic legal novation · Gaian production · credit pool /
lending / advances · partial settlement (roadmap; MVP is all-or-nothing).

## Deadline reality

Build Your Bridge submission: **20 Dec 2026, exact hour unconfirmed**. Internal
target: **submit 19 Dec night**; 20 Dec is buffer only. That leaves days, not
weeks — hence one contract, local-first engine/web, and the status honesty
above. Remaining critical path: Rust toolchain → compile/test contract →
testnet deploy → Fystack sandbox verification → wire web → video → submit.
See `submission-checklist.md`.
