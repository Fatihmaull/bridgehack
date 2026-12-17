# NetCircle — Devil's-Advocate Fixes

What we attacked in our own idea before building, and what changed because of
it. Source: internal stress test, 16 Dec 2026. Verdict going in: demo 8.5/10,
submission 7.5/10, startup-today 4.5/10. The existential risks are **network
density, participant incentives, legal set-off, and distribution** — not the
smart contract.

> The sentence we have to beat: *"NetCircle solves an elegant coordination
> problem for a network that may not exist, with savings that are easy to
> exaggerate, in a market that already has netting players, while asking SMEs
> to change payment behaviour and accept new legal risk."*

## Fixes applied (in code, fixtures, or copy)

### 1. Claim corrected: gross payment flow, not liquidity saved
- **Attack:** $400k → $60k is an 85% drop in *gross payment flow*. With optimal
  sequencing, bilateral payments reuse the same cash down the chain, so peak
  external cash need can be ~the residual anyway. "85% liquidity saved" is
  misleading as a general claim.
- **Fix:** All copy says **"85% less gross payment flow in this demo"** (and
  ~76% for the messy fixture). Honest wins restated: fewer cross-border
  transfers, less FX spread/fees, no chain-delay risk, one coordinated
  settlement. Banned phrasing anywhere in README/pitch/video: "liquidity
  saved", "85% cheaper", any unqualified savings percentage.

### 2. Messy fixture added — perfect circle is cherry-picked
- **Attack:** Six SMEs, one closed loop, one currency, one bucket, one net
  debtor. Real graphs: open chains, partial invoices, mixed currencies/dates.
  An open chain nets almost nothing.
- **Fix:** Second fixture ships in the engine with tests: 8 SMEs, branching
  graph, **$460k gross → $110k residual**, 4 net debtors / 4 receivers, and 4
  excluded invoices (disputed, not dual-approved, wrong due bucket, wrong
  currency). Demo script shows it explicitly and states value depends on graph
  density. Open unknown admitted: we have no data on what share of real SME
  invoices form cycles in one bucket.

### 3. Consent per cycle before invoices lock
- **Attack:** Net receivers get far less cash than their gross receivables
  (economically fair, psychologically/accountingly hard), and a reluctant
  participant can stall everyone. Netting people by surprise kills trust.
- **Fix:** Explicit **consent step per cycle**: each participant sees exact net
  positions and consents before their invoices lock. No consent → invoices not
  in the cycle. Dispute window closes at lock; after lock the cycle settles or
  cancels as a whole (no mid-cycle recompute).

### 4. Cancel/refund as a first-class, demoed path
- **Attack:** All-or-nothing escrow protects funds but gives one non-depositor
  a veto; griefing (delay without theft) is real. Hiding the failure path
  invites judge suspicion.
- **Fix:** Short deposit deadline; on expiry/cancel, **full refund** of all
  deposits and invoices return to `active`. Demo script narrates this path
  unprompted. Roadmap mitigations named honestly: reputation/penalties,
  partial settlement for ready subsets (not in MVP).

### 5. Prior art acknowledged up front
- **Attack:** Cycles (multilateral netting as core product, funded) and Paygrid
  (stablecoin PSPs) already exist; banks/ERPs/marketplaces own invoice data and
  distribution. Claiming novelty = instant credibility loss.
- **Fix:** README, architecture doc, and demo open with the acknowledgment.
  Differentiation stated narrowly: cross-border SME trade-payables segment,
  dual-approved Soroban registry, residual-only USDC on Stellar, Fystack
  treasury. Never "we invented netting."

### 6. Operator trust stated, transparency mechanisms named
- **Attack:** Operator still selects invoices, runs the engine, commits results.
  If participants trust the operator that much, a database + escrow account is
  cheaper and more private. "Why blockchain?" is a legitimate kill question.
- **Fix:** Docs/pitch concede MVP is **not trustless**. Countermeasures made
  concrete: deterministic open engine (anyone recomputes), committed inputs +
  `result_hash`, consent per cycle, atomic escrow with cancel/refund. Residual
  trusted parts listed: selection fairness, liveness, off-chain invoice truth.

### 7. Legal set-off disclaimer, prominent
- **Attack:** Multilateral set-off needs valid contractual consent across
  jurisdictions; trade terms may ban assignment/set-off; insolvency law can
  unwind pre-bankruptcy netting as preferential. On-chain "settled" ≠ legally
  discharged.
- **Fix:** Disclaimer in architecture doc + README + Q&A: MVP is a consent +
  settlement mechanism, **not** automatic legal novation. Production requires
  master netting agreement + per-jurisdiction review.

### 8. Privacy: hash-only, metadata leakage admitted
- **Attack:** SMEs won't expose payables/receivables/margin/liquidity stress to
  competitors. On-chain registry + positions leak exactly that.
- **Fix:** Invoice documents off-chain, **`doc_hash` only** on-chain. Docs
  admit identities/cycle membership/positions remain visible; no ZK in MVP;
  commitment/ZK roadmap doesn't fully solve metadata. Named as adoption cost,
  not waved away.

### 9. Exposure caps against fictitious/collusive invoices
- **Attack:** Dual approval proves agreement, not delivery, fair price, or that
  the invoice isn't financed elsewhere. Colluding pairs can fabricate invoices.
  Hash proves integrity, not truth.
- **Fix:** **Per-participant exposure cap** per cycle bounds blast radius in
  MVP. Real fixes (KYB, PO/ERP verification, cross-platform dedup, audit
  sampling) listed as roadmap with their onboarding-friction cost stated.

### 10. Cold-start wedge: one dense community, with kill criterion
- **Attack:** Worthless until density threshold; SME-by-SME sales = empty
  dashboard. Via marketplace/association, the real customer is the platform —
  which could build it or buy Cycles/Paygrid.
- **Fix:** Wedge defined as **one dense community** (marketplace / association /
  distributor network) with recurring, verifiable invoice density in one
  currency + bucket, onboarded as a network. Kill criterion stated publicly:
  no such community → NetCircle is a clearing feature, not a company.

### 11. Status honesty: contract + Fystack not done yet
- **Attack:** Demo that looks like simulation, or sponsor logo without API use,
  destroys credibility and possibly sponsor-track eligibility.
- **Fix:** As of 16 Dec 2026, docs state plainly: engine + web run **locally**;
  Soroban contract **compiled + 8/8 unit tests pass as of 17 Dec 2026**
  (release WASM builds; `Cargo.lock` pins `ed25519-dalek 2.2.0` because a
  fresh resolve breaks soroban-sdk 22 testutils), **not yet deployed to
  testnet**, no contract ID/tx to show; Fystack adapter
  **unverified / not configured**, **no API call made**. Claims get upgraded
  only when demonstrated. Fystack verification is on the critical path, not an
  afterthought (see `submission-checklist.md`).

### 12. Money representation: USDC 7 decimals, BigInt only
- **Attack:** Float rounding or wrong-decimal assumptions in a money demo are
  unforced errors judges notice.
- **Fix:** All amounts are **USDC minor units, 1 USDC = 10,000,000 (7
  decimals)**, matching Stellar USDC SAC, carried as `BigInt` end-to-end in the
  engine. Zero-sum invariant enforced exactly.

## Not fixed — admitted open risks

| Risk | Why it's still open |
|---|---|
| No identified dense launch community | Needs real outreach/data; can't be coded in 3 days |
| Unknown % of invoices forming same-bucket cycles | No market data; demo numbers are illustrative |
| Finance managers may refuse multilateral set-off | Behaviour/legal question, untested |
| KYB/legal/onboarding cost bearer unknown | Business-model question; fee math unproven (0.1% of $400k demo gross = $400) |
| Platform owners may build/buy instead | Distribution risk inherent to the wedge |
| USDC on/off-ramp friction (wallet, trustline, KYB, local FX, tax) | Residual-only shrinks but doesn't remove it; Fystack sandbox ≠ production onboarding; Gaian cash-out is roadmap only |
| Dispute as negotiation weapon | Mitigated by lock timing; un-dispute/arbitration is roadmap |
| Griefing via non-deposit | Funds safe via cancel/refund; time/certainty loss remains |

## Rules that came out of this (apply to README, pitch, video, Q&A)

1. "Less gross payment flow in this demo" — never unqualified "liquidity saved."
2. Acknowledge Cycles/Paygrid before being asked.
3. Show the messy fixture; label the circle as the clean case.
4. Show consent + cancel/refund; don't only demo the happy path.
5. State operator trust, legal set-off limits, and privacy leakage unprompted.
6. Claim testnet/Fystack only when it's on screen with IDs/hashes/logs.
7. Cold-start answer = one dense community + kill criterion, never "SMEs will come."
