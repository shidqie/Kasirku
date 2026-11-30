/**
 * Logika toolbar Daftar Produk & Harga.
 *
 * Murni/tanpa React dan tanpa Prisma supaya bisa dipakai server (API route)
 * sekaligus diuji dengan Vitest. Semua filter digabung dengan AND.
 */

export const TOOLBAR_PAGE_SIZE = 20;

export type ProductTab =
  | "semua"
  | "menipis"
  | "habis"
  | "tanpa-barcode"
  | "tanpa-harga"
  | "nonaktif";

export type ProductViewMode = "grouped" | "varian";

export const CHIP_PENYESUAIAN_HARGA = "__PENYESUAIAN_HARGA__";
export const CHIP_BARU_UPDATE = "__BARU_UPDATE__";

export const TOOLBAR_TABS: ReadonlyArray<{ id: ProductTab; label: string }> = [
  { id: "semua", label: "Semua" },
  { id: "menipis", label: "Stok menipis" },
  { id: "habis", label: "Stok habis" },
  { id: "tanpa-barcode", label: "Tanpa barcode" },
  { id: "tanpa-harga", label: "Tanpa harga" },
  { id: "nonaktif", label: "Nonaktif" },
];

export interface ToolbarProduct {
  id: string;
  nama: string;
  merek?: string | null;
  sku?: string | null;
  groupId?: string | null;
  barcode?: string | null;
  barcodes?: Array<{ code: string }>;
  variantName?: string | null;
  group?: { id?: string; nama?: string | null; brand?: string | null } | null;
  kategori?: { id: string; nama: string } | null;
  aktif: boolean;
  stokCache: string | number;
  stokMinimum: string | number;
  satuanProduk?: Array<{ hargaJual: string | number; faktorKeDasar?: string | number }>;
  hargaNaik?: boolean;
  penyesuaianHarga?: boolean;
  isBaru?: boolean;
  isDiperbarui?: boolean;
}

export interface ToolbarFilters {
  q: string;
  kategori: string;
  tab: ProductTab;
  mode: ProductViewMode;
  page: number;
}

export interface ToolbarChipCounts {
  semua: number;
  penyesuaianHarga: number;
  baruUpdate: number;
  /** Produk nonaktif yang masih terpakai (bukan penghapusan permanen). */
  nonaktif: number;
  /** Kategori DB → jumlah produk aktif. Tidak bergantung tab/pencarian. */
  categories: Record<string, number>;
}

const TAB_VALUES: ProductTab[] = [
  "semua",
  "menipis",
  "habis",
  "tanpa-barcode",
  "tanpa-harga",
  "nonaktif",
];

/** Terima URL param (atau nilai lama) dan normalkan ke tab yang dikenal. */
export function parseToolbarTab(value?: string | null): ProductTab {
  const v = (value || "").trim().toLowerCase();
  if ((TAB_VALUES as string[]).includes(v)) return v as ProductTab;
  // Alih-alih memecah halaman lama, nilai lama dipetakan ke tab baru.
  if (v === "arsip") return "nonaktif";
  return "semua";
}

export function parseToolbarMode(value?: string | null): ProductViewMode {
  const v = (value || "").trim().toLowerCase();
  return v === "varian" || v === "flat" ? "varian" : "grouped";
}

function paramsGetter(params: URLSearchParams | Record<string, string | string[] | undefined>) {
  return (key: string): string | undefined => {
    if (params instanceof URLSearchParams) return params.get(key) ?? undefined;
    const value = params[key];
    return Array.isArray(value) ? value[0] : value;
  };
}

export function parseToolbarFilters(
  params: URLSearchParams | Record<string, string | string[] | undefined>
): ToolbarFilters {
  const get = paramsGetter(params);
  const rawPage = Number(get("page") || 1);
  return {
    q: (get("q") ?? "").trim(),
    kategori: get("kategori") || "",
    tab: parseToolbarTab(get("tab")),
    mode: parseToolbarMode(get("mode")),
    page: Number.isFinite(rawPage) && rawPage > 0 ? Math.floor(rawPage) : 1,
  };
}

function num(value: string | number | null | undefined): number {
  const n = Number(value ?? 0);
  return Number.isFinite(n) ? n : 0;
}

/** Harga eceran = harga satuan dengan faktor terkecil; 0 bila tidak ada. */
export function getRetailPrice(p: ToolbarProduct): number {
  const units = p.satuanProduk || [];
  if (!units.length) return 0;
  return num(units.reduce((prev, cur) =>
    num((cur as any).faktorKeDasar) <= num((prev as any).faktorKeDasar) ? cur : prev,
    units[0]
  )?.hargaJual);
}

export function hasBarcode(p: ToolbarProduct): boolean {
  return Boolean(p.barcode?.trim() || p.barcodes?.some((b) => b.code?.trim()));
}

export function hasPrice(p: ToolbarProduct): boolean {
  return (p.satuanProduk || []).some((s) => num(s.hargaJual) > 0);
}

/** Pencarian mencakup data induk maupun data varian (termasuk barcode tambahan). */
export function matchesToolbarSearch(p: ToolbarProduct, q: string): boolean {
  const needle = q.trim().toLowerCase();
  if (!needle) return true;
  const haystack = [
    p.nama,
    p.merek,
    p.sku,
    p.barcode,
    ...(p.barcodes || []).map((b) => b.code),
    p.variantName,
    p.group?.nama,
    p.group?.brand,
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();
  return haystack.includes(needle);
}

export function matchesToolbarChip(p: ToolbarProduct, kategori: string): boolean {
  if (!kategori) return true;
  if (kategori === CHIP_PENYESUAIAN_HARGA) return Boolean(p.penyesuaianHarga);
  if (kategori === CHIP_BARU_UPDATE) return Boolean(p.isBaru || p.isDiperbarui);
  return p.kategori?.id === kategori;
}

/**
 * Tab stok memakai stokMinimum milik produk (bukan angka tetap).
 * Tab selain "nonaktif" selalu mengecualikan produk nonaktif.
 */
export function matchesToolbarTab(p: ToolbarProduct, tab: ProductTab): boolean {
  // Produk yang dihapus permanen sengaja disamarkan dan tidak pernah ditampilkan.
  if (p.nama.startsWith("[Dihapus] ")) return false;
  if (tab === "nonaktif") return p.aktif === false;
  if (p.aktif === false) return false;

  const stok = num(p.stokCache);
  const min = num(p.stokMinimum);
  switch (tab) {
    case "menipis":
      return stok > 0 && stok < min;
    case "habis":
      return stok === 0;
    case "tanpa-barcode":
      return !hasBarcode(p);
    case "tanpa-harga":
      return !hasPrice(p);
    default:
      return true;
  }
}

export function filterToolbarProducts<T extends ToolbarProduct>(
  products: T[],
  filters: Pick<ToolbarFilters, "q" | "kategori" | "tab">
): T[] {
  return products.filter(
    (p) =>
      matchesToolbarTab(p, filters.tab) &&
      matchesToolbarChip(p, filters.kategori) &&
      matchesToolbarSearch(p, filters.q)
  );
}

/**
 * Hitungan chip selalu berasal dari seluruh produk aktif, tidak terpengaruh
 * tab/pencarian/mode. `categoryCounts` bisa diisi dari query agregat DB.
 */
export function buildToolbarChipCounts<T extends ToolbarProduct>(
  products: T[],
  categoryCounts?: Record<string, number>
): ToolbarChipCounts {
  const visible = products.filter((p) => !p.nama.startsWith("[Dihapus] "));
  const active = visible.filter((p) => p.aktif !== false);
  const categories: Record<string, number> = { ...(categoryCounts || {}) };
  if (!categoryCounts) {
    for (const p of active) {
      if (!p.kategori?.id) continue;
      categories[p.kategori.id] = (categories[p.kategori.id] || 0) + 1;
    }
  }
  return {
    semua: active.length,
    penyesuaianHarga: active.filter((p) => p.penyesuaianHarga).length,
    baruUpdate: active.filter((p) => p.isBaru || p.isDiperbarui).length,
    nonaktif: visible.filter((p) => p.aktif === false).length,
    categories,
  };
}

/** Jumlah baris yang benar-benar tampil di mode Dikelompokkan. */
export function countDisplayRows<T extends ToolbarProduct>(products: T[], mode: ProductViewMode): number {
  if (mode === "varian") return products.length;
  const groupIds = new Set<string>();
  for (const p of products) {
    if (p.group?.id) groupIds.add(p.group.id);
    else if ((p as any).groupId) groupIds.add((p as any).groupId);
    else groupIds.add(`standalone:${p.id}`);
  }
  return groupIds.size;
}
