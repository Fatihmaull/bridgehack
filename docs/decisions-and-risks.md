# Decisions and Risks

## Decision log

### D-01: Build NetCircle for Build Your Bridge

NetCircle was selected over alternative financing concepts because it has a
deterministic mechanism, a clear demo, no credit pool, and a direct fit with
cross-border payments and USDC settlement.

### D-02: Acknowledge multilateral-netting prior art

Cycles and Paygrid already build multilateral netting. NetCircle differentiates
through SME trade payables, dual-approved Soroban registry, participant
consent, residual-only Stellar settlement, and business treasury.

### D-03: Dual approval before eligibility

Both debtor and creditor must approve an invoice. This prevents unilateral
invoice injection but does not prove underlying trade truth.

### D-04: Participant consent per cycle

Participants consent to a specific cycle before invoices lock. This prevents an
operator from forcing participants into unseen positions.

### D-05: Off-chain engine, on-chain recomputation

The TypeScript engine provides deterministic calculation and user experience.
The Soroban contract recomputes positions at commit so safety does not depend on
trusting the operator's submitted result.

### D-06: All-or-nothing escrow

Settlement occurs only when residual funding is complete. Incomplete cycles
cancel and refund. Partial settlement is future work.

### D-07: Single-currency USDC MVP

Multi-currency netting and FX conversion are excluded until the core clearing
mechanism, legal model, and liquidity path are validated.

### D-08: Hash-only invoice documents

Documents remain off-chain. Hashes provide integrity linkage without publishing
commercial documents.

### D-09: One registry-plus-escrow contract

A single contract reduces MVP integration complexity. Role and contract
separation can be revisited for production hardening.

### D-10: Fail-closed Fystack adapter

No provider endpoint is guessed. Operational calls remain disabled until the
sandbox API is verified.

### D-11: Judge-facing README, complete docs

The root README is concise and judge-facing. The `docs/` directory contains the
complete design, risk, operations, and agent handoff record.

## Major risks

### Network density and cold start

Netting requires overlapping obligations. Isolated SMEs receive little value
until enough counterparties join. The wedge is an existing dense trading
community or platform, not one-by-one SME acquisition.

Mitigation: start with a marketplace, association, distributor network, or
supply-chain cluster with recurring invoice density in one currency and due
bucket.

### Participant incentives

Net debtors benefit visibly from reduced gross payments. Net creditors must
accept that large invoices are offset rather than paid in full cash. Any
participant can delay by disputing, withholding consent, or not depositing.

Mitigation: explicit consent, short deadlines, cancel/refund, exposure caps,
clear position previews, and future reputation or penalty rules.

### Legal set-off

Cross-border set-off may be restricted by contract terms, tax rules, insolvency
law, or jurisdiction. Smart-contract settlement does not automatically resolve
legal discharge.

Mitigation: master netting agreement and jurisdiction review before production.

### Invoice truth and collusion

Dual approval does not prove delivery or prevent fictitious invoices created by
colluding parties.

Mitigation: exposure caps now; KYB, PO/delivery verification, ERP checks,
deduplication, and audit sampling later.

### Privacy

On-chain metadata can reveal trading relationships and approximate positions.

Mitigation: hash-only documents now; evaluate commitments, selective
disclosure, or confidential computation later.

### Operator trust and distribution

The operator selects cycles and resolves disputes. Platforms that already own
invoice data and distribution may build netting themselves or choose an
existing provider.

Mitigation: deterministic recomputation, consent, audit trail, role separation,
and positioning as an embeddable clearing feature as well as a network.

### Treasury and cash-out friction

Participants still need USDC access, wallets or treasury accounts, compliance
checks, accounting treatment, and possibly local-currency conversion.

Mitigation: Fystack business-treasury path and future anchor or local payout
integrations, verified before public claims.

### Business-model validation

Fees on netted volume may not cover KYB, legal, onboarding, support, and
integration costs if network density is low.

Mitigation: validate willingness to pay with a dense community and compare fees
against transfer, FX, reconciliation, and working-capital costs avoided.

## Open product questions

- Which initial community has verifiable overlapping invoice density?
- What share of its invoices share currency and due bucket?
- Will finance managers approve multilateral set-off?
- Who pays KYB, legal, and onboarding costs?
- What fee is cheaper than current payment and working-capital costs?
- Should NetCircle be a standalone network, an API, or both?
- What reputation or penalty mechanism should handle repeated non-deposit?
