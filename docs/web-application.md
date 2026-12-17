# Web Application

Path: `apps/web/`

## Purpose

The web application is the interactive NetCircle demo. It explains and
simulates the complete clearing flow without requiring a wallet, database, or
external service.

## Run

```bash
npm start
# http://127.0.0.1:4173
```

The root start script delegates to `apps/web`. The server binds to `127.0.0.1`
by default and uses port `4173`. `HOST` and `PORT` environment variables can
override those values.

## Structure

```text
apps/web/
├── package.json
├── server.mjs
├── server/
│   └── fystack-adapter.mjs
├── public/
│   ├── index.html
│   ├── styles.css
│   └── app.js
└── test/
    ├── server.test.mjs
    └── fystack-adapter.test.mjs
```

There are no runtime package dependencies. Node.js 18 or newer is required.

## Dashboard behavior

The dashboard demonstrates:

- circular and branching trade-network scenarios;
- gross obligations, residual movement, and gross-flow reduction;
- invoice registry states;
- dual approval and dispute exclusion;
- participant consent before lock;
- net debtor and net creditor positions;
- exact residual deposits;
- atomic settlement;
- debtor non-deposit, deadline cancellation, and full refund;
- audit-trail events;
- Fystack adapter status.

Fixture values must remain aligned with `packages/netting-engine/`:

- circular: $400k gross to $60k residual;
- branching: $460k gross to $110k residual.

## Server

`server.mjs` provides:

- static file serving from `public/`;
- path-traversal protection;
- `GET /api/fystack/status`;
- JSON 404 responses for unknown API routes;
- method restrictions for API and static routes.

The Fystack status response contains configuration state and missing variable
names, never secret values.

## Current integration boundary

The dashboard currently uses local demo state. It does not yet:

- connect a Stellar wallet;
- submit Soroban transactions;
- read a deployed contract;
- persist users, invoices, or cycles in a database;
- call Fystack operational endpoints.

Do not describe these as implemented until code and evidence exist.

## Future integration plan

1. Add a typed Stellar/Soroban client boundary.
2. Configure network, contract ID, and USDC SAC through environment variables.
3. Read invoice and cycle state from the contract or an indexer.
4. Submit propose, approve, dispute, consent, deposit, settle, and cancel
   transactions with explicit wallet authorization.
5. Reconcile UI state from transaction results and contract reads.
6. Connect verified Fystack treasury and payout operations server-side.
7. Add loading, failure, retry, and partial-indexing states without hiding
   transaction uncertainty.

## Tests

```bash
npm --prefix apps/web test
npm --prefix apps/web run check
```

Server tests cover dashboard serving, Fystack status, static assets, unknown
paths, and path traversal. Adapter tests are documented in
[fystack-integration.md](fystack-integration.md).

## UI rules

- Keep judge-facing copy direct and evidence-based.
- Say “less gross payment flow,” not “liquidity saved.”
- Show excluded invoices and reasons; never silently drop them.
- Make consent, deposit, settlement, cancellation, and refund states explicit.
- Do not expose secrets or provider credentials to browser code.
- Keep the demo usable from a fresh clone with documented commands.
