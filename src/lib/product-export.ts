/**
 * Export data barang ke CSV yang kompatibel dengan Import Data (.csv).
 * Satu baris = satu satuan produk, sehingga multi-satuan ikut terekspor.
 */

export interface ExportableProduct {
  nama: string;
  group?: { nama: string } | null;
  variantName?: string | null;
  kategori?: { nama: string } | null;
  barcode?: string | null;
  satuanDasar: string;
  stokCache: string | number;
  stokMinimum: string | number;
  satuanProduk: {
    namaSatuan: string;
    faktorKeDasar: string | number;
    hargaJual: number;
    hargaBeli?: number;
  }[];
}

/** Header ini persis dikenali oleh parser ImportProdukModal. */
export const PRODUCT_EXPORT_HEADERS = [
  "Nama Produk",
  "group_name",
  "variant_name",
  "Kategori",
  "Barcode",
  "Satuan",
  "Isi",
  "Harga Beli",
  "Harga Jual",
  "Stok",
  "Stok Minimum",
] as const;

function escapeCsv(value: string | number): string {
  return `"${String(value ?? "").replace(/"/g, '""')}"`;
}

export function buildProductsCsv(
  products: ExportableProduct[],
  includeHargaBeli = false
): string {
  const rows: (string | number)[][] = [[...PRODUCT_EXPORT_HEADERS]];

  for (const p of products) {
    const units = p.satuanProduk?.length
      ? p.satuanProduk
      : [
          {
            namaSatuan: p.satuanDasar || "pcs",
            faktorKeDasar: 1,
            hargaJual: 0,
            hargaBeli: 0,
          },
        ];

    for (const u of units) {
      rows.push([
        p.nama,
        p.group?.nama || "",
        p.variantName || "",
        p.kategori?.nama || "",
        p.barcode || "",
        u.namaSatuan || p.satuanDasar || "pcs",
        Number(u.faktorKeDasar) || 1,
        includeHargaBeli ? String(u.hargaBeli ?? 0) : "",
        String(u.hargaJual ?? 0),
        String(Number(p.stokCache) || 0),
        String(Number(p.stokMinimum) || 0),
      ]);
    }
  }

  return rows.map((row) => row.map(escapeCsv).join(",")).join("\n");
}

export function downloadProductsCsv(
  products: ExportableProduct[],
  includeHargaBeli = false
): void {
  const csv = buildProductsCsv(products, includeHargaBeli);
  // BOM membuat Excel membaca UTF-8 dengan benar (nama produk beraksara).
  const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `data-barang-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}
