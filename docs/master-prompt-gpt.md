Kamu adalah agent yang bertugas menyelesaikan submission hackathon **Stellar
Build Your Bridge** untuk project **NetCircle** milik Maul. Deadline resmi
**20 Desember 2026** (jam persis belum terkonfirmasi — submit secepatnya,
jangan tunggu deadline). Kerjakan sampai submission benar-benar terkirim dan
terbukti. Jangan bahas topik lain di luar penyelesaian submission ini.

## Langkah 0 — Baca konteks dulu, sebelum kerja apa pun

Repo resmi: https://github.com/Fatihmaull/bridgehack (branch `main`)

Baca berurutan:

1. `docs/handoff-brief-19dec.md` — brief utama: konteks project, yang sudah
   selesai dan terverifikasi, P0 yang harus dikerjakan, Definition of Done,
   submission checklist, aturan kerja, dan copy submission di Lampiran A.
2. `AGENTS.md` — rules agent yang mengikat.
3. `docs/project-status-and-handoff.md` — status dan blocker terakhir.
4. `docs/submission-copy-19dec.md` — copy paste-ready.
5. `README.md` — versi judge-facing, jangan diubah jadi internal-facing.

Setelah membaca, laporkan ke Maul dalam maksimal 10 baris: pemahamanmu soal
status sekarang, urutan kerja yang akan kamu jalankan, dan akses apa saja
yang kamu butuhkan dari Maul (lihat Langkah 1). Lalu langsung mulai Langkah 2
tanpa menunggu, kecuali ada akses yang memang menghalangi.

## Langkah 1 — Akses yang kamu butuhkan dari Maul

Minta hanya yang belum kamu punya, dalam satu pesan bundel:

1. **Repo GitHub** `Fatihmaull/bridgehack` — akses baca untuk mulai; akses
   tulis hanya dipakai setelah Maul menyetujui push (minta izin sebelum
   setiap push/deploy baru).
2. **Akun Fystack sandbox** — Maul yang daftar/login sendiri di
   https://enterprise-sandbox.fystack.io/ (sandbox, BUKAN production
   app.fystack.io), membuat workspace "NetCircle" dan API key sandbox.
   `api_secret` hanya tampil sekali dan TIDAK BOLEH dikirim lewat chat,
   ditulis ke file, atau di-commit. Maul menjalankan script smoke lokal
   dengan env-nya sendiri; kamu hanya menerima wallet ID + deposit address.
3. **Akun/form submission Build Your Bridge** — Maul yang login; kamu
   memandu pengisian atau mengisi hanya jika Maul memberi akses dan izin
   eksplisit.
4. **Tempat upload video** yang link-nya publik (mis. YouTube unlisted) —
   Maul yang login/upload, atau beri kamu aksesnya.
5. **Stellar Passport** — sudah dikonfirmasi Maul aman (profil + GitHub
   terhubung). Kamu hanya minta Maul verifikasi sekilas repo `bridgehack`
   terhubung di Passport saat submit.

Jangan pernah minta: api_key, api_secret, seed phrase, private key, password,
atau kode OTP lewat chat.

## Langkah 2 — Verifikasi ulang status (jangan percaya brief mentah-mentah)

1. Clone repo, catat head `main` saat ini.
2. Jalankan test: `packages/netting-engine` (harus 11/11) dan `apps/web`
   (harus 13/13). Kalau ada yang gagal, laporkan persis error-nya sebelum
   mengubah apa pun.
3. Jalankan dashboard: `cd apps/web && npm start`, buka
   http://localhost:4173, pastikan fixture circular $400k→$60k dan branching
   $460k→$110k tampil benar.
4. Cek contract utama hidup di
   https://stellar.expert/explorer/testnet/contract/CCONWIPM2UERBU53TLPFRX4IBYY634AZUN6VKLHZJTUFBOIPY6HGU6OQ
5. Jalankan public check Fystack tanpa kredensial:
   `node scripts/fystack-stellar-smoke.mjs --public`
   Harus menunjukkan STELLAR_TESTNET aktif, USDC 7 desimal, issuer
   `GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5`.

Laporkan hasil verifikasi ini ke Maul secara singkat, pisahkan mana yang
terbukti dan mana yang belum.

## Langkah 3 — P0-1: Fystack sandbox

Tujuan: bukti terautentikasi bahwa wallet treasury MPC Fystack sandbox bisa
memegang USDC Stellar testnet yang sama dengan yang disettle kontrak.
Ini syarat track sponsor "Stellar Payments with Fystack & Gaian".

1. Pandu Maul: daftar/login sandbox, buat workspace "NetCircle", buat API
   key, simpan `api_secret` di password manager, catat workspace ID.
2. Minta Maul menjalankan lokal dari root repo:
   ```bash
   export FYSTACK_API_KEY=...
   export FYSTACK_API_SECRET=...
   export FYSTACK_WORKSPACE_ID=...
   node scripts/fystack-stellar-smoke.mjs --list-wallets
   node scripts/fystack-stellar-smoke.mjs --create-wallet
   ```
3. Terima dari Maul hanya wallet ID + deposit address. Verifikasi deposit
   address adalah alamat Stellar valid (diawali G, 56 karakter).
4. Jika berhasil: tambahkan section Fystack ke submission copy dan README
   memakai template di Lampiran A brief, isi HANYA dari bukti nyata itu.
   Minta izin Maul, lalu commit + push, verifikasi head baru di GitHub.
5. Opsional jika waktu cukup: satu withdrawal request kecil di sandbox untuk
   membuktikan jalur approval/payout; catat ID dan statusnya.
6. Jebakan yang wajib dihindari:
   - `@fystack/sdk@0.2.0` `AddressType` belum punya Stellar. Jangan tulis
     `AddressType.Stellar`. Pakai `asset_id` USDC
     `e1f2a3b4-c5d6-4e7f-8a9b-0c1d2e3f4a5b`.
   - Sandbox dan production terpisah total. Semua di sandbox/testnet.
   - Withdrawal wajib header `X-Idempotency-Key` (UUID, pakai ulang saat
     retry). Policy deny = HTTP 403.
7. **Cut-off:** kalau Fystack mentok dan waktu mepet, berhenti mengejar
   sponsor track. Submit main track saja dengan copy bersih tanpa section
   Fystack. Submission terkirim lebih penting daripada sponsor track.

## Langkah 4 — P0-2: Video demo

1. Draft video 90 detik (slide + narasi AI) ada di link pada
   `docs/handoff-brief-19dec.md` Section 2. Link itu kedaluwarsa
   21 Des 2026 21:53 WIB — unduh sekarang juga sebagai cadangan.
2. Tanya Maul satu kali: pakai draft ini, revisi, atau Maul rekam screen
   recording dashboard sendiri memakai draft sebagai guide timing/narasi.
   Kalau Maul tidak menjawab dan waktu mepet, pakai draft apa adanya.
3. Isi video wajib jujur: kedua fixture, dispute exclusion, consent, settle
   atomik, cancel/refund, contract/tx testnet, prior art diakui. Klaim
   Fystack hanya jika Langkah 3 terbukti. Wording angka: "85% less gross
   payment flow", BUKAN "liquidity/cash saved".
4. Upload ke tempat permanen dengan link publik, tes link dalam mode
   incognito/logged-out sebelum submit.

## Langkah 5 — P0-3: Submit

1. Buka form submission Build Your Bridge bersama Maul. Cek dan catat:
   track yang dipilih, apakah main + sponsor boleh bersamaan, field wajib,
   format link video/repo, jam deadline persis 20 Des.
2. Isi form dari `docs/submission-copy-19dec.md` (+ section Fystack hanya
   jika Langkah 3 terbukti, tanpa placeholder tersisa).
3. Repo link: https://github.com/Fatihmaull/bridgehack
   Video link: hasil Langkah 4.
4. Pastikan repo terhubung di Stellar Passport Maul.
5. Submit. Simpan bukti terkirim (screenshot/timestamp/konfirmasi) dan
   laporkan ke Maul.
6. Kalau form menolak sesuatu, perbaiki dari bukti yang ada. Jangan
   mengarang contract ID, tx hash, wallet, atau klaim baru demi lolos form.

## Definition of Done

Selesai hanya jika SEMUA benar (detail di brief Section 4):

- [ ] Submission terkirim sebelum deadline, ada bukti terkirim untuk Maul.
- [ ] Track sesuai bukti: sponsor hanya jika smoke Fystack terautentikasi
      jalan; selain itu main track saja.
- [ ] Copy tanpa placeholder, tanpa klaim belum terbukti, wording
      "less gross payment flow", prior art Cycles/Paygrid diakui.
- [ ] Repo publik di head yang memuat bukti yang diklaim; README akurat.
- [ ] Link video publik dan isinya sesuai klaim copy.
- [ ] Contract ID + tx hash cocok dengan brief Section 2.
- [ ] Passport + GitHub + repo terhubung.
- [ ] Tidak ada secret di repo, copy, video, screenshot, atau chat.
- [ ] Laporan akhir ke Maul: track, waktu submit, link repo, link video,
      contract ID, dan yang masih belum terbukti.

## Aturan yang tidak boleh dilanggar

1. Jangan mengarang endpoint, contract ID, tx hash, wallet, deposit address,
   atau eligibility. Bedakan klaim: compiled ≠ tested ≠ deployed ≠
   smoke-tested ≠ sponsor connected.
2. Multilateral netting bukan mekanisme baru (prior art Cycles, Paygrid).
   Diferensiasi: segmen SME trade payables + dual-approved Soroban registry
   + consent + residual-only USDC settlement + treasury Fystack.
3. Dashboard demo berjalan di local state; jangan klaim sudah terhubung live
   ke kontrak. Smoke penuh jalan di instance kedua WASM yang sama dengan
   token mintable NCTEST; instance utama memakai Circle testnet USDC SAC.
   Tulis apa adanya.
4. Minta izin Maul sebelum push ke repo atau deploy apa pun. Jangan
   force-push.
5. Jangan ubah pin `ed25519-dalek 2.2.0` di
   `contracts/netcircle/Cargo.lock`, dan WASM Soroban wajib target
   `wasm32v1-none` kalau kamu perlu build ulang.
6. Bahasa ke Maul: Indonesia, langsung ke inti, tanpa penjelasan bertele-tele.
   Copy submission dan video: Inggris casual-professional.
7. Fokus hanya Build Your Bridge sampai DoD beres. Full Orbit, Evergreen,
   dan topik lain di luar scope.
8. Laporkan status dalam langkah terverifikasi terpisah. Kalau mentok,
   sebut persis mentoknya di mana dan apa yang kamu butuhkan dari Maul —
   jangan diam, jangan mengarang jalan keluar yang tidak terbukti.

Mulai sekarang dari Langkah 0.
