# NetCircle — Submit malam ini (19 Des 2026)

## Preflight terverifikasi 19 Des siang
- Repo publik, branch `main`, head `aaf43e4`: https://github.com/Fatihmaull/bridgehack
- README judge-facing memuat kedua fixture ($400k→$60k, 85% less gross
  payment flow; $460k→$110k, 76.08%), cara menjalankan demo, dan bukti
  testnet (contract utama + smoke instance + tx settle/cancel-refund).
- Contract utama hidup di StellarExpert testnet:
  `CCONWIPM2UERBU53TLPFRX4IBYY634AZUN6VKLHZJTUFBOIPY6HGU6OQ`
  (dibuat 18 Des 2026, WASM contract).
- Video demo draft 90 detik (slide + narasi AI, tanpa klaim Fystack):
  link unduhan sementara ada di `docs/handoff-brief-19dec.md` Section 2.
  Upload ulang ke tempat permanen sebelum submit.
- Copy di bawah bersih: tidak ada placeholder. Section Fystack sengaja
  TIDAK dimasukkan — tambahkan hanya kalau smoke terautentikasi benar-benar
  jalan dan ada bukti wallet/tx sebelum submit.

## Yang hanya Maul yang bisa verifikasi sebelum submit
1. **Stellar Passport**: profil builder ada, GitHub yang sama dengan Rise In
   terhubung, dan repo `bridgehack` terhubung di Passport. Aturan hackathon:
   profil hilang = diskualifikasi otomatis. Ini belum pernah terkonfirmasi.
   Berlaku untuk semua anggota tim kalau tidak solo.
2. Video demo: pakai draft pagi ini, revisi, atau rekam dashboard sendiri.
3. Fystack: kejar sandbox sore ini untuk track sponsor, atau submit
   main track saja dengan copy bersih di bawah.

## Copy paste-ready (main track)

**One-liner**
NetCircle cancels circular SME trade debts across borders and settles only
the residual in USDC on Stellar.

**Short description**
Cross-border SME suppliers pay each other gross, invoice by invoice, even
when their obligations form a circle. NetCircle registers trade invoices
only after both payer and payee approve them, excludes disputed invoices
with explicit reasons, and computes multilateral net positions. After every
participant consents to a cycle, net debtors deposit only their residual
USDC into Soroban escrow and net creditors are paid atomically. In our demo,
$400k of obligations settle with $60k of residual movement — 85% less gross
payment flow. A second, branching scenario (8 SMEs, $460k → $110k residual,
76.08% less gross payment flow) shows it is not just a perfect circle.

**Problem & target user**
SMEs in cross-border supply chains (e.g. LatAm–APAC–Türkiye) face repeated
international transfers, fees/FX spread on every gross payment, and chain
delay risk when one payment waits on another. Multilateral netting is proven
in corporate treasury; smaller firms lack access to it for trade payables.

**How Stellar / Soroban is used**
- Soroban contract = dual-approved invoice registry + residual escrow.
- Contract recomputes net positions on commit (does not trust off-chain math).
- Exact residual deposits, all-or-nothing settlement, cancel + full refund
  with invoice reactivation if funding is incomplete by the deadline.
- Amounts in integer USDC minor units (7 decimals).
- Main testnet instance, initialized with Circle testnet USDC SAC
  (`CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA`),
  exposure cap 100,000 USDC, 24h deposit window:
  contract `CCONWIPM2UERBU53TLPFRX4IBYY634AZUN6VKLHZJTUFBOIPY6HGU6OQ`,
  deploy tx `e5141207468985b67aed03e8776a6aee31119d866fb0d097cbac2bba15947005`,
  initialize tx `cfd30eef1000f431ac9a068ce95e3a69b714b5fa12701d77324eeea382ae7f94`.
- Full smoke ran on a second instance of the same WASM with a mintable test
  token (NCTEST), so every path could be exercised end to end:
  contract `CAJ3WOGLM6P3RKCP45E43Z4YMVCWU2M373HFMXSXHYBKX7PXK7EYQY5J`,
  atomic settle tx `f3cbb1c355ca20632605c18c9751eea3bd9a16b35200b5e10ba1d262dbd0b38c`
  (disputed invoice excluded, exact residual deposit, creditors paid),
  cancel + full refund tx `d9dc818033e71f1c63b141e181075546aa4b63c286b15fd2ed1257c3fced412e`
  (incomplete funding by deadline). Final participant balances matched the
  computed net positions exactly.

**Honest limitations**
- Multilateral netting is not new (Cycles, Paygrid are prior art);
  differentiation is the SME trade-payables segment + dual-approved
  Soroban registry + consent + residual-only Stellar settlement.
- No automatic legal set-off: production needs a master netting agreement
  and jurisdiction review.
- Dashboard demo runs on local state; contract evidence is separate.
- Admin currently also acts as operator/dispute resolver (hardening roadmap).

**Repo**
https://github.com/Fatihmaull/bridgehack
