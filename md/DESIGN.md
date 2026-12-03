# Kasirku Design System — Tipografi

Satu keluarga font: **Plus Jakarta Sans** (via `next/font`). Tidak ada font kedua.
Ukuran per peran **tetap di semua lebar layar** (termasuk phone 320px): tidak ada
`text-[9px]` / `text-[11px]` / `text-xs` ad-hoc di komponen.

## Skala peran

| Peran | Token Tailwind | Ukuran | Line-height | Dipakai untuk |
|---|---|---:|---:|---|
| Micro | `text-micro` | 10px | 14px | badge, jumlah kecil, status |
| Caption | `text-caption` | 12px | 16px | label form, metadata, sel tabel padat |
| Body | `text-body` | 14px | 20px | teks antarmuka & data tabel |
| Body large | `text-body-lg` | 16px | 24px | input, paragraf |
| Title | `text-title` | 18px | 24px | judul kartu/panel |
| Heading | `text-heading` | 22px | 28px | judul bagian |
| Display | `text-display` | 28px | 34px | judul halaman |
| Hero | `text-hero` | 34px | 40px | angka total kasir |

Sumber kebenaran: `src/lib/design/typography.ts` → CSS variable di
`src/app/globals.css` → `fontSize` di `tailwind.config.ts`.

## Komponen reusable

`src/components/shared/Type.tsx`:

- `Text` — dasar semua teks; props `as`, `size`, `weight`, `tone`, `numeric`, `truncate`, `balance`.
- `Heading` — judul semantic (`h1`–`h4`), default `title`, `text-balance`.
- `Label` — label field, selalu `caption` + semibold.
- `Caption` — teks pendukung, selalu `caption` + tone subtle.
- `Metric` — angka data dengan `tabular-nums`.

Contoh:

```tsx
<Heading level={2} size="display">Daftar Produk &amp; Harga</Heading>
<Text as="p" size="caption" tone="muted">Kelola produk sembako…</Text>
<Metric size="hero">Rp 1.250.000</Metric>
```

## Aturan

- Jangan menulis `text-[Npx]` atau `text-xs/sm/base/…` lagi. Pakai token peran.
- Input di mobile tetap **16px** (aturan di `globals.css`) untuk mencegah auto-zoom iOS;
  ini memakai peran `body-lg`.
- Angka memakai `tabular-nums` agar collumn tidak berubah lebar saat nilai berubah.
- `text-balance` untuk judul, `truncate` untuk satu baris pada sel tabel.
- `-webkit-text-size-adjust: 100%` aktif supaya rotasi/zoom WebView tidak mengubah ukuran.
