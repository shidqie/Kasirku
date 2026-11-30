/**
 * Pilihan satuan untuk halaman Pengaturan Satuan.
 *
 * Murni/tanpa React supaya bisa dipakai UI dan diuji. Daftar ini sengaja
 * dibatasi pada satuan yang umum dipakai toko sembako/warung.
 */

export type SatuanKategori = "dasar" | "kemasan" | "khusus";

export interface SatuanOption {
  value: string;
  label: string;
  kategori: SatuanKategori;
}

export const SATUAN_DASAR = ["Pcs", "Kg", "Gram", "Liter", "Ml"] as const;

export const SATUAN_KEMASAN = [
  "Sachet",
  "Bungkus",
  "Renteng",
  "Pack",
  "Dus",
  "Karton",
  "Karung",
  "Botol",
  "Kaleng",
  "Galon",
  "Slop",
] as const;

export const SATUAN_KHUSUS = ["Batang", "Strip", "Tablet", "Lembar"] as const;

export const SATUAN_OPTIONS: SatuanOption[] = [
  ...SATUAN_DASAR.map((value) => ({ value, label: value, kategori: "dasar" as const })),
  ...SATUAN_KEMASAN.map((value) => ({ value, label: value, kategori: "kemasan" as const })),
  ...SATUAN_KHUSUS.map((value) => ({ value, label: value, kategori: "khusus" as const })),
];

/** Opsi dropdown "Stok dihitung per" pada pola satuan tunggal. */
export const SATUAN_STOK_TUNGGAL = [
  "Pcs",
  "Kg",
  "Gram",
  "Liter",
  "Ml",
  "Sachet",
  "Bungkus",
  "Botol",
  "Kaleng",
  "Batang",
] as const;

const KATEGORI_LABEL: Record<SatuanKategori, string> = {
  dasar: "Satuan dasar",
  kemasan: "Satuan kemasan",
  khusus: "Satuan khusus",
};

/** Opsi siap pakai untuk komponen Dropdown (hint = kelompok satuan). */
export function toDropdownOptions(values: readonly string[]) {
  return values.map((value) => {
    const option = SATUAN_OPTIONS.find((item) => item.value === value);
    return {
      value,
      label: value,
      hint: option ? KATEGORI_LABEL[option.kategori] : undefined,
    };
  });
}

/** Satuan beli yang masuk akal untuk satuan stok tertentu. */
const BELI_TERKAIT: Record<string, readonly string[]> = {
  Pcs: ["Pcs", "Pack", "Dus", "Karton"],
  Kg: ["Kg", "Karung"],
  Gram: ["Gram", "Kg"],
  Liter: ["Liter", "Botol", "Galon"],
  Ml: ["Ml", "Botol", "Liter"],
  Sachet: ["Sachet", "Renteng", "Pack"],
  Bungkus: ["Bungkus", "Slop", "Pack"],
  Botol: ["Botol", "Dus", "Karton"],
  Kaleng: ["Kaleng", "Dus", "Karton"],
  Batang: ["Batang", "Pack", "Bungkus"],
};

export function satuanBeliTerkait(satuanStok: string): string[] {
  const related = BELI_TERKAIT[satuanStok];
  if (related) return [...related];
  return [satuanStok, ...SATUAN_KEMASAN.slice(0, 3)];
}

/**
 * Satuan stok selalu satuan terkecil. Kalau pengguna membalik
 * (misal stok Dus, beli Pcs), dua satuan ditukar kembali.
 */
export function normalisasiSatuan(satuanStok: string, satuanBeli: string) {
  const stokDasar = SATUAN_DASAR.some((item) => item === satuanStok);
  const beliDasar = SATUAN_DASAR.some((item) => item === satuanBeli);
  if (!stokDasar && beliDasar) {
    return { satuanStok: satuanBeli, satuanBeli: satuanStok };
  }
  return { satuanStok, satuanBeli };
}

export interface SatuanPattern {
  id: string;
  label: string;
  satuanStok: string;
  satuanBeli: string;
  isi: number;
}

export const SATUAN_PATTERNS: SatuanPattern[] = [
  { id: "tunggal", label: "Satuan tunggal", satuanStok: "Pcs", satuanBeli: "Pcs", isi: 1 },
  { id: "dus-pcs", label: "Dus → Pcs", satuanStok: "Pcs", satuanBeli: "Dus", isi: 24 },
  { id: "karton-pcs", label: "Karton → Pcs", satuanStok: "Pcs", satuanBeli: "Karton", isi: 24 },
  {
    id: "renteng-sachet",
    label: "Renteng → Sachet",
    satuanStok: "Sachet",
    satuanBeli: "Renteng",
    isi: 10,
  },
  { id: "pack-pcs", label: "Pack → Pcs", satuanStok: "Pcs", satuanBeli: "Pack", isi: 12 },
  { id: "karung-kg", label: "Karung → Kg", satuanStok: "Kg", satuanBeli: "Karung", isi: 25 },
  {
    id: "slop-bungkus",
    label: "Slop → Bungkus",
    satuanStok: "Bungkus",
    satuanBeli: "Slop",
    isi: 10,
  },
  { id: "sendiri", label: "Atur sendiri", satuanStok: "Pcs", satuanBeli: "Dus", isi: 40 },
];

/** Nama "Renteng" ditulis "Renceng" pada data produk yang sudah tersimpan. */
export function unitForProduct(value: string): string {
  return value === "Renteng" ? "Renceng" : value;
}

export const PATTERN_ATUR_SENDIRI = "sendiri";

export function isCustomPattern(id: string): boolean {
  return id === PATTERN_ATUR_SENDIRI;
}

/** Jumlah isi kemasan harus angka valid dan lebih dari 0. */
export function validateKonversi(value: number | string | null | undefined): boolean {
  if (value === null || value === undefined || value === "") return false;
  const n = typeof value === "number" ? value : Number(value);
  return Number.isFinite(n) && n > 0;
}

export interface KonversiPreview {
  satuanStok: string;
  satuanBeli: string;
  isi: number | string;
}

/** Kalimat keterangan otomatis sesuai pilihan pengguna. */
export function buildKonversiText({ satuanStok, satuanBeli }: KonversiPreview): string {
  if (satuanStok === satuanBeli) {
    return `Stok dihitung dan dibeli per ${satuanStok}.`;
  }
  return `Stok disimpan dalam ${satuanStok}. Setiap pembelian 1 ${satuanBeli} akan menambah stok sesuai isi ${satuanBeli}.`;
}
