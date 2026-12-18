# Fystack Integration

Path: `apps/web/server/fystack-adapter.mjs`

## Intended role

Fystack is the intended business-treasury boundary for NetCircle participants.
The target capabilities are:

- participant treasury accounts and balances;
- policy-controlled approvals;
- batch residual payouts;
- provider references and reconciliation for settlement operations.

Fystack does not replace the Soroban registry, consent, position verification,
or escrow invariants.

## Current status

The adapter is implemented as a fail-closed boundary. It:

- reads configuration from server environment variables;
- validates environment selection;
- reports missing or invalid configuration;
- never returns secret values;
- validates batch-payout input and idempotency keys;
- refuses operational calls until the sandbox API surface is verified.

No Fystack API call should be claimed until a real sandbox request succeeds and
its evidence is recorded without exposing credentials.

## Configuration

Required environment variables:

```text
FYSTACK_API_KEY
FYSTACK_API_SECRET
FYSTACK_ENVIRONMENT=sandbox
FYSTACK_WORKSPACE_ID
```

Optional:

```text
FYSTACK_BASE_URL
```

Use `.env.example` as the template. Never commit a real `.env` file or paste
credentials into documentation, issues, screenshots, or chat.

## Adapter API

```js
createFystackAdapter(env)
generateIdempotencyKey(prefix)
```

Adapter methods:

```js
getStatus()
health()
getTreasury()
checkPolicy(input)
createBatchPayout(input)
```

Status values:

- `not_configured`: required variables are missing;
- `invalid_configuration`: environment is not `sandbox` or `production`;
- `configured_unverified`: credentials exist, but endpoints are not verified.

Operational methods throw:

- `FystackNotConfiguredError` when configuration is missing or invalid;
- `FystackVerificationRequiredError` when credentials exist but the endpoint
  has not been verified.

## Batch payout input

```js
{
  idempotencyKey: "netcircle-<uuid>",
  payouts: [
    { recipient: "<recipient>", amountUsdc: "100.0000000" }
  ]
}
```

Rules:

- idempotency key is required and must be reused on retry;
- at least one payout is required;
- recipient must be non-empty;
- amount must be a positive decimal string;
- amount may contain at most seven decimal places.

## Verification plan

Before enabling operational calls:

1. Obtain sandbox access through the official Fystack channel.
2. Confirm the official sandbox base URL, authentication scheme, endpoints,
   request/response schemas, error model, rate limits, and idempotency
   semantics from current provider documentation.
3. Verify Stellar/USDC support and the exact treasury, policy, and batch-payout
   capabilities available in sandbox.
4. Implement requests only inside the server-side adapter.
5. Persist idempotency keys, request state, provider references, and retry
   outcomes.
6. Test success, validation failure, authentication failure, timeout, retry,
   and duplicate-submission behavior.
7. Record dated sandbox evidence in `project-status-and-handoff.md` without
   secrets.
8. Update the README only after the integration is demonstrable.

## Security rules

- Credentials stay in server environment or a secret manager.
- Browser code receives only status and business results.
- Logs must redact authorization headers, API secrets, and sensitive payloads.
- Retries must reuse the original idempotency key.
- A timeout is an uncertain outcome, not proof that a payout failed.
- Reconcile provider state before submitting a replacement payout.
- Production credentials require a separate approval and deployment process.

## Tests

```bash
npm --prefix apps/web test
```

Current tests cover missing configuration, invalid environment, blank values,
secret non-disclosure, unverified-operation refusal, idempotency-key
requirements, payout amount validation, and key generation.
