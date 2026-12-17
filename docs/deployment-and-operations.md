# Deployment and Operations

## Current state

As of 17 December 2026:

- dashboard and engine run locally;
- Soroban contract compiles and passes unit tests;
- release WASM builds;
- contract is not yet recorded as deployed to Stellar testnet;
- Fystack operational integration is not yet verified;
- dashboard is not yet wired to live contract transactions.

Update this section and `project-status-and-handoff.md` when evidence changes.

## Local operation

```bash
npm test
npm start
```

Dashboard: `http://127.0.0.1:4173`

Optional server environment:

```text
HOST=127.0.0.1
PORT=4173
```

Provider and Stellar variables are documented in `.env.example`. Never commit
real secrets.

## Testnet deployment runbook

### Prerequisites

- Rust toolchain with `wasm32-unknown-unknown` target;
- Stellar CLI compatible with the contract SDK;
- funded testnet admin account;
- testnet USDC SAC contract ID;
- chosen exposure cap and deposit window;
- secure storage for admin credentials outside git.

### Build and verify

```bash
cargo test --manifest-path contracts/netcircle/Cargo.toml
cargo build --manifest-path contracts/netcircle/Cargo.toml \
  --target wasm32-unknown-unknown --release
```

Record the WASM path, size, and hash.

### Deploy and initialize

Use the current Stellar CLI documentation for exact command syntax. Deployment
must record:

- network;
- deployer/admin address;
- WASM hash;
- contract ID;
- deployment transaction hash;
- initialization transaction hash;
- token contract ID;
- exposure cap;
- deposit window;
- date and operator.

Initialize once with the intended admin, USDC SAC, exposure cap, and deposit
window. Read configuration back from the contract and compare it with the
deployment record.

### Testnet smoke scenarios

Run and record transaction hashes for:

1. propose invoice;
2. debtor approval;
3. creditor approval;
4. disputed invoice exclusion;
5. cycle creation;
6. participant consent;
7. commit with recomputed positions;
8. exact residual deposit;
9. atomic settlement;
10. incomplete cycle cancellation and refund.

Use testnet assets only. Do not use production credentials or real customer
invoices for smoke tests.

### Publish evidence

After verification:

- update `project-status-and-handoff.md`;
- add contract ID and explorer links to the README if appropriate;
- update `.env.example` variable names if needed, without secrets;
- state the network explicitly;
- keep failed or superseded deployments distinguishable from the active one.

## Fystack sandbox operation

Follow [fystack-integration.md](fystack-integration.md). Do not enable
operational calls until official sandbox documentation and credentials verify:

- base URL;
- authentication;
- treasury endpoint;
- policy endpoint;
- batch-payout endpoint;
- idempotency behavior;
- error and retry semantics;
- Stellar/USDC capability.

## Operational monitoring for future production

Production operation would require:

- contract event indexing;
- cycle deadline alerts;
- failed deposit and refund monitoring;
- escrow balance reconciliation;
- provider payout reconciliation;
- admin key custody and rotation;
- incident response for stuck cycles;
- audit logs for operator selection and dispute resolution;
- backups for off-chain documents and participant records.

## Incident principles

- Preserve funds and evidence before attempting recovery.
- Do not submit duplicate payouts after uncertain provider outcomes.
- Reconcile contract, token, and provider state before retrying.
- Use cancellation/refund paths rather than manual balance manipulation.
- Record incident timeline, affected cycles, and resolution in the handoff or
  an incident document.
