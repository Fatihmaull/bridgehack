# NetCircle — Handoff Brief untuk Agent Berikutnya

Dibuat: 19 Desember 2026 malam (WIB), untuk menyelesaikan submission
**Stellar Build Your Bridge**. Deadline resmi: **20 Desember 2026** (jam persis
belum terkonfirmasi — perlakukan 20 Des sebagai buffer, submit secepatnya).
Target internal semula: submit 19 Des malam.

> **Untuk GPT/agent yang menerima brief ini:** semua file relevan sudah ada
> di repo ini. Mulai dari file ini (`docs/handoff-brief-19dec.md`), lalu
> `AGENTS.md`, lalu `docs/project-status-and-handoff.md`. File pendamping:
> `docs/submission-copy-19dec.md` (copy paste-ready),
> `scripts/fystack-stellar-smoke.mjs` (smoke Fystack, jalankan lokal dengan
> env Maul), dan draft video demo di link pada Section 2. Kerjakan P0
> Section 3 sampai DoD Section 4 terpenuhi; jangan buka topik lain.
> Prompt siap tempel untuk menyerahkan pekerjaan ini ada di
> `docs/master-prompt-gpt.md`.

Pemilik project: **Maul**. Instruksi Maul terakhir: fokus hanya menyelesaikan
Build Your Bridge, jangan bahas topik lain. Stellar Passport sudah
dikonfirmasi aman oleh Maul pada 19 Des malam. Maul memutuskan mengejar
Fystack sandbox sebelum submit.

---

## 1. Konteks project

**NetCircle** adalah clearing network untuk trade payables SME lintas negara
di Stellar:

> NetCircle cancels circular SME trade debts across borders and settles only
> the residual in USDC on Stellar.

Cara kerja:

1. Invoice dagang didaftarkan dengan payer/debtor, payee/creditor, amount,
   due bucket, dan document hash (dokumen asli tetap off-chain).
2. Invoice hanya eligible setelah **kedua pihak approve** (dual approval).
   Salah satu pihak bisa dispute; invoice disputed di-exclude dengan alasan
   eksplisit.
3. Invoice eligible dalam currency + due bucket yang sama membentuk cycle.
   Semua peserta harus **consent** ke cycle spesifik sebelum invoice dikunci.
4. Netting engine deterministik (TypeScript, `bigint` minor units) menghitung
   net position tiap peserta: `receivables - payables`.
5. Kontrak Soroban **menghitung ulang posisi on-chain** saat commit dan
   menolak posisi yang tidak cocok.
6. Net debtor deposit **persis residualnya** ke escrow Soroban.
7. Escrow membayar net creditor secara atomik (all-or-nothing). Jika funding
   tidak lengkap sampai deadline, cycle bisa di-cancel, deposit refund penuh,
   invoice aktif lagi.

Unit: USDC 7 desimal di semua lapisan. 1 USDC = 10.000.000 minor units.

Demo fixture:

- **Circular:** 6 SME, gross $400k → residual $60k, **85% less gross payment
  flow in this demo**. Satu invoice disputed $25k ter-exclude.
- **Branching/messy:** 8 SME, gross $460k → residual $110k, 4 net debtor,
  **76.08% less gross payment flow**, 4 invoice ter-exclude.

Klaim yang WAJIB dijaga:

- $400k→$60k adalah **85% less gross payment flow**, BUKAN "85% liquidity
  saved" / "85% cash saved".
- Multilateral netting **bukan mekanisme baru**. Prior art: Cycles dan
  Paygrid. Diferensiasi NetCircle: segmen SME trade payables lintas negara
  (LatAm–APAC–Türkiye) + dual-approved invoice registry Soroban + consent
  per cycle + residual-only USDC settlement di Stellar + treasury Fystack.
- Tidak ada automatic legal set-off. Produksi butuh master netting agreement
  dan legal review per yurisdiksi.
- Dual approval membuktikan kedua pihak sepakat atas record yang sama, bukan
  membuktikan barang/jasa benar-benar terkirim.
- Dashboard demo berjalan di local state; bukti kontrak terpisah. Jangan
  klaim dashboard sudah terhubung live ke kontrak.
- Admin saat ini juga operator dan dispute resolver (hardening roadmap).

Track: Payments & Remittances (utama). Track sponsor **Stellar Payments with
Fystack & Gaian** mensyaratkan memakai Fystack atau Gaian API. Belum
terverifikasi apakah satu project boleh masuk main track + sponsor track
sekaligus — cek form submission sebelum berasumsi.

---

## 2. Yang sudah selesai (terverifikasi, jangan diulang)

### Repository

- Repo publik resmi: https://github.com/Fatihmaull/bridgehack
- Branch `main`, head terakhir terverifikasi: `aaf43e4`
  ("Require Fystack workspace id and record testnet contract ids").
- `README.md` judge-facing: problem, demo, cara kerja, why Stellar, bukti
  testnet, cara run. JANGAN masukkan cold-start/internal checklist ke README.
- `AGENTS.md` di root: rules agent. `docs/` berisi 16 dokumen perancangan
  lengkap (brief, PRD, arsitektur, domain model, engine, kontrak, web,
  Fystack, security/legal, testing, deployment, demo/submission,
  decisions/risks, status/handoff, agent workflow).
  **Baca `AGENTS.md` lalu `docs/project-status-and-handoff.md` sebelum kerja.**
- Fresh clone terverifikasi 19 Des: engine test 11/11, web test 13/13 lulus.

Struktur:

```text
apps/web/                  Dashboard demo + Fystack adapter (server-side)
contracts/netcircle/       Soroban registry + escrow
packages/netting-engine/   Engine deterministik + fixture
docs/                      Dokumentasi lengkap
```

### Kontrak Soroban

- Registry + escrow satu kontrak: propose, dual approve, dispute/resolve,
  create cycle (reserve), consent, commit dengan recompute on-chain, exact
  residual deposit, atomic settle, cancel/refund, exposure cap, deadline,
  events, typed errors, TTL extension. Maks 64 invoice per cycle.
- Contract test 8/8 lulus (17 Des).
- **Build WASM wajib target `wasm32v1-none`.** Build `wasm32-unknown-unknown`
  ditolak testnet: `WasmVm InvalidAction`.
- `contracts/netcircle/Cargo.lock` mem-pin `ed25519-dalek 2.2.0`. Fresh
  resolve ke 3.0 mematahkan testutils soroban-sdk 22. **Jangan hapus pin ini.**
- Bucket `Symbol` tidak boleh mengandung hyphen: `2026W51` valid,
  `2026-W51` invalid.

### Deploy testnet (selesai 18 Des 2026)

Instance utama, initialize dengan Circle testnet USDC SAC:

- Contract: `CCONWIPM2UERBU53TLPFRX4IBYY634AZUN6VKLHZJTUFBOIPY6HGU6OQ`
- USDC SAC: `CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA`
  (issuer Circle testnet `GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5`)
- Exposure cap 100.000 USDC, deposit window 86.400 detik (24 jam).
  Config sudah dibaca balik on-chain dan cocok.
- Deploy tx: `e5141207468985b67aed03e8776a6aee31119d866fb0d097cbac2bba15947005`
- Initialize tx: `cfd30eef1000f431ac9a068ce95e3a69b714b5fa12701d77324eeea382ae7f94`
- Explorer: https://stellar.expert/explorer/testnet/contract/CCONWIPM2UERBU53TLPFRX4IBYY634AZUN6VKLHZJTUFBOIPY6HGU6OQ

Smoke instance (WASM sama, token mintable NCTEST, window 240 detik) —
dipakai karena Circle testnet USDC butuh captcha faucet + trustline:

- Contract: `CAJ3WOGLM6P3RKCP45E43Z4YMVCWU2M373HFMXSXHYBKX7PXK7EYQY5J`
- Token NCTEST SAC: `CAATKVNWVPQVBSZA5DGDSJSSABABWW2T7EKNHTTG6U534WXKPCF6NNG7`
- Happy path: A→B 100, B→C 80, C→A 60; invoice disputed 25 ter-exclude;
  semua consent; A deposit exact 40; B dan C terima 20 masing-masing.
  Settle tx: `f3cbb1c355ca20632605c18c9751eea3bd9a16b35200b5e10ba1d262dbd0b38c`
- Failure path: A→B 100, C→B 50, B→D 80, D→C 30 (A −100, B +70, C −20,
  D +50); A deposit 100, C menahan 20, deadline lewat, cancel + refund penuh
  ke A. Cancel tx: `d9dc818033e71f1c63b141e181075546aa4b63c286b15fd2ed1257c3fced412e`
- Saldo akhir semua peserta cocok persis dengan net position.

Tulis bukti ini apa adanya: instance utama USDC SAC, smoke penuh di instance
kedua WASM yang sama pakai token mintable. Jangan klaim smoke jalan di USDC.

### Dashboard

- Zero-dependency, `cd apps/web && npm start`, buka http://localhost:4173
- Menampilkan kedua fixture, approval/dispute, consent, net positions,
  escrow deposit/settle, debtor tidak deposit → cancel + refund, audit trail,
  panel status Fystack.
- Local state, belum terhubung wallet/kontrak live.

### Submission copy + video

- Copy paste-ready bersih (tanpa placeholder, tanpa section Fystack) ada di
  `docs/submission-copy-19dec.md` di repo ini dan isinya direproduksi di
  Lampiran A brief ini.
- Draft video demo 90 detik (slide + narasi AI, tanpa klaim Fystack):
  https://muse.ai/files/1497608170101403/1474336544864794/lp3va3b4l49yhoj8n65fo35d/netcircle-demo-19dec.mp4
  Link ini kedaluwarsa 21 Des 2026 21:53 WIB dan siapa pun yang punya link
  bisa membuka file-nya — unduh dan upload ulang ke tempat permanen untuk
  submission, jangan jadikan link ini link video final. Ini BUKAN screen
  recording dashboard.
  Maul belum memutuskan: pakai draft ini, revisi, atau rekam dashboard
  sendiri memakai draft sebagai guide timing/narasi.

### Fystack — status verifikasi

Sudah terverifikasi dari endpoint publik sandbox (17 Des, diulang 19 Des):

- Sandbox punya `STELLAR_TESTNET` aktif
  (network id `b2e6f9a1-3c7d-4e15-9a2b-8f4c1d6e0a55`).
- Aset USDC 7 desimal, whitelisted, asset id
  `e1f2a3b4-c5d6-4e7f-8a9b-0c1d2e3f4a5b`, issuer persis Circle testnet yang
  sama dengan USDC SAC kontrak. Jadi treasury Fystack dan kontrak memakai
  USDC testnet yang sama.
- Sandbox base URL: `https://api.enterprise-sandbox.fystack.io`
  Dashboard sandbox: https://enterprise-sandbox.fystack.io/
  (Production terpisah total: app.fystack.io — JANGAN pakai production.)
- Jebakan: docs dan `@fystack/sdk@0.2.0` `AddressType` hanya
  `evm|btc|sol|tron`, belum ada Stellar. **Jangan tulis
  `AddressType.Stellar`.** Pakai `asset_id` USDC di atas:
  - Tambah aset ke wallet: `PUT /api/v1/wallets/{wallet_id}/asset/{asset_id}`
  - Deposit address: `GET /api/v1/wallets/{wallet_id}/deposit-address?asset_id={asset_id}`
  - Withdrawal: `POST /api/v1/wallets/{wallet_id}/request-withdrawal`
    body `{asset_id, amount (string desimal), recipient_address}` + header
    `X-Idempotency-Key` (UUID, pakai ulang saat retry). Status:
    `PENDING_APPROVAL -> PROCESSING -> EXECUTED -> SUCCESS`; policy deny =
    HTTP 403 tanpa withdrawal tercipta.
  - List wallet: `GET /api/v1/workspaces/{workspace_id}/wallets`
  - Buat wallet: `POST /api/v1/wallets`
    `{name, wallet_type:"mpc", wallet_purpose:"payment"}`; pembuatan MPC
    async, poll `GET /api/v1/wallets/creation-status/{wallet_id}`.
- Auth: HMAC signed request. Canonical string:
  `method=<M>&path=/api/v1<path tanpa query>&timestamp=<unix detik>&body=<raw body>`
  Header: `ACCESS-API-KEY`, `ACCESS-TIMESTAMP`,
  `ACCESS-SIGN = base64(hex(HMAC_SHA256(api_secret, canonical)))`.
  Timestamp harus dalam 5 menit dari waktu server.
- `api_secret` hanya ditampilkan **sekali** saat API key dibuat.
- Adapter di repo (`apps/web/server/fystack-adapter.mjs`) fail-closed:
  status `not_configured` / `invalid_configuration` /
  `configured_unverified`, tidak mengarang endpoint, tidak membocorkan
  secret. Env wajib: `FYSTACK_API_KEY`, `FYSTACK_API_SECRET`,
  `FYSTACK_ENVIRONMENT=sandbox`, `FYSTACK_WORKSPACE_ID`.
- Smoke script siap pakai: `fystack-stellar-smoke.mjs` (mode `--public`
  tanpa kredensial sudah lulus; `--list-wallets`, `--deposit-address`,
  `--create-wallet` butuh env di atas).

**Belum ada:** akun/workspace/API key sandbox Maul yang terkonfirmasi, wallet
Fystack, deposit address, atau API call terautentikasi apa pun. Jangan klaim
"live Fystack integration" sebelum bukti terautentikasi ada.

Keamanan kredensial: `api_secret` Fystack menandatangani tiap request dan
tidak bisa disimpan lewat Secure Vault Muse. **Jangan minta Maul mengirim
api_key/api_secret lewat chat, jangan commit ke repo, jangan tulis ke file.**
Maul menjalankan smoke script lokal dengan env-nya sendiri, atau membuat
wallet dari dashboard sandbox; yang dibagikan ke agent hanya wallet ID dan
deposit address (bukan secret).

### Stellar Passport

Maul mengonfirmasi 19 Des malam: **Passport aman** (profil builder + GitHub
terhubung). Aturan hackathon: profil hilang = diskualifikasi otomatis, repo
harus publik dan terhubung di Passport. Solo/tim belum pernah terkonfirmasi
eksplisit — kalau ternyata tim, semua anggota wajib Passport + GitHub.

---

## 3. Yang harus dilakukan sebelum besok (20 Des)

Urutan prioritas. Jangan kerjakan hal di luar daftar ini.

### P0-1. Fystack sandbox (keputusan Maul: kejar malam ini)

1. Maul daftar/login https://enterprise-sandbox.fystack.io/ (sandbox, bukan
   production), buat workspace "NetCircle", buat API key sandbox, simpan
   `api_secret` di password manager, catat workspace ID.
2. Maul jalankan lokal:
   ```bash
   export FYSTACK_API_KEY=...
   export FYSTACK_API_SECRET=...
   export FYSTACK_WORKSPACE_ID=...
   node scripts/fystack-stellar-smoke.mjs --list-wallets
   node scripts/fystack-stellar-smoke.mjs --create-wallet
   ```
   `--create-wallet` membuat wallet treasury MPC, menambahkan aset USDC
   Stellar testnet, mencetak deposit address.
3. Maul kirim ke agent: wallet ID + deposit address saja.
4. Agent verifikasi deposit address adalah alamat Stellar valid (G...),
   lalu tambahkan section Fystack ke submission copy + README dengan bukti
   persis itu (wallet MPC sandbox, aset USDC Stellar testnet, deposit
   address). Commit + push, verifikasi head di GitHub.
5. Opsional kalau waktu cukup: satu withdrawal request kecil dari wallet
   sandbox untuk membuktikan jalur approval/payout, catat status/ID-nya.
   Jangan pakai dana asli; ini sandbox/testnet.
6. **Cut-off:** kalau Fystack mentok (signup gagal, key tidak keluar, wallet
   tidak jadi) dan waktu mepet, STOP mengejar sponsor track. Submit main
   track saja dengan copy bersih Lampiran A (tanpa section Fystack).
   Submission main track yang terkirim > sponsor track yang menggantung.

### P0-2. Video demo

1. Maul putuskan: pakai draft `netcircle-demo-19dec.mp4`, revisi, atau
   rekam screen recording dashboard sendiri (draft jadi guide).
2. Kalau revisi/rekam: jaga durasi ~90 detik, tampilkan kedua fixture,
   dispute exclusion, consent, settle, cancel/refund, contract/tx testnet,
   prior-art honesty. Jangan klaim Fystack di video kecuali bukti P0-1 ada.
3. Upload video ke tempat yang bisa dibuka judges (link publik), tes link
   dari mode incognito/logged-out.

### P0-3. Submit

1. Buka form submission Build Your Bridge dari akun Maul. Cek: track yang
   dipilih, apakah main + sponsor boleh bersamaan, field wajib, format link
   video/repo, jam deadline persis 20 Des.
2. Paste copy Lampiran A (+ section Fystack hanya jika P0-1 terbukti).
3. Isi repo link https://github.com/Fatihmaull/bridgehack dan link video.
4. Pastikan repo terhubung di Stellar Passport Maul.
5. Submit, lalu screenshot/simpan bukti submission (timestamp + project
   name) dan laporkan ke Maul.
6. Kalau form menolak sesuatu, perbaiki dari bukti yang ada — jangan
   mengarang contract ID, tx hash, wallet, atau klaim baru.

### P1. Hanya jika P0 beres dan waktu tersisa

- Wire dashboard ke kontrak live / wallet. (Bukan syarat submit; jangan
  korbankan P0 untuk ini.)
- Pisahkan role admin/operator/dispute resolver.
- Update `docs/project-status-and-handoff.md` dengan status final submission.

Di luar scope malam ini: Full Orbit (deadline 30 Des 03:00 WIB, ide berbeda,
diparkir), Evergreen, Gaian production, multi-currency, legal agreement.

---

## 4. Definition of Done (DoD)

Submission Build Your Bridge dianggap **selesai** hanya jika SEMUA ini benar:

- [ ] Form submission terkirim sebelum deadline 20 Des 2026, dan ada bukti
      terkirim (screenshot/konfirmasi/timestamp) yang dilaporkan ke Maul.
- [ ] Track yang dipilih sesuai bukti: sponsor Fystack hanya jika smoke
      terautentikasi benar-benar jalan; selain itu main track saja.
- [ ] Copy yang terkirim tanpa placeholder, tanpa klaim Fystack yang belum
      terbukti, klaim angka memakai wording "less gross payment flow",
      prior art Cycles/Paygrid diakui.
- [ ] Repo publik di head yang memuat bukti testnet (+ bukti Fystack jika
      diklaim), README judge-facing, link repo di submission membuka repo
      yang benar.
- [ ] Link video demo bisa dibuka tanpa login dan isinya sesuai klaim copy.
- [ ] Contract ID + tx hash di copy/README cocok dengan bukti di Section 2
      brief ini (tidak ada yang dikarang atau tertukar instance).
- [ ] Stellar Passport Maul terhubung GitHub dan repo terhubung di Passport
      (sudah dikonfirmasi aman oleh Maul 19 Des; verifikasi ulang sekilas
      saat submit).
- [ ] Tidak ada secret (api_key, api_secret, seed phrase, private key) di
      repo, copy submission, video, screenshot, atau chat.
- [ ] Maul menerima laporan akhir: track, waktu submit, link repo, link
      video, contract ID, dan apa yang masih belum terbukti (mis. Fystack
      kalau dilewati).

Bukan DoD: menang, Fystack production, dashboard live-wired, legal agreement,
atau Full Orbit. Jangan kejar itu sebelum DoD di atas beres.

---

## 5. Submission checklist (centang saat submit)

Produk & bukti:

- [ ] Dashboard jalan dari fresh clone (`cd apps/web && npm start`).
- [ ] Fixture circular $400k→$60k dan branching $460k→$110k tampil benar.
- [ ] Dispute exclusion, consent, settle, cancel/refund terlihat di demo.
- [ ] Engine test 11/11, web test 13/13, contract test 8/8 (sudah lulus;
      jalankan ulang hanya jika kode berubah).
- [ ] Contract utama + smoke instance + tx settle/cancel tercatat benar.
- [ ] Bukti Fystack tercatat, HANYA jika diklaim.

Repo:

- [ ] README judge-facing dan akurat, run instructions bekerja.
- [ ] Tidak ada secret ter-commit.
- [ ] Repo publik, head terverifikasi di GitHub setelah push terakhir.

Materi submit:

- [ ] One-liner, deskripsi, problem/target user, penggunaan Soroban.
- [ ] Limitations jujur (prior art, legal, dashboard local state, admin role).
- [ ] Link repo + link video publik.
- [ ] Info tim/eligibility sesuai form.
- [ ] Section Fystack hanya dengan bukti wallet/deposit address nyata.

Eligibility:

- [ ] Stellar Passport + GitHub terhubung (Maul: aman per 19 Des malam).
- [ ] Repo terhubung di Passport.
- [ ] Submit sebelum deadline; simpan bukti terkirim.

---

## 6. Aturan kerja untuk agent berikutnya

1. Baca `AGENTS.md` repo, lalu `docs/project-status-and-handoff.md`.
2. Fokus hanya Build Your Bridge sampai DoD beres. Jangan buka topik lain.
3. Jangan mengarang endpoint, contract ID, tx hash, wallet, atau eligibility.
   Bedakan klaim: compiled ≠ tested ≠ deployed ≠ smoke-tested ≠ sponsor
   connected. Tiap klaim butuh buktinya sendiri.
4. Minta izin Maul sebelum push ke repo atau deploy apa pun yang baru.
   Push yang sudah disetujui polanya: snapshot file yang berubah ke `main`,
   lalu verifikasi head di GitHub dan selaraskan worktree lokal.
5. Jangan force-push. Jangan ubah README jadi internal-facing.
6. Secret tidak lewat chat dan tidak masuk file/repo. Fystack secret hanya
   di env lokal Maul.
7. Bahasa default Maul: Indonesia, langsung ke inti. Copy submission dan
   video: Inggris casual-professional.
8. Kalau mentok di Fystack, pakai cut-off P0-1 langkah 6: submit main track.
9. Laporkan status dalam langkah terverifikasi terpisah, sebut yang belum
   terbukti apa adanya.

Semua file pendamping ada di repo ini: `docs/submission-copy-19dec.md`,
`scripts/fystack-stellar-smoke.mjs`, dan draft video di link Section 2.
Isi copy juga ada di Lampiran A di bawah, jadi brief ini berdiri sendiri.

---

## Lampiran A — Copy submission paste-ready (main track, tanpa Fystack)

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

### Section Fystack — tambahkan HANYA jika P0-1 terbukti, isi dari bukti nyata

**Fystack sandbox treasury**
Participant residual payouts are designed to run through a Fystack MPC
treasury wallet with policy-controlled approval. In the Fystack sandbox we
created wallet `<WALLET_ID>`, added the Stellar testnet USDC asset
(issuer `GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5`, the same
Circle testnet USDC our Soroban contract settles), and obtained deposit
address `<DEPOSIT_ADDRESS>`. Withdrawals use the asset-id route with
idempotency keys and flow through Fystack approval before execution.

Jangan kirim section ini dengan placeholder `<...>` masih terisi kurung.
Isi dari output nyata atau hapus seluruh section.
