# Kasirku: deteksi pembayaran QRIS otomatis (notifikasi HP merchant)

Alur:

```
Kasir buka dialog QRIS -> POST /api/qris/intents {total}
  <- server balas {id, amount}   (amount = total + offset, biasanya offset = 0)
QR dibuat dengan convertStaticQrisToDynamic(rawPayload, amount)   <- pakai amount DARI SERVER
Pelanggan bayar -> notifikasi di HP merchant -> app Android -> POST /api/webhooks/payment-notif (HMAC)
Server: UPDATE qris_intent SET status='PAID' WHERE status='PENDING' AND amount=? AND belum kedaluwarsa
Layar kasir polling GET /api/qris/intents/:id -> PAID -> selesaikan transaksi dengan qrisIntentId
```

Keputusan desain yang perlu kamu tahu:

- **Tidak mengubah enum `StatusTransaksi`.** Transaksi tetap dibuat saat kasir menyelesaikan penjualan; pelunasan QRIS dicatat di tabel baru `qris_intent`. Jalur manual (bukti transfer / quick-qris) tetap ada sebagai cadangan.
- **Nominal unik hanya jika perlu.** Offset 0 dipakai kalau nominal itu bebas. Offset (+Rp1, +Rp2, ...) hanya muncul jika ada intent lain dengan nominal sama. Offset dicatat ke `pembulatan` supaya struk tetap konsisten.
- **Keunikan dijamin database** (partial unique index), bukan pengecekan di kode, jadi aman dari race condition.
- **Nominal tidak langsung dipakai ulang** setelah intent kedaluwarsa/batal (30 mnt) atau lunas (5 mnt). Tanpa ini, pembayaran telat pelanggan A bisa melunasi order pelanggan B yang nominalnya sama.
- **Mode QRIS STATIS tidak bisa dideteksi otomatis** (tidak ada nominal). Fitur ini hanya untuk mode DINAMIS.

## Yang WAJIB kamu sesuaikan (saya belum melihat kodenya)

1. `@/lib/prisma` (export `prisma`): ada di `intents.ts`, `device-auth.ts`, dan semua route. Ganti jika client Prisma-mu di path lain.
2. `@/lib/auth` -> `getCurrentUser()` yang mengembalikan `{ id }` atau `null`: ada di 3 route `api/qris/*`. Ganti dengan cara kamu membaca sesi (JWT `jose`).
3. Penyelesaian transaksi di `transaction.service.ts`: lihat bagian 5. **Kirim file itu ke saya** kalau mau saya tulis patch persisnya.

## Langkah pasang

1. Salin folder `src/`, `scripts/`, `tests/` ke proyek (strukturnya sama dengan repo-mu).
2. Tempel `prisma/schema-additions.prisma` ke `prisma/schema.prisma` (ikuti komentar di atasnya, termasuk 1 baris di model `Transaksi`).
3. `npx prisma migrate dev --create-only --name qris_auto`, lalu **tempel isi `prisma/partial-unique-index.sql` di akhir `migration.sql`**, lalu `npx prisma migrate dev`. Di Neon/produksi: `npx prisma migrate deploy`. Tanpa index ini keamanan pencocokan tidak terjamin.
4. Isi env (tabel di bawah).
5. Whitelist route webhook di `src/middleware.ts` (bagian 3).
6. Daftarkan HP: `npx tsx --env-file=.env scripts/qris-device.ts create "HP Kasir 1" "<package aplikasi merchant>"`. Secret hanya tampil sekali.
7. Integrasi UI kasir dan service (bagian 4 dan 5).
8. Bangun app Android (bagian 6), isi URL / Device ID / Secret.

### Environment variable

| Nama | Isi |
|---|---|
| `DEVICE_SECRET_KEK` | **wajib**, 64 hex. `openssl rand -hex 32`. Menyandi secret perangkat di DB. Jangan hilang: kalau hilang semua perangkat harus didaftarkan ulang. |
| `QRIS_INTENT_TTL_MIN` | masa berlaku QR, default `15` |
| `QRIS_MAX_OFFSET` | offset maksimum nominal unik (Rp), default `50` |
| `QRIS_REUSE_COOLDOWN_MIN` | jeda pemakaian ulang nominal intent kedaluwarsa, default `30` |
| `QRIS_PAID_COOLDOWN_MIN` | jeda pemakaian ulang nominal intent lunas, default `5` |
| `QRIS_HEARTBEAT_STALE_SEC` | HP dianggap offline jika tak ada heartbeat, default `300` |

## 3. Middleware

Route webhook memakai HMAC, bukan sesi login. Kecualikan **persis dua path ini** dari pengecekan sesi di `src/middleware.ts` (jangan dengan wildcard `/api/*`):

```ts
const PUBLIC_HMAC_PATHS = ["/api/webhooks/payment-notif", "/api/webhooks/heartbeat"];
if (PUBLIC_HMAC_PATHS.includes(request.nextUrl.pathname)) return NextResponse.next();
```

Jangan tambahkan header CORS pada path ini (HP bukan browser).

## 4. UI kasir (`src/app/(dashboard)/kasir/page.tsx`)

Saat dialog QRIS dibuka, minta intent dulu, lalu buat QR dari `amount` milik server:

```tsx
const res = await fetch("/api/qris/intents", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ total: grandTotal }),
});
if (!res.ok) { /* tampilkan pesan; tawarkan konfirmasi manual */ return; }
const intent = await res.json(); // { id, amount, offset, expiresAt }
setQrisIntent(intent);
const dynamicPayload = convertStaticQrisToDynamic(rawPayload, intent.amount); // BUKAN grandTotal
// jika intent.offset > 0, tampilkan: "Nominal QR Rp{amount} (termasuk +Rp{offset})"
```

Polling status + pembatalan saat dialog ditutup:

```tsx
useEffect(() => {
  if (!qrisIntent) return;
  const t = setInterval(async () => {
    const r = await fetch(`/api/qris/intents/${qrisIntent.id}`, { cache: "no-store" });
    if (!r.ok) return;
    const { status } = await r.json();
    if (status === "PAID") { clearInterval(t); await selesaikanTransaksi({ qrisIntentId: qrisIntent.id }); }
    else if (status === "EXPIRED" || status === "CANCELLED") { clearInterval(t); /* tampilkan "QR kedaluwarsa" */ }
  }, 2500);
  return () => clearInterval(t);
}, [qrisIntent]);

// saat dialog ditutup / dibatalkan:
fetch(`/api/qris/intents/${qrisIntent.id}`, { method: "DELETE", keepalive: true });
```

Opsional: panggil `GET /api/qris/device-status` saat dialog dibuka; jika `online:false`, tampilkan peringatan "Deteksi otomatis offline, konfirmasi manual dengan bukti".

## 5. Penyelesaian transaksi (`transaction.service.ts`)

Intinya: server **tidak percaya klien**. Intent harus LUNAS menurut database dan `baseTotal`-nya harus sama dengan total yang dihitung server. Di dalam `prisma.$transaction`:

```ts
import { assertPaidIntent, linkIntentToTransaksi, IntentError } from "@/lib/qris-auto/intents";

// input.qrisIntentId?: string  (tambahkan ke skema Zod: z.string().uuid().optional())
let qrisOffset = 0;
if (input.qrisIntentId) {
  qrisOffset = await assertPaidIntent(tx, input.qrisIntentId, totalDariServer); // sebelum total akhir dihitung
}
const total = totalDariServer + qrisOffset;
const pembulatan = pembulatanDariServer + qrisOffset;

const trx = await tx.transaksi.create({ data: { /* ...yang sudah ada... */ total, pembulatan,
  /* buktiKey tidak wajib jika qrisIntentId ada */
  pembayaran: { create: { metode: "TRANSFER", jumlah: total, uangDiterima: total, kembalian: 0 } } } });

if (input.qrisIntentId) await linkIntentToTransaksi(tx, input.qrisIntentId, trx.id); // atomik, cegah dipakai 2x
```

`IntentError("INTENT_INVALID")` = intent belum lunas / sudah dipakai / total berbeda -> tolak dengan 409. Quick QRIS sama saja: buat intent dengan `total = amount`, lalu kirim `qrisIntentId` sebagai ganti `buktiKey`.

## 6. Android

1. Android Studio -> New Project -> "Empty Views Activity", package `id.kasirku.notifbridge`, minSdk 26, Kotlin.
2. Salin file di `android/app/src/main/java/...` dan `AndroidManifest.xml`; tambahkan dependency dari `build.gradle.kts.dependencies.txt`.
3. Install di HP merchant. Buka app: isi URL (https), Device ID, Secret, dan **package aplikasi merchant**. Cari package-nya: `adb shell pm list packages | grep -i -E "gopay|dana|merchant|bank"` atau lihat di halaman Play Store aplikasinya (`...?id=<package>`). Samakan persis dengan daftar `paketDiizinkan` di server.
4. Tekan "1) Beri akses notifikasi" dan aktifkan; "2) Matikan optimasi baterai"; lalu "Tes koneksi" (harus HTTP 200).
5. Di HP: kunci app di recent apps / izinkan autostart sesuai merek (Xiaomi, Oppo, Vivo, Samsung membunuh app latar belakang secara agresif).
6. Pakai HP khusus yang selalu online dan dicolok charger, dengan kunci layar aktif.

## Uji tanpa Android (curl)

```bash
SECRET='<secret dari create>'; DEVICE_ID='<device id>'; URL='https://domainmu'
TS=$(date +%s); NONCE=$(openssl rand -hex 16)
BODY='{"package":"<package merchant>","title":"Pembayaran","text":"Pembayaran QRIS Rp50.000 berhasil diterima","postTime":'"$((TS*1000))"'}'
SIG=$(printf '%s' "$TS.$NONCE.$BODY" | openssl dgst -sha256 -hmac "$SECRET" -hex | sed 's/^.* //')
curl -i -X POST "$URL/api/webhooks/payment-notif" -H "Content-Type: application/json" \
  -H "X-Device-Id: $DEVICE_ID" -H "X-Timestamp: $TS" -H "X-Nonce: $NONCE" -H "X-Signature: $SIG" --data "$BODY"
```

Buat intent Rp50.000 di kasir dulu, lalu jalankan perintah di atas; statusnya harus jadi `PAID`. Jalankan **perintah yang sama persis lagi**: harus ditolak 401 (nonce dipakai ulang).

## Tes

- `npx vitest run tests/qris-auto/logic.test.ts` : parser, HMAC (cocok dengan `openssl`), timestamp, enkripsi secret.
- `TEST_DATABASE_URL=<Postgres uji> npx vitest run tests/qris-auto/webhook-core.integration.test.ts` : cocok, duplikat, nominal tak cocok, telat, notifikasi basi, race condition, partial index, tak terbaca. **Menghapus data tabel QRIS**; wajib DB uji (URL harus mengandung kata `test`).

## Tuning parser (penting)

`parser.ts` memakai kata kunci umum ("diterima", "berhasil", dst.) dan menolak teks dengan dua nominal berbeda. Aplikasi merchant berbeda-beda. Kirim 3-5 contoh teks notifikasi asli (tanpa nama pelanggan) dan saya sesuaikan polanya. Sampai itu, notifikasi yang tidak terbaca masuk status `UNPARSED` (aman, hanya perlu review manual).

## Checklist keamanan sebelum deploy

- [ ] Migration + partial unique index sudah jalan (`\d qris_intent` menampilkan `qris_intent_amount_pending_uniq`)
- [ ] `DEVICE_SECRET_KEK` diisi di hosting, dan dicadangkan di tempat aman terpisah
- [ ] Domain HTTPS; HSTS aktif (mis. lewat header di `next.config.mjs`)
- [ ] Middleware hanya mengecualikan 2 path webhook
- [ ] `.env`, secret, dan signature tidak pernah masuk log / Git
- [ ] `paketDiizinkan` berisi package merchant yang benar saja
- [ ] Uji curl: replay ditolak, timestamp lama ditolak, signature salah ditolak, paket lain ditolak
- [ ] Alur manual (bukti transfer) tetap berfungsi sebagai cadangan
- [ ] Ada yang rutin memeriksa notif berstatus `UNMATCHED` / `LATE` / `UNPARSED` dan intent `PAID` tanpa `transaksiId`
- [ ] Jadwalkan penghapusan `notif_pembayaran.teks` & `webhook_audit` > 30 hari (teks notifikasi bisa memuat nama pembayar)
- [ ] HP merchant: kunci layar aktif, akun merchant tidak dipakai di perangkat lain, jaringan bukan Wi-Fi umum

## Risiko yang masih tersisa

- **Notifikasi bukan bukti pembayaran resmi.** Pemalsuan notifikasi lewat aplikasi lain di HP itu tidak bisa dicegah penuh (itu sebabnya paket di-whitelist dan HP harus dikunci). Untuk transaksi bernilai besar, cek mutasi/riwayat di aplikasi merchant sebelum menyerahkan barang.
- **HP mati / offline / app dimatikan sistem:** pembayaran tidak terdeteksi sampai HP hidup lagi (notifikasi yang tertahan akan terkirim, tapi bisa sudah lewat masa berlaku -> `LATE`). Layar kasir menampilkan status perangkat lewat `device-status`.
- **Format notifikasi berubah** setelah update aplikasi merchant: parser bisa gagal (hasilnya `UNPARSED`, bukan salah lunas).
- **Offset pada nominal:** pelanggan sesekali membayar beberapa rupiah lebih; ini wajar, tapi kasir perlu tahu.
- **Kebijakan penyedia:** sebagian penyedia/bank tidak menyetujui QRIS statis yang diubah jadi dinamis atau pembacaan notifikasi untuk verifikasi pembayaran. Periksa ketentuan penyedia QRIS-mu. Payment gateway resmi tetap pilihan paling aman.
- **Rate limit** kegagalan berbasis tabel audit per IP. Cukup untuk toko kecil; untuk lebih ketat pakai firewall hosting atau Upstash Ratelimit.
- **Polling 2,5 dtk** ke Neon cukup untuk satu-dua kasir; jika ramai, ganti ke SSE.

## Status pengujian

- Teruji: logika parser, HMAC (identik dengan hasil `openssl`), jendela timestamp, enkripsi/dekripsi secret.
- Belum dijalankan: tes integrasi database (butuh Postgres uji), route Next.js, dan seluruh kode Kotlin. Semuanya perlu dicoba di lingkunganmu; jalankan checklist di atas.
