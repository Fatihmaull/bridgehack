# Testing and Verification

## Commands

From the repository root:

```bash
npm test
npm --prefix apps/web run check
cargo test --manifest-path contracts/netcircle/Cargo.toml
```

Build the release contract:

```bash
cargo build --manifest-path contracts/netcircle/Cargo.toml \
  --target wasm32-unknown-unknown --release
```

Run the dashboard:

```bash
npm start
# http://127.0.0.1:4173
```

## Test suites

### Netting engine

Path: `packages/netting-engine/test/`

Covers:

- circular fixture: $400k gross, $60k residual;
- branching fixture: $460k gross, $110k residual;
- disputed and unapproved invoice exclusion;
- wrong currency and due bucket exclusion;
- multiple debtors;
- zero-net participant;
- duplicate ID, self-invoice, and non-positive amount rejection;
- deterministic canonical payload;
- debtor withholding residual.

### Web server and Fystack adapter

Path: `apps/web/test/`

Covers:

- dashboard serving;
- Fystack status endpoint;
- static assets and unknown paths;
- path-traversal refusal;
- missing and invalid Fystack configuration;
- secret non-disclosure;
- unverified operational-call refusal;
- idempotency-key requirement;
- payout amount validation;
- idempotency-key generation.

### Soroban contract

Path: `contracts/netcircle/src/test.rs`

Contract tests cover the registry, dual approval, dispute behavior, cycle
consent, position verification, residual deposits, settlement, cancellation,
and refunds. Read the test file for the exact current scenarios before changing
state-transition logic.

## Verification rules

- A passing unit test is not deployment evidence.
- A compiled WASM is not a deployed contract.
- A configured adapter is not a verified provider integration.
- A local dashboard simulation is not an on-chain transaction.
- Record contract IDs, transaction hashes, network, date, and scenario for
  testnet evidence.
- Record provider environment, operation, date, and non-secret reference for
  Fystack evidence.
- Re-run relevant tests after documentation changes that alter documented
  commands or fixture values.

## Required checks by change type

| Change | Minimum verification |
| --- | --- |
| Engine semantics | Engine tests, fixture alignment, contract position compatibility |
| Contract state or money movement | Cargo tests, adversarial transition review, WASM build |
| Web behavior | Web tests, syntax check, manual dashboard flow |
| Fystack adapter | Adapter tests, secret-leak review, sandbox evidence when enabled |
| Documentation/status | Link check, claim-to-evidence review, handoff update |
| Deployment | Contract ID, initialization transaction, happy-path and refund evidence |

## Fresh-clone check

Before submission or release:

1. Clone the public repository into a clean directory.
2. Run `npm test`.
3. Start the dashboard and complete both demo scenarios.
4. Run contract tests if the Rust toolchain is available.
5. Confirm README commands and links work.
6. Confirm no secrets, local paths, or internal-only resources are required.
