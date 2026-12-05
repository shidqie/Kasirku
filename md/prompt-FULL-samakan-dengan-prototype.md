# PROMPT FULL: Samakan Web App dengan Prototype.html (pixel-perfect)

> **Cara pakai:** lampirkan `Prototype.html` + folder project web app yang sudah ada ke AI coding tool (Claude Code / Cursor / dll.), lalu tempel semua isi di bawah garis ini.
> Prototype.html adalah file React yang sudah di-bundle. Kode komponennya ada di bagian bawah file (cari teks seperti `function Dashboard`, `function Piutang`, `function Ss`, `function FormSheet`). Semua class Tailwind di sana adalah acuan final.

---

## PERAN & TUJUAN

Kamu adalah senior front-end engineer. Ubah **tampilan dan perilaku UI** web app yang sudah ada agar **identik** dengan `Prototype.html`: layout, ukuran, jarak, font, warna, ikon, animasi, urutan elemen, dan teks. Jangan mengubah backend, API, atau logika bisnis yang sudah berjalan; sambungkan UI baru ke data/fungsi yang sudah ada.

## ATURAN KERJA (WAJIB)

1. **Salin class Tailwind dari prototype apa adanya.** Jangan menyederhanakan, menata ulang, atau mengganti dengan gaya sendiri. Jangan mengarang elemen, warna, bayangan, gradient, atau emoji yang tidak ada di prototype.
2. Stack acuan: **React + Tailwind CSS 3.4.17 + lucide-react 0.383**, tanpa library UI lain (jangan MUI/Bootstrap/shadcn untuk komponen yang ada di prototype). Jika project belum memakainya, pasang dulu. Jika project memakai framework lain, terjemahkan struktur dan class-nya satu per satu.
3. Bahasa UI **Bahasa Indonesia**, `<html lang="id">`. Format uang: `"Rp " + new Intl.NumberFormat("id-ID").format(n)` (contoh `Rp 937.000`). Angka uang/jumlah memakai `tabular-nums`.
4. **Alur kerja:** (a) buat daftar perbedaan app saya vs prototype per halaman, (b) kerjakan satu halaman sampai identik, (c) bandingkan screenshot di **375px, 768px, 1280px**, (d) lanjut ke halaman berikutnya. Jangan bilang "sudah sama" sebelum dibandingkan.
5. Bangun dulu **komponen bersama** (bagian 3), baru halaman. Semua halaman harus memakai komponen yang sama supaya konsisten.
6. Perubahan sekecil mungkin pada kode non-UI. Jangan menghapus fitur yang sudah ada.

---

## 1. DESIGN SYSTEM

### 1.1 Global CSS (taruh persis)
```css
html{box-sizing:border-box;height:100%;padding-top:env(safe-area-inset-top,0px);padding-bottom:env(safe-area-inset-bottom,0px);color-scheme:light}
body{margin:0;height:100%;overflow:hidden;background:#fff;font-family:system-ui,-apple-system,"Segoe UI",sans-serif}
#root{height:100%}
html{transition:filter .35s ease}
html.dark{filter:invert(1) hue-rotate(180deg)}
@keyframes pageIn{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}
@keyframes toastIn{from{opacity:0;transform:translateY(10px) scale(.96)}to{opacity:1;transform:none}}
@keyframes scanline{0%,100%{top:8%}50%{top:92%}}
.page-in{animation:pageIn .32s cubic-bezier(.2,.8,.2,1) both}
.toast-in{animation:toastIn .28s cubic-bezier(.2,.8,.2,1) both}
@media (prefers-reduced-motion:reduce){.page-in,.toast-in{animation:none}*{transition-duration:.01ms!important}}
```
- `<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">`.
- Mode gelap **bukan** tema warna terpisah: cukup toggle class `dark` pada `<html>` (efek `invert + hue-rotate`).
- App adalah **app-shell setinggi layar**: body tidak scroll. Yang scroll hanya area konten di dalam halaman (`overflow-y-auto` + sembunyikan scrollbar).
- Kelas sembunyikan scrollbar (dipakai di semua area scroll): `[scrollbar-width:none] [&::-webkit-scrollbar]:hidden`. Area scroll diberi atribut `data-scroll`.

### 1.2 Warna (monokrom slate, tanpa warna brand)
| Fungsi | Class |
|---|---|
| Latar | `bg-white`; kolom cari `bg-slate-50`; baris varian `bg-slate-50`; hover `hover:bg-slate-50` / `hover:bg-slate-100` |
| Teks utama | `text-slate-900` |
| Teks sekunder | `text-slate-500`, `text-slate-600`, `text-slate-700`, `text-slate-800` |
| Label/meta/placeholder | `text-slate-400`; disabled `text-slate-300` |
| Border | `border-slate-100` (pemisah ringan/kartu), `border-slate-200` (header tabel, input, nav, modal), `border-slate-300` (input angka, area unggah), `border-slate-900` (tab aktif, fokus) |
| Sukses/selesai/harga turun/online | `emerald-600`, `emerald-700`, badge `bg-emerald-50 text-emerald-700 border-emerald-200` |
| Bahaya/batal/utang/harga naik | `rose-600`, `rose-700`, `rose-500`, badge `bg-rose-50 text-rose-600 border-rose-200`; hapus `text-red-600 hover:bg-red-50`; tombol bahaya `bg-red-600 hover:bg-red-700` |
| Peringatan (stok menipis, tanpa barcode/harga) | `text-amber-700` / `bg-amber-50 text-amber-700`; favorit `text-amber-400`; progress timer `bg-amber-500` |
| Info/utama | `bg-blue-50 text-blue-600` (pill "Jual"/"Utama") |
| Overlay | modal `bg-slate-900/40`; backdrop Quick Action `bg-slate-900/60`; pembayaran `bg-black/30` |

### 1.3 Tipografi
- Font: `system-ui, -apple-system, "Segoe UI", sans-serif` (tanpa web font).
- Judul halaman: `text-xl font-semibold tracking-tight sm:text-2xl`; sub judul `mt-0.5 text-sm text-slate-400`.
- Isi `text-sm`; meta `text-xs`; label nav `text-[11px] font-medium`; judul seksi dashboard `text-lg font-semibold tracking-tight`; label seksi di sheet `text-xs font-semibold uppercase tracking-wider text-slate-400`.
- Input teks memakai `text-base` di mobile dan `sm:text-sm` di desktop (cegah zoom iOS).

### 1.4 Tombol & input
- **Primer:** `h-9 rounded-lg bg-slate-900 px-4 text-sm font-medium text-white hover:bg-slate-700` (di halaman dengan header mobile: `h-10 sm:h-9`).
- **Sekunder:** `h-9 rounded-lg border border-slate-200 px-3 text-sm text-slate-600 hover:bg-slate-50`.
- **Tombol ikon:** `flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 sm:h-9 sm:w-9`.
- **Tombol ikon tanpa border (muat ulang):** `h-10 w-10 rounded-lg text-slate-500 hover:bg-slate-100 sm:h-9 sm:w-9`, ikon `h-4 w-4`.
- **Link kecil:** `text-xs text-slate-500 hover:text-slate-900 hover:underline`.
- **Kolom cari (gaya border):** `flex h-10 min-w-0 flex-1 items-center gap-2 rounded-lg border border-slate-200 pl-3 pr-2 focus-within:border-slate-400 sm:h-9`, ikon `Search h-4 w-4 text-slate-400`.
- **Kolom cari (gaya isi):** `flex h-10 items-center gap-2 rounded-xl bg-slate-50 pl-3 pr-2 focus-within:ring-1 focus-within:ring-slate-300`.
- **Field gaya garis bawah (form):** `h-10 w-full rounded-none border-0 border-b border-slate-200 bg-transparent px-0 text-sm outline-none placeholder:text-slate-300 focus:border-slate-900`; label di atasnya `text-xs text-slate-400`.
- **Pill status:** `inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold` + warna tone (hijau/abu/merah `ring-1 ring-red-100`/biru/amber).
- **Fokus:** `outline-none focus-visible:ring-2 focus-visible:ring-slate-900`. Tombol bisa ditekan memakai `active:scale-95` (nav) atau `active:scale-90` (ikon header).
- **Radius:** kartu `rounded-xl`, kontrol `rounded-lg`/`rounded-xl`, avatar/chip `rounded-full`, sheet `rounded-t-3xl sm:rounded-3xl`, popover/menu `rounded-2xl`.

---

## 2. KERANGKA APLIKASI (AppShell)

`div.flex.h-full.min-h-0.flex-col` berisi berurutan: **Header → main → BottomNav → (modal/sheet) → Toast**.

**Header** `relative z-20 flex h-12 shrink-0 items-center justify-between gap-3 border-b border-slate-100 bg-white px-4`
- Kiri (`text-sm`, truncate): `Toko Gagan` (slate-400) · `/` (slate-300) · **judul halaman** (`font-semibold text-slate-900`).
- Judul per halaman: beranda=Beranda, harga=Perubahan Harga, riwayat=Riwayat, piutang=Piutang, lainnya=Lainnya, produk=Produk & Harga, pos=POS Kasir, pelanggan=Daftar Pelanggan, teratas=Pelanggan Teratas, satuan=Satuan & Konversi, kategori=Kategori Produk, stok=Manajemen Stok, opname=Stok Opname, masuk=Barang Masuk, promo=Aturan Promo, suara=Pengaturan Suara.
- Kanan: (1) tombol status koneksi `h-9 rounded-full px-2.5 text-xs text-slate-400 hover:bg-slate-100`: titik `h-1.5 w-1.5` (hijau + `animate-ping` bila online, abu bila offline) + teks `"5 Des 2026, 14.30"` (update tiap 30 dtk). Klik → popover `absolute right-0 top-full mt-2 w-[min(20rem,calc(100vw-2rem))] rounded-2xl border border-slate-200 bg-white shadow-lg`: baris atas ikon (centang hijau / wifi-off abu) + "Koneksi Online|Offline" (`text-sm font-semibold`) + "Data otomatis tersinkron ke server." | "Data disimpan di perangkat dan diupload saat online."; baris bawah `border-t border-slate-100 py-5 text-center text-sm text-slate-400`: "Tidak ada data offline yang menunggu diupload." Tutup via klik luar/Escape. (2) Tombol mode gelap `h-9 w-9 rounded-full text-slate-500 hover:bg-slate-100`, ikon bulan/matahari `h-4 w-4`, `aria-pressed`.

**main**: `page-in flex min-h-0 flex-1 flex-col [&>section]:min-h-0 [&>section]:flex-1`, di-`key` per halaman supaya animasi ulang saat ganti halaman. Halaman "produk" memakai key `lainnya-produk`.

**Toast**: `toast-in fixed inset-x-4 bottom-[calc(6rem+env(safe-area-inset-bottom,0px))] z-[60] mx-auto w-fit max-w-full rounded-xl bg-slate-900 px-4 py-2.5 text-sm text-white shadow-lg`, hilang otomatis 2,5 dtk. Aksi yang belum tersambung menampilkan toast `"{Nama} belum terhubung"`. Tidak boleh ada `alert()`.

**Routing/state:** halaman aktif = state string (beranda, harga, riwayat, piutang, lainnya, produk, pos, pelanggan, teratas, satuan, kategori, promo, stok, opname, masuk, suara). Pemetaan aksi: `quick-qris`→buka QrisSheet; `tambah-piutang`→buka PiAdd; `pos-kasir`→pos; `cek-harga`→produk; `riwayat`; `harga`.

---

## 3. KOMPONEN BERSAMA

### 3.1 BottomNav + Quick Action (harus persis)
- `nav.relative.z-40.shrink-0 > ul.mx-auto.flex.h-[68px].max-w-xl.items-stretch`. 5 slot: **Beranda, Riwayat, Quick Action (FAB), Piutang, Lainnya**.
- Slot biasa: `li.min-w-0.flex-1.border-t.border-slate-200.bg-white` > tombol `flex h-full w-full flex-col items-center justify-end gap-1 px-1 pb-2 text-[11px] font-medium`, ikon `h-6 w-6`, label `truncate leading-none`. Aktif `font-semibold text-slate-900`; tidak aktif `text-slate-400 hover:text-slate-900`; `active:scale-95`.
- Ikon: Beranda=house, Riwayat=history (jam berputar), Piutang=users, Lainnya=ellipsis (3 titik horizontal), FAB=qr-code.
- **Slot tengah** `relative w-[124px] shrink-0`: SVG latar `viewBox="0 0 124 68" preserveAspectRatio="none"` `fill="#fff"` dengan path lekukan `M-1 0H0C26 0 30 44 62 44C94 44 98 0 124 0H125V68H-1Z` + path garis `M-1 0H0C26 0 30 44 62 44C94 44 98 0 124 0H125` `stroke="#e2e8f0" stroke-width=1 vector-effect="non-scaling-stroke" fill="none"`.
- **FAB** `absolute left-0 top-0 -ml-7 -mt-6 h-14 w-14 rounded-full border border-slate-200 bg-white text-slate-900`, `box-shadow:0 0 0 6px #fff`, `hover:bg-slate-50 active:scale-95`. Ikon QR `h-6 w-6` bertukar dengan ikon X: yang keluar `rotate-90 scale-50 opacity-0`, yang masuk `rotate-0 scale-100 opacity-100`, `transition duration-300 ease-[cubic-bezier(.4,0,.2,1)]`. Label "Quick Action" `absolute bottom-2 text-[11px] text-slate-400` (hilang saat terbuka). Atribut ARIA: `aria-haspopup="menu" aria-expanded`.
- **Backdrop** `fixed inset-0 z-30 bg-slate-900/60 transition-opacity duration-300`; klik atau Escape menutup.
- **4 tombol aksi** `-ml-[34px] -mt-[34px] h-[68px] w-[68px] rounded-full border border-slate-200 bg-white text-xs font-medium leading-[1.15] shadow-[0_6px_20px_rgba(15,23,42,0.18)]`, isi ikon `h-5/6` + label 2 baris. Posisi akhir `translate(x,y)` dari titik FAB, delay:
  | Aksi | Label | x | y | delay |
  |---|---|---|---|---|
  | quick-qris | Quick / QRIS | -118 | -49 | 70ms |
  | tambah-piutang | Tambah / Piutang | -49 | -118 | 30ms |
  | cek-harga | Cek / Harga | 49 | -118 | 30ms |
  | pos-kasir | POS / Kasir | 118 | -49 | 70ms |
- Animasi buka: `transform 420ms cubic-bezier(.34,1.45,.64,1) {delay}`, `opacity 240ms ease {delay}`, dari `translate(0,0) scale(.3)`. Tutup: `transform 220ms cubic-bezier(.4,0,.2,1)`, `opacity 150ms`. Saat tertutup `pointer-events-none opacity-0`, `tabIndex=-1`.
- Tab "Lainnya" aktif untuk halaman anak: harga, produk, pos, pelanggan, teratas, satuan, kategori, stok, opname, masuk, promo.

### 3.2 Header halaman `PgHead`
`header.flex.shrink-0.flex-wrap.items-start.justify-between.gap-3` → kiri `h1` (judul) + `p` sub; kanan `div.flex.items-center.gap-2` untuk tombol.
Wrapper halaman standar (SM_WRAP): `mx-auto flex h-full min-h-0 w-full max-w-6xl flex-col overflow-hidden bg-white p-4 text-slate-900 sm:p-6` (Perubahan Harga memakai `max-w-4xl`; Lainnya & Beranda `max-w-xl`).

### 3.3 Tab garis bawah `SmTabs`
`nav[role=tablist].mt-3.flex.shrink-0.gap-6.overflow-x-auto.border-b.border-slate-200` (halaman list: `-mx-4 px-4 gap-5 sm:mx-0 sm:gap-6 sm:px-0`). Tombol: `-mb-px shrink-0 whitespace-nowrap border-b-2 py-3 text-sm transition-colors duration-200 sm:py-2.5`; aktif `border-slate-900 font-medium text-slate-900`; lainnya `border-transparent text-slate-500 hover:text-slate-900`. Jumlah ditulis di label (mis. `Semua 12` dengan angka `text-slate-400`).

### 3.4 Empty state `SmEmpty`
`p.border-t.border-slate-100.py-10.text-center.text-sm.text-slate-400`.

### 3.5 Menu popover `gs` + item `We`
Popover: `absolute right-0 z-20 max-w-[calc(100vw-2rem)] {w-52|w-56|w-64} rounded-2xl border border-slate-200 bg-white p-2 shadow-lg`; muncul di bawah (`top-full mt-2`) atau di atas (`bottom-full mb-2`) bila ruang bawah kurang (hitung dari container `[data-scroll]`). Tutup via klik luar (mousedown). Item: `flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-[15px] text-slate-800 hover:bg-slate-100` + ikon `h-[18px] w-[18px] text-slate-500`; item bahaya `text-red-600 hover:bg-red-50`. Pemisah: `my-1.5 border-t border-slate-100`.
Menu baris `⋮` (`qo`): tombol `h-8 w-8 rounded-lg text-slate-500 hover:bg-slate-100`, ikon titik tiga vertikal `h-4 w-4`; isi: Detail, Edit, Duplikat, —pemisah `border-slate-200`—, Hapus (bahaya).

### 3.6 Select custom `bo` / `Dd`
Tombol (`role=combobox`): `flex h-10 w-full items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-3 text-left text-sm hover:bg-slate-50 sm:h-9`, chevron `h-4 w-4 text-slate-500` berputar 180° saat buka. Varian `line`: gaya garis bawah `mt-1 w-full border-0 border-b border-slate-200 bg-transparent py-2.5 text-base focus:border-slate-900`. Daftar `role=listbox`: `absolute inset-x-0 z-30 max-h-60 overflow-auto rounded-xl border border-slate-200 bg-white p-1 shadow-lg` (buka ke atas bila ruang bawah <250px). Opsi: `rounded-lg px-3 py-2 text-sm`, hover/aktif keyboard `bg-slate-100`, terpilih `font-medium` + ikon centang. Keyboard: ↑ ↓ Enter Space Escape. `Dd` = `bo` + label opsional `mb-1 block text-xs text-slate-400`.

### 3.6b Modal `zo`
Overlay `fixed inset-0 z-50`, dasar `bg-slate-900/40` fade 300ms, Escape menutup, `role=dialog aria-modal`.
- **drawer** (default): `aside absolute inset-y-0 right-0 flex w-full flex-col bg-white shadow-2xl sm:max-w-md` (`wide` → `sm:max-w-xl`), masuk `translate-x-full → 0` `duration-300 ease-out`.
- **sheet**: wadah `flex items-end justify-center sm:items-center sm:p-4`, kartu `max-h-[92dvh] w-full overflow-hidden rounded-t-3xl bg-white shadow-2xl sm:max-w-md sm:rounded-3xl`, masuk `translate-y-8 opacity-0 → translate-y-0 opacity-100`.
- Tombol tutup `Ho`: `h-9 w-9 rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700`, ikon X `h-5 w-5`.

### 3.7 `FormSheet` (form sederhana)
Sheet dengan: header `px-5 pt-5` (judul `text-base font-semibold`, tombol `×` `h-8 w-8 text-2xl text-slate-400`), isi `min-h-0 flex-1 space-y-5 overflow-y-auto px-5 py-4`, footer `flex gap-2 px-5 pb-5 pt-2`: "Batal" (`h-11 flex-1 rounded-xl text-sm text-slate-500 hover:bg-slate-50`) dan "Simpan" (`h-11 flex-1 rounded-xl bg-slate-900 text-sm font-medium text-white hover:bg-slate-700 disabled:bg-slate-200 disabled:text-slate-400`). Field memakai `UF` (garis bawah). Hapus memakai FormSheet konfirmasi dengan tombol utama bergaya bahaya.

### 3.8 Pagination (footer list)
`flex shrink-0 items-center justify-between gap-3 border-t border-slate-200 pt-3 text-sm text-slate-500`. Kiri: mobile `"1–20 dari 67"`, desktop `"Menampilkan 1–20 dari 67 produk · 20 / halaman"`. Kanan: tombol prev/next `h-9 w-9 rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-900 disabled:opacity-30`, label "Halaman" (disembunyikan <400px), input angka `h-8 w-10 border-0 border-b border-slate-300 text-center text-sm [appearance:textfield]` (spinner disembunyikan), `/ {total}`. Mode alternatif "scroll terus": footer `border-t border-slate-200 py-5 text-center text-sm text-slate-500` dengan IntersectionObserver (`rootMargin:400px`), spinner `animate-spin`, teks "Memuat produk…", "Menampilkan X dari N produk", "Semua N produk sudah ditampilkan", error "Gagal memuat. Coba lagi" (`text-red-600`).

### 3.9 Scanner barcode `Rh` (sheet)
Judul "Scan barcode" + "Arahkan kamera ke barcode kemasan". Segmen `flex gap-1 rounded-xl bg-slate-100 p-1 text-sm` (tombol "Barcode batang saja" / "Semua kode", aktif `bg-white shadow-sm`). Viewport kamera `relative aspect-[4/3] sm:aspect-video rounded-2xl bg-slate-900` dengan `<video>` `object-cover`, bingkai sudut `border-emerald-400` (4 sudut `border-l-4 border-t-4` dst, radius `rounded-tl-xl`), garis scan merah `bg-red-500/80` animasi `scanline 2.2s ease-in-out infinite`, tombol "Manual" `absolute bottom-3 right-3 rounded-xl bg-black/60 text-white backdrop-blur`. Teks status: "Membuka kamera…" / "Kamera tidak tersedia. Gunakan input manual." Mode manual: label "Masukkan kode secara manual", input `h-11 rounded-xl border`, placeholder "Contoh: 8991002111080", tombol "Kembali ke kamera" dan "Cari kode". Pakai `BarcodeDetector` bila ada (ean_13, ean_8, code_128, upc_a, upc_e).

### 3.10 Sheet "Kode belum terdaftar" `Ah`
Judul "Kode belum terdaftar", sub: `{kode}` tebal + " — hubungkan ke produk mana?". Pencarian garis bawah "Cari produk"; daftar varian (nama `text-[15px] font-medium`, "Rp 18.000 / renceng · Stok 12 · barcode"), tombol "Hubungkan" `rounded-lg border px-3 py-1.5 hover:bg-slate-900 hover:text-white`; kosong "Produk tidak ditemukan."; footer "Tambah produk" dan "Batal".

---

## 4. HALAMAN

### 4.1 Beranda (Dashboard)
`section.h-full.min-h-0.overflow-hidden.bg-white` > `div.mx-auto.flex.h-full.w-full.max-w-xl.flex-col.px-5.pb-5.pt-5.sm:px-6` (dengan `[@media(max-height:700px)]:pb-3 pt-3`).
1. `h1` `text-[26px] font-bold leading-tight tracking-tight sm:text-3xl`: "Selamat {pagi|siang|sore|malam}, Akhfa" (pagi 04–10, siang 11–14, sore 15–17, selain itu malam).
2. Pendapatan (`mt-6 flex items-end justify-between gap-3`, di layar pendek `mt-3`): kiri "Pendapatan hari ini" (`text-sm text-slate-500`), nominal `mt-1 text-[32px] font-extrabold leading-none tracking-tight sm:text-5xl` (layar pendek `text-[28px]`), `"{n} transaksi hari ini"` `mt-2 text-sm text-slate-400`; kanan `dl.space-y-2` Tunai & QRIS (`dt text-xs text-slate-500`, `dd text-sm font-semibold`).
3. Catatan `mt-3 text-xs text-slate-400`: "Penjualan direset otomatis setiap pukul 00.00." Data di `localStorage["kasir:penjualan-harian"]` = `{tanggal,total,count,tunai,qris}`; reset otomatis saat ganti hari (timer tengah malam, `visibilitychange`, `focus`); event `penjualan:baru` menambah total (metode `qris` → qris, selain itu tunai); sinkron antar tab via `storage`.
4. Seksi **Perubahan Harga** (`mt-4 border-t border-slate-200 pt-4`): h2 `text-lg font-semibold tracking-tight`, tombol "Lihat semua" `rounded-md px-1 py-0.5 text-sm text-slate-500 hover:text-slate-900`. Carousel `-mx-5 mt-3 flex snap-x scroll-pl-5 gap-2.5 overflow-x-auto px-5 pb-1` berisi 6 kartu `w-44 shrink-0 snap-start` > tombol `rounded-xl border border-slate-100 p-3 hover:border-slate-300`: nama `text-sm truncate`, harga baru `mt-1 text-base font-semibold tabular-nums`, baris `text-xs`: badge `▲ 8%` (merah `text-rose-600`) atau `▼ 6%` (hijau `text-emerald-600`) + harga lama `text-slate-400 line-through`.
5. Seksi **Riwayat Transaksi** (`mt-4 flex min-h-0 flex-1 flex-col border-t border-slate-200 pt-4`): daftar `divide-y divide-slate-100`; tiap baris tombol `flex w-full items-center gap-3 py-3 hover:bg-slate-50` (layar pendek `py-2`): kiri no transaksi `text-base font-semibold`, `"{tgl} · {metode}"` `text-xs text-slate-400`; kanan total `text-base font-semibold` (batal: `text-slate-400 line-through`) + status `text-xs` ("Selesai" slate-400, "Batal" rose-500). **Infinite scroll**: awal 8 item, +8 tiap mendekati dasar (<96px), jeda 650ms, spinner + "Memuat…", akhir "Semua transaksi sudah ditampilkan" (`py-4 text-xs text-slate-400`).
6. Shortcut keyboard: **F1** Quick QRIS, **F2** Cek Harga, **F3** Tambah Piutang.

### 4.2 Perubahan Harga
Wrapper `max-w-4xl`. `PgHead` judul "Perubahan Harga", sub "Pantau produk yang harganya naik atau turun.", tombol sekunder "Produk & Harga" (`hidden sm:block`). Dua stat `mt-4 grid grid-cols-2 gap-3`: `rounded-xl border border-slate-100 p-3 sm:p-4`, label `text-xs text-slate-400`, angka `mt-1 text-2xl font-semibold tabular-nums` (merah "Harga naik", hijau "Harga turun"). Cari `mt-3 h-10 rounded-xl bg-slate-50` placeholder "Cari produk atau kategori". Tab underline: Semua / Naik / Turun + hitungan. Daftar `data-scroll pb-8`:
- Desktop (`lg`): grid `minmax(0,2fr) 7rem 7rem 10rem 5rem`; header sticky `border-b border-slate-200 py-2.5 text-xs text-slate-400` (Produk, Harga lama, Harga baru, Perubahan, Tanggal; kolom angka rata kanan); baris `border-b border-slate-100 py-3.5 text-sm hover:bg-slate-50`: nama `font-medium truncate` + kategori `text-xs text-slate-400`; harga lama `text-slate-400 line-through`; harga baru `font-semibold`; perubahan = selisih rupiah + badge `▲/▼ x%` berwarna.
- Mobile: `flex items-start justify-between py-3.5`: kiri nama + `"{kategori} · {5 Des}"` `text-xs text-slate-400`; kanan harga baru `text-sm font-semibold tabular-nums` + badge.
- Badge persen: `▲ 8%` / `▼ 6%` (koma desimal Indonesia, hapus `,0`). Format tanggal `"4 Des"`.

### 4.3 Riwayat Penjualan
`max-w-6xl`. Header: h1 "Riwayat Penjualan". Baris kontrol `pt-2`: kolom cari gaya border (placeholder "Cari no. transaksi atau pelanggan") + tombol muat ulang. Tab: Semua / Selesai / Batal (Void). Daftar:
- Desktop (`lg`): header sticky `text-xs font-medium text-slate-400 border-b border-slate-200 py-3` kolom **No Transaksi, Hari/Tanggal, Konsumen, Metode, Kasir, Nominal (kanan), Aksi (sr-only)**.
- Mobile: kartu baris (no transaksi, tanggal, konsumen, metode, nominal, badge).
- Badge status `inline-flex w-fit rounded-full border px-2.5 py-0.5 text-xs font-medium`: Selesai (emerald) / Batal (rose). Chip `Bukti ✓` `rounded-md bg-slate-100 px-1.5 py-0.5 text-[11px] font-medium text-slate-600`. Nominal batal `text-slate-400 line-through`.
- Menu baris (`RiRowMenu`): Detail, Cetak struk, Void transaksi (bahaya). Pagination 10/halaman.
- **Detail transaksi** (drawer): judul "Detail transaksi", badge status; field Hari / Tanggal, Konsumen (Umum / Piutang → "Pelanggan piutang"), Pelanggan, Kasir, Metode (TUNAI/QRIS/TRANSFER), Uang diterima, Kembalian; "Rincian barang (n)" dengan baris `"{qty} pcs × Rp x"` dan subtotal; total tebal; bukti pembayaran (gambar + nama + hapus, atau "Belum ada bukti pembayaran." + unggah); tombol "Cetak Struk" dan "Batalkan (Void)" (tidak muncul bila sudah batal). Nomor transaksi format `{YYYYMMDD}-{no}`.

### 4.4 Piutang & Kasbon
`max-w-6xl`. h1 "Piutang & Kasbon"; kanan tombol ikon menu (menu: Pelanggan, —, Unduh PDF, Unduh CSV). Ringkasan di atas: sel `min-w-0 px-3 sm:px-6` dipisah `border-l border-slate-200` (sel pertama tanpa border, `pl-0`), label `text-xs sm:text-sm text-slate-500`, nilai `text-base`; total piutang `font-semibold text-rose-700`. Cari + muat ulang, tab Semua / Utang / Lunas (+hitungan). Daftar pelanggan (nama, HP `text-slate-500`/`-` bila kosong `text-slate-300`, utang `text-base font-semibold text-rose-700` atau `text-slate-400` bila lunas), pagination 10/halaman.
- **Detail pelanggan** (`PiDetail`, ganti isi halaman): judul "Detail Bon", daftar bon per tanggal (nama hari/bulan Indonesia: Minggu… Sabtu, Januari… Desember), tiap bon punya baris barang (nama, qty × satuan, subtotal), status "Lunas / Belum lunas", total/dibayar/sisa; aksi "Bayar bon ini", "Edit bon (PIN owner)", Edit, Hapus. Tab anggota bila ada.
- **Bayar item** (`PiPayModal`): "Pilih semua", centang per barang (checkbox), metode Tunai/QRIS (+ unggah bukti: gambar, nama, hapus), "Catatan (opsional)" placeholder "Mis. dititipkan lewat anak", footer jumlah dipilih + total, tombol bayar `disabled` bila tidak ada pilihan.
- **Tambah Kasbon Manual** (`PiAdd`, modal): Pelanggan* (select), Tanggal*, Jam, Dicatat oleh, Total (readOnly), Catatan; pencarian produk "Cari nama produk atau scan barcode" (+ tombol scan) dengan hasil (nama + harga); baris item: Nama barang, Qty, Satuan, Harga (Enter menambah baris), "Hapus baris", total tebal, tombol simpan. Toast: `Kasbon {Rp} dicatat untuk {nama}`.

### 4.5 Lainnya
`max-w-xl`, `section.flex.h-full.flex-col.overflow-hidden`. Area scroll `px-4 pb-4 pt-5`. Header profil `flex items-center gap-4 px-1`: avatar `h-11 w-11 rounded-full border border-slate-200 text-sm font-bold` "TG" + `h1` "Toko Gagan" `text-lg font-semibold truncate`.
Grup menu (`mt-4`) dengan tombol judul `flex w-full justify-between rounded-lg px-3 py-2 text-xs font-semibold uppercase tracking-widest text-slate-400 hover:text-slate-600` + chevron `h-4 w-4` (berputar `-rotate-90` saat tertutup, `duration-300`). Isi dianimasikan `grid transition-[grid-template-rows,opacity] duration-300 ease-[cubic-bezier(.4,0,.2,1)]` `grid-rows-[0fr] opacity-0` ↔ `grid-rows-[1fr] opacity-100`, `aria-hidden`, tombol `tabIndex=-1` saat tertutup. Item: `flex w-full items-center gap-4 rounded-xl px-3 py-3.5 text-left text-base text-slate-600 hover:bg-slate-50 hover:text-slate-900` + ikon.
- **Utama:** Dashboard → beranda
- **Transaksi:** Kasir (→pos), Quick QRIS (buka QRIS), Riwayat Transaksi (→riwayat)
- **Manajemen Konsumen:** Daftar Pelanggan, Pelanggan Teratas, Piutang
- **Manajemen Produk:** Produk & Harga, Perubahan Harga, Satuan & Konversi, Kategori Produk, Aturan Promo
- **Manajemen Stok** (*default tertutup*): Manajemen Stok, Stok Opname, Barang Masuk
- **Sistem:** Pengaturan Suara
Footer tetap `flex shrink-0 items-center gap-3 border-t border-slate-200 px-4 py-3`: avatar `h-10 w-10 rounded-full bg-slate-100 text-base font-semibold text-slate-600` "A"; "Akhfa" (`text-base font-semibold leading-tight`) / "@staff1" (`text-sm text-slate-400`); tombol suara `h-10 w-10 rounded-lg hover:bg-slate-100` (aktif `text-emerald-600`, mati `text-slate-300`, ikon speaker `h-5 w-5`, `aria-pressed`); tombol Keluar (ikon log-out `text-slate-400 hover:text-slate-900`).

### 4.6 Produk & Harga (halaman terpanjang)
`max-w-6xl`. Header: h1 "Produk dan harga"; kanan tombol ikon menu aksi (`w-56`): Tambah produk bervarian, —, Pengajuan, Harga naik, —, Impor data (.csv), Ekspor data barang, Unduh harga (PDF), Unduh harga (.csv); lalu tombol primer "Tambah produk".
Baris kontrol: kolom cari gaya border dengan placeholder custom (mobile "Cari produk atau barcode", ≥sm "Cari nama, merek, kode, atau barcode") + tombol scan di dalam kolom (`rounded-md p-1 text-slate-500`, ikon `h-[18px] w-[18px]`); tombol **Filter** (`h-10 rounded-lg border px-3 text-sm sm:h-9`, ikon sliders, teks `hidden sm:inline`, badge jumlah `rounded-full bg-slate-900 px-1.5 text-xs text-white`) membuka popover `w-64 space-y-4 p-2.5`: Kategori (select, "Semua kategori"), Tampilan (segmen "Dikelompokkan" / "Per varian"), Muat data (segmen "Halaman" / "Scroll terus"); segmen = `flex gap-0.5 rounded-lg border border-slate-200 p-0.5 text-[13px]`, aktif `bg-slate-100 font-medium text-slate-900`. Lalu tombol muat ulang.
Tab: **Semua · Stok menipis · Stok habis · Tanpa barcode · Tanpa harga · Nonaktif (n)**.
Tabel desktop (grid `lg:grid-cols-[9.5rem_9rem_minmax(0,1.6fr)_minmax(0,1fr)_6rem_11rem_8.5rem_2.5rem]`): header sticky `border-b border-slate-200 px-3 py-3 text-sm font-semibold text-slate-500`: **Kode Barang** (`pl-6`), Barcode, Nama Barang, Kategori, Satuan, **Harga Jual** (kanan), **Stok** (kanan), Aksi (sr-only). Mobile: header sticky `Nama Barang · {n}` kiri, `Harga Jual · Stok` kanan.
- **Baris induk (grouped):** `li.border-t.border-slate-100`; desktop `px-3 py-4`: tombol kode `flex items-center gap-2 text-sm text-slate-600` dengan chevron kanan/bawah (toggle varian), "{n} barcode", nama `text-base font-medium truncate` + `"{n} varian"` `text-xs text-slate-500` (+ `· Harga belum lengkap` amber), kategori, satuan, harga (rentang `Rp min – Rp max` bila beda, `text-base font-semibold`, + `hargaKet` `text-xs text-slate-400`), stok ringkas (angka total `text-slate-900`; `Habis`/`"{n} varian habis"` merah; `Menipis`/`"{n} varian menipis"` amber), menu ⋮. Mobile: chevron `h-8 w-8` + nama `text-sm font-medium` + varian + baris harga/stok + menu.
- **Baris varian** (`bg-slate-50` saat di dalam grup, tanpa bg bila "Per varian"): kode (`pl-6 text-slate-400` di grup), barcode (atau `Tanpa barcode` amber), nama `text-base font-medium` (`pl-6` di grup), kategori, satuan, harga `text-base font-semibold` (null → "Belum ada harga" amber), stok (merah bila 0, amber bila ≤ min), menu ⋮. Mobile `pl-10` di grup.
- Kosong: "Tidak ada produk yang cocok. Ubah kata kunci atau filter." Pagination/infinite sesuai 3.8. Total data 67, 20/halaman.
- **Detail produk** (drawer `Detail produk`): header kode `text-sm tracking-wide text-slate-400` + nama `text-xl font-semibold`; induk → `dl` (Kategori, Satuan, Harga jual, Stok) + "Varian (n)" kartu `divide-y rounded-2xl border`; varian → "Harga produk" tabel `rounded-2xl border` (Satuan + pill "Jual", Konversi "1 = 1", Jual), Status produk (pill Aktif/Nonaktif), Stok saat ini, Stok minimum, Merek, Kategori, Status stok (pill Aman hijau / Menipis amber / Habis merah), "Daftar kode / barcode (n)" (pill "Utama" pada kode pertama, hapus kode tambahan), input "Tambah kode / barcode lain..." + "Tambah" + "Scan". Footer tombol "Edit" `h-10 w-full rounded-xl border`. Baris `Ge`: `flex justify-between gap-4 border-b border-slate-100 py-3 text-sm` (dt `text-slate-400`, dd `font-medium text-right`).
- **Edit produk** (drawer lebar, `sm:max-w-xl`): header "Edit Grup Produk" / "Edit Varian" + sub "{nama}. Yang bertanda * wajib diisi." Field memakai `Ne` (label `mt-6 text-sm font-medium`, bintang `text-red-600`, hint `text-xs text-slate-400`) dengan input garis bawah `mt-1 w-full border-0 border-b border-slate-200 py-2.5 text-base focus:border-slate-900`. Seksi (`ol`: judul `text-lg font-semibold`, desc `text-sm text-slate-400`, pemisah `border-t border-slate-100 pt-8`).
  - Grup: *Informasi Grup* (Nama Induk/Merek*, Kategori Produk, Kode Produk (SKU)* hint "Harus unik. SKU varian tidak ikut berubah.", switch "Aktif & tampil di kasir" — `h-6 w-11 rounded-full` `bg-slate-900`/`bg-slate-300` dengan knob `h-5 w-5`), lalu daftar varian read-only (grid `minmax(0,9rem) 1fr`) dengan petunjuk "Ubah data tiap varian lewat menu ⋮ → Edit pada barisnya."
  - Varian: *Informasi Produk* (Nama Produk*, Barcode Produk hint "Opsional. 6–14 angka dan tidak boleh sama dengan produk lain.", SKU*), *Satuan & Kemasan* (Satuan Eceran: Pcs/Renceng/Bungkus/Pack/Botol/Kg/Liter; Nama Kemasan: Tanpa kemasan/Pack/Renceng/Dus/Karton; Isi per Kemasan, nonaktif bila tanpa kemasan), *Pengaturan Harga* (Harga Eceran, Harga Kemasan dengan prefix "Rp"; catatan "Harga boleh dikosongkan. Produk muncul di filter “Tanpa harga” sampai harga diisi."), *Pengaturan Stok* (Jumlah Stok). Validasi error inline.
  - Footer: "Batal" (`rounded-xl px-3 py-2.5 text-sm font-medium text-slate-500 hover:bg-slate-100`) dan **"Simpan Perubahan" bergaya merah** (`rounded-xl bg-red-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-red-700`).
- Scan di halaman ini: kode ditemukan → buka detail; tidak ditemukan → sheet "Kode belum terdaftar" (3.10); setelah dihubungkan toast `Barcode dihubungkan ke {nama}`.

### 4.7 POS Kasir
Layout `section.flex.h-full.min-h-0.w-full.flex-col.overflow-hidden.bg-white.lg:flex-row`. Kiri katalog `flex min-h-0 min-w-0 flex-1 flex-col p-4`; kanan keranjang `lg:w-[22rem] lg:border-l lg:border-slate-100`.
- Kolom cari gaya isi (`rounded-xl bg-slate-50`, Enter pada barcode persis → tambah ke keranjang) + tombol scan.
- Chip kategori `shrink-0 whitespace-nowrap rounded-full border px-4 py-1.5 text-sm`; aktif `border-slate-900 bg-slate-900 text-white`; lainnya `border-slate-200 text-slate-600 hover:bg-slate-50`; urutan: Semua, ★ Favorit (+jumlah), lalu kategori.
- Grid produk `grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-3 xl:grid-cols-4`, kartu `role=button`: ikon kategori `h-5 w-5 text-slate-400` kiri-atas; kanan-atas badge qty `h-5 min-w-5 rounded-full bg-slate-900 text-[11px] text-white` + bintang favorit `text-lg` (`text-amber-400` aktif, `text-slate-200 hover:text-amber-300`); nama `mt-2 text-sm leading-snug`; chip sub `rounded-md bg-slate-100 px-2 py-0.5 text-[11px] text-slate-500`; harga `mt-1.5 text-base font-semibold` ("Harga belum diatur" `text-slate-300`); stok `text-xs text-slate-400` ("Stok habis" `text-rose-400`); stepper −/qty/+ (`h-8 w-8 rounded-full`, wadah `rounded-full bg-slate-50`) bila produk satu satuan sudah di keranjang. Produk multi-satuan membuka sheet pilih satuan (`PosUnitSheet`) dengan qty dan catatan.
- Validasi lewat toast: "Harga {nama} belum diatur", "Stok {nama} habis", "Stok tersisa {n} {satuan}", "{nama} ditambahkan", "Barcode {kode} tidak ditemukan".
- Mobile: tombol keranjang `mb-6 mt-3 flex h-12 shrink-0 items-center justify-between rounded-xl bg-slate-900 px-4 text-sm font-medium text-white lg:hidden` ("Keranjang · {n} item" kiri, total kanan) membuka keranjang layar penuh (`fixed inset-0 z-50`, judul "Keranjang" + tombol ×).
- Panel keranjang: atas `p-4 space-y-2`: grid 2 kolom [select Pelanggan ("Pelanggan Umum" + daftar) | input "Masukkan nama pembeli" maks 40, nonaktif bila pelanggan dipilih], tombol "Scan barcode barang" (`h-10 rounded-xl border`). Daftar item `border-b border-slate-100 py-3`: nama `text-sm leading-snug` + jumlah `text-sm font-medium`; catatan `text-xs italic text-slate-400`; `Rp x / satuan` `text-xs text-slate-400` + stepper `h-7 w-7 rounded-lg border` (langkah 1, pecahan 0,25). Footer `border-t border-slate-100 px-4 pb-10 pt-4`: Subtotal (`text-sm text-slate-500`), Total (`text-2xl font-bold`), tombol "Kosongkan" (`h-11 rounded-xl px-4 text-slate-500 disabled:text-slate-300`) dan "Bayar" (`h-11 flex-1 rounded-xl bg-slate-900 text-sm font-semibold text-white disabled:bg-slate-200 disabled:text-slate-400`).
- **Modal Pembayaran** (`fixed inset-0 z-[55] bg-black/30`, kartu `max-w-sm sm:max-w-md rounded-2xl shadow-xl`): "Total bayar" + nominal `text-xl sm:text-2xl font-bold`; segmen `grid-cols-3 rounded-xl bg-slate-100 p-1` Tunai / QRIS / Kasbon (aktif `bg-white font-medium shadow-sm`, `h-9 rounded-lg`).
  - Tunai: input "Uang diterima" garis bawah + chip nominal cepat (pas, dibulatkan 5rb/10rb/50rb) + kembalian.
  - QRIS: segmen "QRIS Dinamis" / "QRIS Statis"; dinamis → kotak `rounded-xl border px-3 py-2.5`: "Nominal QR {Rp}" + "Termasuk +{Rp} agar nominal unik." + timer `mm:ss` (15:00; saat 0 "Kedaluwarsa" `text-rose-600` + tombol "Buat ulang QR"); QR SVG `w-40 sm:w-44 rounded-2xl border border-slate-100 p-3` (redup `opacity-30` bila kedaluwarsa); tombol "Perbesar QRIS untuk Konsumen" → layar penuh putih (Total Tagihan, QR `max-w-[min(20rem,70dvh)] rounded-3xl`, "Ketuk di mana saja untuk menutup"); teks bantuan `text-xs text-slate-400`; **Bukti Transfer / QRIS *Wajib** (area unggah `h-11 rounded-xl border border-dashed border-slate-300`, setelah dipilih tampil thumbnail `h-10 w-10 rounded-lg` + nama + "Hapus" `text-rose-600`).
  - Kasbon: hanya pelanggan terdaftar ("Kasbon hanya untuk pelanggan terdaftar."), pencarian "Cari nama atau no HP", daftar (nama, "Utang: Rp x", "Pilih"); terpilih: kartu `rounded-xl border p-3` + "Ganti" + "Utang setelah transaksi".
  - Footer `border-t border-slate-100 p-4`: "Batal" (`h-11 flex-1`) dan tombol utama (`flex-[2] h-11 rounded-xl bg-slate-900`, disabled bila belum valid). Setelah sukses: keranjang kosong, toast `Transaksi {Rp} · {metode} · {nama}`, Kasbon menambah utang pelanggan, dan `window.catatPenjualan(metode, nominal)` dipanggil untuk Dashboard.

### 4.8 Quick QRIS (sheet)
Header `px-5 pt-5`: "Quick QRIS" (`text-xs text-slate-400`) + "Toko Gagan 2, Sembako" (`text-base font-semibold`) + tombol ×.
- Langkah 1: label "NOMINAL" (`text-[11px] uppercase tracking-widest text-slate-400`), angka `text-4xl font-semibold tabular-nums` dengan prefix "Rp" `text-lg font-normal text-slate-400` (abu `text-slate-300` bila 0); chip tambah cepat `+5rb +10rb +20rb +50rb +100rb` (`shrink-0 rounded-full border border-slate-200 px-3.5 py-1.5 text-sm`); keypad `grid grid-cols-3 gap-1` tombol `h-12 rounded-xl text-xl font-medium hover:bg-slate-50 active:bg-slate-100 sm:h-11`: 1–9, 0, 000, ⌫ (maks 9 digit, tidak boleh diawali 0/000); tombol "Tampilkan QRIS" (`h-11 w-full rounded-xl bg-slate-900 disabled:bg-slate-200`).
- Langkah 2: "Total Tagihan" + `text-3xl font-semibold`, QR SVG 25×25 `w-40 sm:w-44 rounded-2xl border`, "Berlaku mm:ss" (`text-xs`, merah "Kedaluwarsa"), bar progres `h-0.5 max-w-[11rem] rounded-full bg-slate-100` dengan isi `bg-amber-500` (lebar = sisa/900, `duration-1000 ease-linear`), "Tunjukkan ke konsumen untuk langsung scan.", bagian "Cadangan: konfirmasi manual dengan bukti" (unggah gambar `h-10 rounded-xl border-dashed`); footer "Ubah" dan "Selesai & Simpan dengan Bukti" (disabled tanpa bukti). Toast `QRIS {Rp} dicatat`.

### 4.9 Daftar Pelanggan
`SM_WRAP`. `PgHead` "Daftar Pelanggan" / "Kelola data pelanggan terdaftar dan pantau aktivitas pembelian." + tombol sekunder (ke Pelanggan Teratas) + tombol primer "Tambah Pelanggan". Kontrol: cari "Cari nama atau WhatsApp...", filter **Status** (Semua Status/Aktif/Nonaktif) dan **Urutkan** (Nama (A-Z), Nama (Z-A), Total belanja, Transaksi terakhir). Tabel desktop kolom **Nama, WhatsApp, Transaksi, Total belanja, Terakhir, Status (pill Aktif hijau/Nonaktif abu), Aksi**; mobile kartu (nama, HP, "{n} trx", total, pill, aksi). Aksi per baris: Edit, Nonaktifkan/Aktifkan, Hapus (link `text-xs`). Form `FormSheet`: "Tambah Pelanggan"/"Edit Pelanggan" — "Nama pelanggan *" (ph "Contoh: Pak Joko"), "No. WhatsApp (opsional)". ID baru `MBR-xxx`. Toast: "Pelanggan diperbarui", "{nama} dinonaktifkan/diaktifkan", konfirmasi hapus lewat FormSheet. Pagination "Sebelumnya / Berikutnya". Kosong: "0 pelanggan".

### 4.10 Pelanggan Teratas
`PgHead` "Pelanggan Teratas" / "Analisis pembelian berdasarkan frekuensi dan total belanja." + select periode (`Dd`, `w-` kecil). Dua tabel berperingkat: **Ranking, Pelanggan, Transaksi, Total belanja** dan **Ranking, Pelanggan, Transaksi, Terakhir, Rata-rata**, dengan tombol link kecil per baris (toast).

### 4.11 Satuan & Konversi
`PgHead` "Satuan & Konversi" / "Tentukan satuan stok, satuan beli, dan satuan jual." Pilihan preset berupa tombol (Satuan tunggal, Dus → Pcs, Karton → Pcs, Renteng → Sachet, Pack → Pcs, Karung → Kg, Slop → Bungkus, "Atur sendiri"). Dua select: satuan stok & satuan beli (Pcs, Botol, Gram, Liter, Kg, …); jika berbeda tampil input angka "Isi per satuan beli" (min 1). Ringkasan: "1 {beli} = {isi} {stok}." atau "Stok dihitung dan dibeli per {stok}." + "Stok dihitung per {stok}; pembelian per {beli} otomatis dikonversi." Status `text-xs`: "Tersimpan" / "Belum disimpan"; tombol "Simpan pengaturan"; toast "Pengaturan satuan disimpan".

### 4.12 Kategori Produk
`PgHead` "Kategori Produk" / "Kelompokkan produk untuk memudahkan pencarian di kasir." + tombol primer "Tambah Kategori"; tabel **Nama kategori, Jumlah produk, Aksi** (Edit link, Hapus gaya bahaya); tombol muat ulang (toast "Daftar kategori diperbarui"). FormSheet "Tambah Kategori"/"Edit Kategori": "Nama kategori *" (ph "Contoh: Minuman"); hapus: "Hapus kategori?" + tombol "Hapus"; toast "Kategori {nama} ditambahkan/diperbarui/dihapus".

### 4.13 Aturan Promo
`SM_WRAP`. Header dengan tombol primer "Tambah aturan" (ikon plus). Cari "Cari promo" + muat ulang, chip filter (Semua dll. + hitungan). Tabel **Nama Promo, Jenis, Target, Aturan, Status (switch/pill Aktif/Nonaktif), Aksi**. Jenis: **Beli 1 Gratis 1, Harga Paket, Diskon Persen, Potongan Nominal**; target "Semua produk" atau satu produk. FormSheet "Tambah/Edit Aturan Promo": Nama promo* (ph "Contoh: Promo Kopi Akhir Pekan"), Jenis promo, Target produk, lalu field sesuai jenis (beli & gratis; qty & harga paket; persen; nominal). Kosong: ikon tag + "Belum ada aturan promo. Klik “Tambah aturan” untuk membuat promo baru." Toast: "Aturan diperbarui/ditambahkan", "Status {nama} diaktifkan/dinonaktifkan".

### 4.14 Manajemen Stok · Stok Opname · Barang Masuk
- **Manajemen Stok** ("Daftar Perlu Belanja", sub "Produk yang stok fisiknya sudah habis atau kurang dari batas stok minimum yang telah ditentukan."): tombol muat ulang dan "Cetak daftar belanja" (buka jendela cetak; bila diblokir toast "Pop-up diblokir. Izinkan pop-up untuk mencetak"). Tabel **Status (pill Habis/Menipis), Nama produk (+ "kategori · min"), Kategori, Stok saat ini, Stok min, Saran belanja, Est. harga beli**; baris total di bawah; kosong via `SmEmpty`.
- **Stok Opname:** tab **Hitung fisik · Riwayat · Persetujuan (n)**. Hitung fisik: judul "Input Hitungan Fisik Stok Opname" + sub; tombol scan; cari "Cari nama produk"; tabel **No, Nama produk, Satuan, Stok sistem, Stok fisik nyata (input angka), Selisih Stok** (selisih berwarna +/−); tombol "Kirim ke Pemilik Toko" (`n selisih`), disabled bila "Belum ada selisih". Riwayat: kartu per sesi dengan status Disetujui / Ditolak / Menunggu persetujuan dan rincian selisih; kosong "Belum ada riwayat stok opname." Persetujuan: tombol Tolak (sekunder) & Setujui (primer); kosong "Tidak ada hitungan yang menunggu persetujuan." Toast: "{n} selisih dikirim ke Pemilik Toko", "Disetujui. Stok diperbarui", "Ditolak. Stok tidak berubah", "Kode {x} tidak ditemukan".
- **Barang Masuk** ("Penerimaan Barang Masuk"): tab **Form barang masuk · Riwayat barang masuk (n)**. Form: cari "Cari produk" (Enter menambah hasil pertama; daftar hasil "nama — Stok n satuan"), catatan, baris item (select produk, qty, select satuan dengan konversi, "Hapus baris", ringkasan "= {qty×faktor} {satuan dasar}"), tombol tambah baris & simpan (disabled bila kosong). Riwayat: kartu (catatan/tanggal, daftar "nama — qty satuan (= base unit)").
- Semua tabel mengikuti pola: header sticky `text-xs/sm text-slate-400/500`, baris `border-t border-slate-100`, mobile berupa kartu.

### 4.15 Pengaturan Suara
`PgHead` "Pengaturan Suara" / "Bunyi singkat saat transaksi, scan, dan keranjang." Switch utama "Suara feedback" (`role=switch`; toast "Suara feedback nonaktif"), slider "Volume", daftar suara (tombol uji per suara dengan nama + deskripsi + ikon speaker). Status global `window.__snd` terhubung ke tombol speaker di footer Lainnya.

---

## 5. PERILAKU

- Ganti halaman → animasi `page-in`; konten scroll di dalam halaman; scrollbar tersembunyi di semua daftar; header tabel sticky; pencarian/filter me-reset pagination ke halaman 1.
- Semua popover/menu tutup via klik luar & Escape; semua modal tutup via Escape & klik overlay.
- Semua elemen interaktif punya state `hover`, `focus-visible`, `disabled` seperti prototype; ARIA: `role=tablist/tab/dialog/menu/combobox/switch/status`, `aria-expanded`, `aria-pressed`, `aria-label` Indonesia.
- Responsif: breakpoint `sm` 640, `lg` 1024 (tabel muncul di `lg`, kartu di bawahnya), `xl` 1280; layar pendek `max-height:700px` memadatkan Beranda.
- Data demo: toko "Toko Gagan", pengguna "Akhfa" (@staff1), kasir contoh Akhfa/Mang Dadang/Pemilik Toko, metode TUNAI/QRIS/TRANSFER, tanggal acuan 2026.

## 6. FORMAT OUTPUT YANG SAYA MINTA

1. Daftar perbedaan app saya vs prototype (per halaman & komponen) sebelum mengubah kode.
2. Implementasi bertahap: design system → komponen bersama → kerangka (header, nav, toast) → Beranda → Riwayat → Piutang → Lainnya → Produk & Harga → POS & pembayaran & QRIS → halaman manajemen (pelanggan, satuan, kategori, promo, stok, opname, masuk, suara).
3. Di akhir: checklist per halaman (✅ identik / ⚠️ beda + alasan) dan screenshot perbandingan 375px & 1280px.
4. Jika ada detail yang tidak tercantum di prompt ini, **buka kode komponennya di Prototype.html dan salin persis**; jangan menebak.
