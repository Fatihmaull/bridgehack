# Agent Workflow

This document explains how future agents should work in the NetCircle
repository. The root `AGENTS.md` contains the binding summary.

## Starting a task

1. Read `AGENTS.md`.
2. Read `docs/project-status-and-handoff.md`.
3. Read the domain documents relevant to the task.
4. Inspect `git status`, current branch, and recent commits.
5. Inspect the actual code before relying on documentation.
6. Identify whether the task affects product claims, money movement,
   authorization, deployment, provider integration, or submission status.

## Planning

For non-trivial work, define:

- objective;
- files or components affected;
- invariants that must not change;
- tests to add or run;
- documentation to update;
- external evidence required;
- blockers that need owner input.

Prioritize P0 handoff work unless the owner explicitly changes priority.

## Editing rules

- Preserve unrelated changes.
- Prefer small, coherent changes.
- Do not rewrite shared history or force-push without explicit owner approval.
- Do not delete design history to make status look cleaner; update it with dated
  evidence.
- Keep public README claims synchronized with verified status.
- Put internal strategy, risks, checklists, and agent notes in `docs/`, not the
  root README.
- Never commit secrets, private keys, provider credentials, or personal data.

## Code-specific rules

### Engine

- Integer minor units only.
- Deterministic ordering.
- Explicit exclusion reasons.
- Version canonical payload changes.

### Contract

- Authorization on every state transition.
- Preserve consent, recomputation, exact deposit, atomic settlement, and refund
  invariants.
- Add adversarial tests for deadline and authorization paths.
- Keep `Cargo.lock` and its `ed25519-dalek 2.2.0` pin.

### Web

- No secrets in browser code.
- Show exclusion, consent, funding, settlement, cancellation, and refund states
  explicitly.
- Keep fixture values aligned with the engine.

### Fystack

- Verify official sandbox documentation before implementing calls.
- Persist idempotency keys and provider references.
- Treat timeouts as uncertain outcomes.
- Redact credentials from logs and reports.

## Verification

Run the narrowest relevant tests first, then broader suites for shared changes:

```bash
npm test
npm --prefix apps/web run check
cargo test --manifest-path contracts/netcircle/Cargo.toml
```

For deployment or integration work, tests alone are insufficient. Record the
network, contract ID, transaction hashes, provider environment, operation, and
date.

## Documentation updates

Update documentation in the same change when:

- behavior changes;
- interfaces change;
- a P0 task completes;
- deployment or provider evidence appears;
- a major decision or risk changes;
- public claims change.

At minimum, check:

- `README.md`
- `docs/project-status-and-handoff.md`
- the component document for the changed area
- `docs/decisions-and-risks.md` for major decisions

## Reporting completion

A completion report should state:

- what changed;
- which files or components were affected;
- which tests or checks passed;
- what evidence was verified;
- what remains blocked or unverified;
- the next recommended action.

Do not report planned, configured, compiled, or simulated work as deployed or
integrated.

## Handoff rule

If work stops before completion, update
`docs/project-status-and-handoff.md` with:

- current state;
- exact blocker;
- evidence already obtained;
- next concrete step;
- files or commands the next agent should inspect first.
