import { describe, expect, it } from "vitest";
import {
  buildProductsCsv,
  PRODUCT_EXPORT_HEADERS,
} from "../product-export";

const sample = [
  {
    nama: "Indomie Goreng",
    group: null,
    variantName: null,
    kategori: { nama: "Makanan" },
    barcode: null,
    satuanDasar: "pcs",
    stokCache: 12,
    stokMinimum: 4,
    satuanProduk: [
      { namaSatuan: "pcs", faktorKeDasar: 1, hargaJual: 0, hargaBeli: 0 },
      { namaSatuan: "dus", faktorKeDasar: 40, hargaJual: 120000, hargaBeli: 100000 },
    ],
  },
];

describe("Export Data Barang", () => {
  it("memakai header yang sama dengan template import", () => {
    expect(buildProductsCsv([])).toBe(PRODUCT_EXPORT_HEADERS.map((h) => `"${h}"`).join(","));
  });

  it("menuliskan satu baris per satuan dan barcode/harga kosong tetap aman", () => {
    const csv = buildProductsCsv(sample, true);
    const lines = csv.split("\n");
    expect(lines).toHaveLength(3);
    expect(lines[1]).toContain('"Indomie Goreng"');
    expect(lines[1]).toContain('""');
    expect(lines[2]).toContain('"dus"');
    expect(lines[2]).toContain('"120000"');
  });

  it("menyembunyikan harga beli bila tidak diizinkan", () => {
    const csv = buildProductsCsv(sample, false);
    const dusRow = csv.split("\n")[2];
    expect(dusRow).not.toContain('"100000"');
  });
});
