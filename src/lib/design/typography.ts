/**
 * Sistem tipografi Kasirku.
 *
 * Satu keluarga font (Plus Jakarta Sans), delapan peran ukuran. Ukuran per peran
 * sengaja tetap di semua lebar layar—termasuk layar phone kecil—supaya teks
 * tidak menyusut atau berubah-ubah saat perpindahan perangkat.
 */

export type TypeRole =
  | "micro"
  | "caption"
  | "body"
  | "body-lg"
  | "title"
  | "heading"
  | "display"
  | "hero";

export interface TypeToken {
  /** CSS custom property yang dipakai Tailwind & komponen. */
  variable: string;
  /** Ukuran dalam pixel — sumber kebenaran untuk dokumentasi. */
  size: number;
  lineHeight: number;
  tracking: string;
  usage: string;
}

export const TYPE_SCALE: Record<TypeRole, TypeToken> = {
  micro: {
    variable: "--fs-micro",
    size: 10,
    lineHeight: 14,
    tracking: "0.01em",
    usage: "Badge, jumlah kecil, penanda status. Bukan untuk teks bacaan.",
  },
  caption: {
    variable: "--fs-caption",
    size: 12,
    lineHeight: 16,
    tracking: "0",
    usage: "Label form, metadata, teks pendukung, sel tabel padat.",
  },
  body: {
    variable: "--fs-body",
    size: 14,
    lineHeight: 20,
    tracking: "0",
    usage: "Teks antarmuka utama dan data tabel (permukaan padat POS).",
  },
  "body-lg": {
    variable: "--fs-body-lg",
    size: 16,
    lineHeight: 24,
    tracking: "0",
    usage: "Input form, paragraf, dan teks bacaan.",
  },
  title: {
    variable: "--fs-title",
    size: 18,
    lineHeight: 24,
    tracking: "-0.01em",
    usage: "Judul kartu, judul panel, judul baris penting.",
  },
  heading: {
    variable: "--fs-heading",
    size: 22,
    lineHeight: 28,
    tracking: "-0.02em",
    usage: "Judul bagian halaman.",
  },
  display: {
    variable: "--fs-display",
    size: 28,
    lineHeight: 34,
    tracking: "-0.02em",
    usage: "Judul halaman utama.",
  },
  hero: {
    variable: "--fs-hero",
    size: 34,
    lineHeight: 40,
    tracking: "-0.03em",
    usage: "Angka total / angka kasir yang perlu dibaca dari jauh.",
  },
};

export const TYPE_ROLES = Object.keys(TYPE_SCALE) as TypeRole[];
