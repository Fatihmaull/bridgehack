# NetCircle — Demo Script (90 seconds) + Judge Q&A

> Honesty rules for whoever presents:
> - Say **"85% less gross payment flow in this demo"** — never "85% liquidity saved."
> - Acknowledge **Cycles / Paygrid** before a judge does.
> - State the real status if asked: engine + web run locally; contract not yet
>   compiled + unit-tested 17 Dec (8/8), not yet deployed to testnet; Fystack adapter not configured,
>   no API call made yet. Update this script the moment any of that changes —
>   and only claim testnet/Fystack once it's actually on screen.

## The 90-second script

**[0:00–0:15] The problem, on the graph.**
"Six SMEs — Indonesia, Chile, Türkiye, Philippines, Vietnam, Indonesia — owe
each other $400,000 in a circle of trade invoices. Today that's six separate
cross-border payments: six FX spreads, six fees, and everyone waiting on the
previous payer. Multilateral netting solves this in corporate treasury —
Cycles and Paygrid prove the mechanism. NetCircle brings it to cross-border
SME trade payables, on Stellar."

**[0:15–0:30] Dual approval + dispute exclusion.**
"Every invoice here was approved by **both** payer and payee in the Soroban
registry before it could enter netting. This extra $25k invoice is disputed —
watch it get excluded automatically, with the reason shown. Disputed,
unapproved, wrong-currency, or wrong due-bucket invoices never enter a cycle."

**[0:30–0:45] Consent, then netting.**
"Before anything locks, each participant sees their exact net position and
consents to **this cycle** — nobody is netted by surprise. Run netting: the
$400k circle collapses to one residual. A pays $60k; B receives $20k; the
other four receive $10k each. That's 85% less gross payment flow in this demo."

**[0:45–1:05] Residual-only settlement.**
"Only the residual moves. A deposits $60k USDC into escrow — via the Fystack
treasury path *[only say this if the sandbox call is really wired; otherwise:
'through the treasury path, Fystack sandbox integration in progress']* — and
settlement is atomic: all-or-nothing. If A doesn't deposit by the deadline,
the cycle cancels, every deposit refunds in full, and invoices go back to
active. Nobody can lose escrowed funds to someone else's refusal."

**[1:05–1:20] The messy case (don't skip this).**
"That circle was the clean case, so here's the messy one: eight SMEs,
branching graph, four net debtors, four excluded invoices. $460k gross becomes
$110k residual — about 76% less gross payment flow. The value depends on graph
density, and we'd rather show you that than cherry-pick."

**[1:20–1:30] Close.**
"NetCircle: dual-approved invoices, consent per cycle, residual-only USDC
settlement on Stellar. The wedge is one dense trade community first — a
marketplace or association whose members already owe each other money — not
cold-starting SMEs one by one."

### If time is cut to 60 seconds
Drop the messy-case segment to one sentence ("the branching 8-SME case goes
$460k → $110k") and shorten the problem setup. Never cut: prior-art
acknowledgment, dispute exclusion, consent, cancel/refund, claim wording.

### If the live demo breaks
Fall back to the recorded video / screenshots in this order: gross graph →
exclusion reasons → consent screen → net positions → residual → cancel/refund.
Narrate the same script. Do not improvise new claims under pressure.

## Judge Q&A — short answers, no bluffing

**"Isn't this just Cycles / Paygrid?"**
"The mechanism is proven prior art — we say so in the README. Our wedge is the
segment: cross-border SME trade payables, with a dual-approved Soroban invoice
registry, residual-only USDC settlement on Stellar, and a Fystack treasury path.
We're not claiming to have invented netting."

**"85% liquidity saved?"**
"No — 85% less **gross payment flow** in the demo, $400k to $60k. With
perfectly sequenced bilateral payments, cash can be reused down a chain, so we
don't claim 85% cash saved. The real wins: fewer cross-border transfers, less
FX spread and fees, no chain-delay risk."

**"Your demo is a perfect circle. Real graphs are messy."**
"Agreed — that's why the second fixture is a branching 8-SME graph: $460k to
$110k, four debtors, four exclusions. Netting value depends on density and
structure; an open chain nets very little. We don't have market data on what
share of SME invoices form cycles in one bucket — that's the key unknown."

**"Cold start: why would the first SMEs join?"**
"They wouldn't, one by one — value only appears past a density threshold. The
wedge is one already-dense community: a marketplace, trade association, or
distributor network onboarded as a network. If no such community has verifiable
invoice density, this is a clearing feature inside a platform, not a standalone
company. That's our kill criterion."

**"Why blockchain / why Stellar? The operator still runs the cycle."**
"Fair challenge. In the MVP the operator selects invoices and commits results —
we don't claim trustlessness. Soroban gives a dual-approval registry nobody can
rewrite quietly, all-or-nothing escrow with cancel/refund, and a committed
result hash anyone can recompute from the deterministic open engine before
consenting. Stellar is the residual rail: USDC, 7-decimal minor units, cheap
and fast. If participants fully trusted the operator, a database + escrow
account would do most of this — the on-chain part is about verifiability, not
magic."

**"What's actually built vs. planned?"** *(answer with current truth)*
"Netting engine and web demo run locally with unit tests, including the messy
fixture. The Soroban contract compiles and passes 8/8 unit tests as of
17 Dec, but it's not deployed to testnet yet and there's no contract ID. The Fystack adapter is not configured and hasn't made an API call
yet. Those are the critical path before the 19 Dec internal submission target."
*(Update this answer as each item lands; never present planned as done.)*

**"Dual approval doesn't prove the invoice is real."**
"Correct — it proves both sides agree on the record, not that goods shipped or
the invoice wasn't financed elsewhere. MVP mitigations: per-participant
exposure caps and dispute exclusion. Real mitigations — KYB, PO/ERP checks,
dedup, audit sampling — are roadmap and add onboarding friction we won't hide."

**"Legal set-off across jurisdictions?"**
"A contract marking an invoice 'settled' doesn't discharge debt in court. Trade
terms may ban set-off, and insolvency law can challenge pre-bankruptcy netting.
MVP is a consent + settlement mechanism; production needs a master netting
agreement and per-jurisdiction review. It's in our README as a disclaimer, not
fine print."

**"Privacy? SMEs won't publish their payables."**
"Documents stay off-chain — hash only. But identities, cycle membership, and
net positions are visible on-chain, and that metadata is commercially
sensitive. No ZK in MVP; commitment schemes are roadmap and don't fully solve
metadata leakage. This is a real adoption cost."

**"What if a net debtor just refuses to deposit?"**
"Then nobody loses money: deadline passes, cycle cancels, deposits refund in
full, invoices reactivate. What they lose is time and certainty — one
participant effectively has a veto, and griefing is possible without stealing.
Mitigations: consent before locking, short deposit deadlines, reputation;
partial settlement for ready subsets is roadmap."

**"Dispute as a weapon?"**
"Yes — disputing excludes an invoice, so it can force renegotiation or delay.
In MVP dispute is only possible before cycle consent locks positions; after
lock, the cycle completes or cancels as a whole. Un-dispute/arbitration flow is
roadmap."

**"Business model?"**
"Honestly unproven. A 0.1% fee on the demo's $400k gross is $400 — before KYB,
legal, onboarding. It likely works as an API feature inside a marketplace/ERP/
treasury platform better than as a direct SME product. We won't sell fee math
before there's evidence of network density."

**"Why would the platform that owns the network not build this itself?"**
"They might — or pick Cycles/Paygrid/a bank. Our bet is the Stellar + Fystack
settlement path and being the neutral clearing layer across communities, not
inside one. If that bet is wrong, the kill criterion above applies."
