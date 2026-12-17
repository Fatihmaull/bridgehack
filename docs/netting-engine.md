# Netting Engine

Path: `packages/netting-engine/`

## Purpose

The engine deterministically converts eligible invoices into participant net
positions, residual deposits and payouts, exclusions, and a canonical payload.
It is pure TypeScript and has no network, database, wallet, or provider
dependency.

## Public API

```ts
runNetting(invoices: Invoice[], request: CycleRequest): NettingResult
residualDeposits(result: NettingResult): { participant: string; amount: bigint }[]
residualPayouts(result: NettingResult): { participant: string; amount: bigint }[]
```

Main types are exported from `src/index.ts`:

- `Invoice`
- `InvoiceStatus`
- `CycleRequest`
- `ExclusionReason`
- `ExcludedInvoice`
- `ParticipantPosition`
- `NettingResult`

## Input rules

Each invoice contains:

- unique string `id`;
- `payer` and `payee` participant IDs;
- positive `bigint` amount in USDC minor units;
- `currency`, currently `USDC` for the MVP;
- `dueBucket`;
- `payerApproved` and `payeeApproved`;
- lifecycle `status`.

The engine throws on:

- duplicate invoice ID;
- payer equal to payee;
- non-positive amount;
- a non-zero-sum result, which should be impossible by construction and is
  treated as an invariant failure.

## Eligibility and exclusion precedence

An invoice is included only when all conditions hold:

1. status is not settled or cancelled;
2. status is not disputed;
3. both parties approved;
4. currency matches the request;
5. due bucket matches the request.

Excluded invoices are returned with one reason. Current precedence is settled,
cancelled, disputed, not dual-approved, wrong currency, then wrong due bucket.
Tests and UI copy must stay aligned if this precedence changes.

## Calculation

For every included invoice:

```text
payer.totalPayable += amount
payee.totalReceivable += amount
grossObligations += amount
```

For every participant:

```text
net = totalReceivable - totalPayable
```

Residual to move is the sum of absolute negative positions, which also equals
the sum of positive positions.

Gross-flow reduction is reported in basis points:

```text
grossFlowReductionBps =
  floor((grossObligations - residualToMove) * 10,000 / grossObligations)
```

This measures reduced gross payment flow. It is not a cash-saving or liquidity
claim.

## Determinism and canonical payload

Included invoice IDs, exclusions, and positions are sorted before output. The
canonical payload has this shape:

```text
netcircle/v1
currency=USDC
bucket=<dueBucket>
invoices=<comma-separated sorted invoice IDs>
pos:<participant>=<signed net minor units>
gross=<gross minor units>
residual=<residual minor units>
```

Hash the UTF-8 payload with SHA-256 when committing `result_hash` to the
contract. Do not change the format without versioning it, because hashes and
audit records depend on exact bytes.

## Fixtures

### Circular scenario

File: `src/demo-fixture.ts`

- six SMEs;
- $400k gross obligations;
- $60k residual;
- one net debtor;
- one disputed invoice excluded;
- 8,500 basis points, or 85%, less gross payment flow.

### Branching scenario

File: `src/messy-fixture.ts`

- eight SMEs;
- $460k gross obligations;
- $110k residual;
- four net debtors and four net receivers;
- four excluded invoices covering dispute, missing dual approval, wrong bucket,
  and wrong currency;
- 7,608 basis points, or 76.08%, less gross payment flow.

Fixture amounts must remain aligned with the web dashboard and documentation.

## Tests

Run:

```bash
npm --prefix packages/netting-engine test
```

Coverage includes both fixtures, exclusion reasons, multiple debtors, zero-net
participants, invalid input, deterministic canonical payloads, and a debtor
withholding residual.

## Change rules

- Never introduce floating-point money arithmetic.
- Preserve deterministic ordering.
- Add a test for every new exclusion or validation rule.
- Update contract and UI behavior when engine semantics change.
- Version the canonical payload before changing its format.
