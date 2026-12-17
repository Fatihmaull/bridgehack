# @netcircle/netting-engine

Deterministic multilateral netting for NetCircle.

- Amounts are `bigint` USDC minor units. **1 USDC = 10,000,000 minor units (7 decimals)**, matching Stellar USDC SAC and the Soroban contract `i128` amounts.
- Only dual-approved, undisputed invoices in the same currency and due bucket are included.
- Excluded invoices always carry a reason; nothing is silently dropped.
- `grossFlowReductionBps` measures less gross payment flow. It is **not** a cash or liquidity saving claim.
- `canonicalPayload` is deterministic and intended to be SHA-256 hashed and committed on-chain.

Run tests:

```bash
npm test
```

Fixtures: `src/demo-fixture.ts` (perfect 6-SME circle, $400k → $60k) and `src/messy-fixture.ts` (branching 8-SME graph, $460k → $110k, four debtors).
