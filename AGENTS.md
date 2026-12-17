# NetCircle Agent Instructions

These instructions apply to every coding or research agent working in this
repository. Read this file first, then read `docs/README.md` and
`docs/project-status-and-handoff.md` before changing code or documentation.

## Mission

NetCircle is a clearing network for cross-border SME trade payables on Stellar.
It registers dual-approved invoices, computes multilateral net positions, and
settles only the residual in USDC through Soroban escrow.

The current product context is the Stellar Build Your Bridge hackathon. The
public README is judge-facing. The `docs/` directory is the complete design,
implementation, operations, and handoff record for the team and future agents.

## Required reading by task

- Product or scope work: `docs/project-brief.md`,
  `docs/product-requirements.md`, `docs/decisions-and-risks.md`
- Architecture work: `docs/architecture.md`, `docs/domain-model.md`
- Netting logic: `docs/netting-engine.md`
- Soroban work: `docs/smart-contract.md`,
  `docs/security-trust-and-legal.md`
- Web work: `docs/web-application.md`
- Fystack work: `docs/fystack-integration.md`
- Testing or release work: `docs/testing-and-verification.md`,
  `docs/deployment-and-operations.md`
- Demo or submission work: `docs/demo-and-submission.md`
- Any continuation work: `docs/project-status-and-handoff.md`

## Non-negotiable product rules

1. An invoice enters netting only after both payer/debtor and payee/creditor
   approve it.
2. Disputed, unapproved, wrong-currency, wrong-bucket, settled, and cancelled
   invoices are excluded with an explicit reason.
3. Every participant must consent to a specific cycle before its invoices lock.
4. Net positions are `receivables - payables` and must sum to exactly zero.
5. Net debtors deposit exactly their residual. Net creditors receive exactly
   their positive position.
6. Settlement is all-or-nothing. Incomplete funding must be cancellable with
   full refunds and invoice reactivation.
7. Amounts are integer USDC minor units everywhere: 1 USDC = 10,000,000 minor
   units. Never use floating point for money.
8. Invoice documents stay off-chain. Only document hashes are registered.
9. The contract recomputes positions at commit; do not weaken this to trusting
   an off-chain result or hash alone.
10. Do not claim NetCircle invented multilateral netting. Cycles and Paygrid
    are prior art. Differentiation is the cross-border SME trade-payables
    segment, dual-approved Soroban registry, consent, residual-only Stellar
    settlement, and business-treasury path.
11. Describe the demo result as less **gross payment flow**, never as guaranteed
    cash or liquidity saved.
12. Do not claim legal set-off or debt discharge is automatic. Production use
    requires a master netting agreement and jurisdiction review.
13. Do not invent Fystack endpoints, credentials, API responses, contract IDs,
    transaction hashes, deployment status, or sponsor eligibility.
14. Keep secrets server-side and out of git, docs, logs, screenshots, and chat.

## Current implementation boundaries

- `packages/netting-engine/` is the deterministic TypeScript netting engine.
- `contracts/netcircle/` is the Soroban registry and escrow contract.
- `apps/web/` is a zero-dependency local dashboard and server-side Fystack
  adapter boundary.
- The contract has compiled and passed unit tests, but must not be described as
  deployed until a testnet contract ID and transactions are recorded.
- The Fystack adapter currently reports configuration honestly and refuses
  operational calls until the sandbox API surface is verified.
- The web dashboard currently demonstrates the flow with local state; do not
  describe it as wired to a live contract until that integration exists.

Always verify these statements against the code and
`docs/project-status-and-handoff.md`; update that file when status changes.

## Engineering workflow

1. Inspect `git status`, the current branch, and relevant code before editing.
2. Preserve unrelated user changes. Do not reset, force-push, or rewrite shared
   history without explicit owner approval.
3. Make the smallest coherent change that satisfies the task.
4. Add or update tests for behavior changes, especially money movement,
   authorization, deadlines, refunds, and exclusion rules.
5. Run the relevant tests. For broad changes run:
   - `npm test`
   - `npm --prefix apps/web run check`
   - `cargo test --manifest-path contracts/netcircle/Cargo.toml`
6. Update documentation in the same change when behavior, status, interfaces,
   deployment evidence, or open work changes.
7. Report exactly what was verified and what remains unverified.

## Repository-specific cautions

- Keep `contracts/netcircle/Cargo.lock` committed. It pins
  `ed25519-dalek 2.2.0`; a fresh resolve to 3.0 breaks the Soroban SDK 22
  test utilities used by this project.
- Soroban bucket symbols cannot contain a hyphen. Use values such as `2026W51`
  on-chain, even if an off-chain display bucket uses another format.
- The contract caps a cycle at 64 invoices to bound recomputation.
- The admin is currently also operator and dispute resolver. Treat separation
  of these roles as future hardening, not current behavior.
- Hashes are audit attestations. Contract safety comes from authorization,
  state checks, recomputation, exact deposits, and escrow balance checks.
- A funded cycle near its deadline needs careful state-transition tests before
  changing settle/cancel behavior.

## Documentation rules

- `README.md` is the concise judge-facing entry point. Keep internal strategy,
  checklists, and agent instructions out of it.
- `docs/` is the complete project record. Put design rationale, risks, status,
  runbooks, and handoff details there.
- Date status claims and distinguish implemented, tested, deployed, integrated,
  planned, and unverified.
- When a task completes, update `docs/project-status-and-handoff.md` with the
  evidence and remove or revise the corresponding open-work item.
- Record major product or architecture changes in
  `docs/decisions-and-risks.md`.

## Definition of done

A task is done only when the requested behavior or document exists, relevant
tests pass, public claims match evidence, documentation is synchronized, and
the final report names any remaining blocker or unverified dependency.
