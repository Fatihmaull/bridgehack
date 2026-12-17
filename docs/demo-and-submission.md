# Demo and Submission

## Demo objective

Show that circular SME trade obligations can be cleared multilaterally with
dual approval, participant consent, residual-only USDC settlement, and refund
protection.

## Primary scenario

Six SMEs owe each other $400k in a circular network.

- Gross obligations: $400k
- Residual movement: $60k
- Result: 85% less gross payment flow in this demo
- One disputed invoice is excluded

Narrative:

1. Show the gross obligation network.
2. Show that invoices require approval from both parties.
3. Exclude the disputed invoice with its reason.
4. Compute net positions.
5. Obtain participant consent.
6. Collect the $60k residual from the net debtor.
7. Settle all net creditors atomically.
8. Contrast six gross cross-border payments with one residual settlement flow.

## Branching scenario

Eight SMEs form a branching network rather than a perfect circle.

- Gross obligations: $460k
- Residual movement: $110k
- Four net debtors and four net receivers
- Four excluded invoices with explicit reasons
- Result: 76.08% less gross payment flow

Use this scenario to show the engine is not limited to a circular example.

## Failure scenario

Show a net debtor withholding residual:

1. Other deposits enter escrow.
2. Settlement remains unavailable because funding is incomplete.
3. Deadline passes.
4. Cycle is cancelled.
5. Deposits are refunded in full.
6. Invoices become active again.

This demonstrates that one participant's refusal can delay a cycle but cannot
capture other participants' escrowed funds.

## Claims to use

- “Multilateral netting is proven in corporate treasury; NetCircle brings it to
  cross-border SME trade payables.”
- “Invoices enter only after both payer and payee approve.”
- “Participants consent to each cycle before invoices lock.”
- “The contract recomputes positions and controls residual escrow.”
- “Only the residual moves in USDC on Stellar.”
- “The demo shows 85% less gross payment flow.”

## Claims to avoid

- “We invented multilateral netting.”
- “85% liquidity saved.”
- “Trustless invoice verification.”
- “Automatic legal set-off.”
- “Live Fystack integration” before sandbox evidence.
- “Deployed on testnet” before contract ID and transactions exist.

## Submission checklist

### Product evidence

- [ ] Dashboard runs from a fresh clone.
- [ ] Circular scenario completes.
- [ ] Branching scenario completes.
- [ ] Dispute exclusion is visible.
- [ ] Consent step is visible.
- [ ] Settlement completes.
- [ ] Cancel/refund scenario completes.
- [ ] Audit trail is understandable.

### Technical evidence

- [ ] Engine tests pass.
- [ ] Web tests and syntax check pass.
- [ ] Contract tests pass.
- [ ] Release WASM builds.
- [ ] Testnet contract ID recorded.
- [ ] Happy-path transaction hashes recorded.
- [ ] Cancel/refund transaction evidence recorded.
- [ ] Fystack sandbox evidence recorded, if claimed.

### Repository

- [ ] README is judge-facing and accurate.
- [ ] Run instructions work.
- [ ] Architecture documentation is linked.
- [ ] No secrets or private credentials are committed.
- [ ] Public claims match evidence.
- [ ] Repository is public and linked from the submission profile.

### Submission material

- [ ] Short product description.
- [ ] Problem and target user.
- [ ] Stellar/Soroban usage.
- [ ] Fystack usage, only if verified.
- [ ] Demo video or live demo link.
- [ ] Repository link.
- [ ] Team and eligibility information required by the hackathon.
- [ ] Known limitations stated honestly.

## Internal target

For Stellar Build Your Bridge, the internal submission target is 19 December
2026 evening, with 20 December 2026 treated as buffer because the exact deadline
time must be confirmed from official submission channels.
