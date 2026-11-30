import { describe, expect, it } from "vitest";
import {
  buildToolbarChipCounts,
  CHIP_BARU_UPDATE,
  CHIP_PENYESUAIAN_HARGA,
  countDisplayRows,
  filterToolbarProducts,
  hasBarcode,
  hasPrice,
  matchesToolbarSearch,
  parseToolbarFilters,
  type ToolbarProduct,
} from "../product-toolbar";

function product(overrides: Partial<ToolbarProduct> = {}): ToolbarProduct {
  return {
    id: "p1",
    nama: "Beras 5kg",
    merek: "Tani",
    sku: "PRD-BER-001",
    barcode: "8991000000001",
    barcodes: [],
    variantName: null,
    group: null,
    kategori: { id: "kat-beras", nama: "Beras & Bahan Pokok" },
    aktif: true,
    stokCache: 5,
    stokMinimum: 10,
    satuanProduk: [{ hargaJual: 68000, faktorKeDasar: 1 }],
    ...overrides,
  };
}

describe("parseToolbarFilters", () => {
  it("membaca parameter URL dan memakai nilai default yang aman", () => {
    expect(
      parseToolbarFilters(
        new URLSearchParams("q=indomie&kategori=kat-mie&tab=habis&mode=varian&page=3")
      )
    ).toEqual({
      q: "indomie",
      kategori: "kat-mie",
      tab: "habis",
      mode: "varian",
      page: 3,
    });

    expect(parseToolbarFilters(new URLSearchParams("tab=arsip&mode=flat&page=-2"))).toEqual({
      q: "",
      kategori: "",
      tab: "nonaktif",
      mode: "varian",
      page: 1,
    });
  });
});

describe("tab stok", () => {
  it("menipis hanya untuk stok > 0 dan lebih kecil dari stokMinimum produk", () => {
    const filters = { q: "", kategori: "", tab: "menipis" as const };
    expect(filterToolbarProducts([product({ stokCache: 5, stokMinimum: 10 })], filters)).toHaveLength(1);
    expect(filterToolbarProducts([product({ stokCache: 10, stokMinimum: 10 })], filters)).toHaveLength(0);
    expect(filterToolbarProducts([product({ stokCache: 0, stokMinimum: 10 })], filters)).toHaveLength(0);
    // StokMinimum 0 tidak boleh menganggap semua produk menipis.
    expect(filterToolbarProducts([product({ stokCache: 5, stokMinimum: 0 })], filters)).toHaveLength(0);
  });

  it("habis berdasarkan stok = 0", () => {
    const filters = { q: "", kategori: "", tab: "habis" as const };
    expect(filterToolbarProducts([product({ stokCache: 0 })], filters)).toHaveLength(1);
    expect(filterToolbarProducts([product({ stokCache: 1 })], filters)).toHaveLength(0);
  });

  it("tanpa harga memakai harga eceran 0 atau kosong", () => {
    const filters = { q: "", kategori: "", tab: "tanpa-harga" as const };
    expect(hasPrice(product({ satuanProduk: [{ hargaJual: 0 }] }))).toBe(false);
    expect(hasPrice(product({ satuanProduk: [] }))).toBe(false);
    expect(filterToolbarProducts([product({ satuanProduk: [] })], filters)).toHaveLength(1);
    expect(
      filterToolbarProducts([product({ satuanProduk: [{ hargaJual: 12000 }] })], filters)
    ).toHaveLength(0);
  });

  it("tanpa barcode mencakup barcode tambahan varian", () => {
    const filters = { q: "", kategori: "", tab: "tanpa-barcode" as const };
    expect(hasBarcode(product({ barcode: "", barcodes: [{ code: "8991" }] }))).toBe(true);
    expect(filterToolbarProducts([product({ barcode: null, barcodes: [] })], filters)).toHaveLength(1);
    expect(
      filterToolbarProducts([product({ barcode: null, barcodes: [{ code: "8991" }] })], filters)
    ).toHaveLength(0);
  });

  it("nonaktif hanya menampilkan produk nonaktif dan tidak pernah menampilkan produk dihapus permanen", () => {
    const nonaktif = { q: "", kategori: "", tab: "nonaktif" as const };
    const semua = { q: "", kategori: "", tab: "semua" as const };
    const inactive = product({ aktif: false });
    const deleted = product({
      aktif: false,
      nama: "[Dihapus] Beras 5kg",
      barcode: null,
      sku: null,
    });

    expect(filterToolbarProducts([inactive, deleted, product()], nonaktif)).toEqual([inactive]);
    expect(filterToolbarProducts([inactive, deleted], semua)).toHaveLength(0);
  });
});

describe("pencarian dan chip", () => {
  it("barcode varian dan nama grup ikut cocok", () => {
    const varian = product({
      nama: "Djarum Black Mactha",
      variantName: "Mactha",
      barcode: null,
      barcodes: [{ code: "8991906106250" }],
      group: { id: "grp-1", nama: "DJarum", brand: "Djarum" },
    });
    expect(matchesToolbarSearch(varian, "899190610625")).toBe(true);
    expect(matchesToolbarSearch(varian, "DJarum")).toBe(true);
    expect(matchesToolbarSearch(varian, "mactha")).toBe(true);
    expect(matchesToolbarSearch(varian, "tidak-ada")).toBe(false);
  });

  it("semua filter digabung dengan AND", () => {
    const items = [
      product({ id: "a", kategori: { id: "kat-a", nama: "A" }, stokCache: 2, stokMinimum: 5 }),
      product({ id: "b", kategori: { id: "kat-a", nama: "A" }, stokCache: 20, stokMinimum: 5 }),
      product({ id: "c", kategori: { id: "kat-b", nama: "B" }, stokCache: 2, stokMinimum: 5 }),
    ];
    const result = filterToolbarProducts(items, {
      q: "beras",
      kategori: "kat-a",
      tab: "menipis",
    });
    expect(result.map((p) => p.id)).toEqual(["a"]);
  });

  it("chip penyesuaian harga dan baru/update memakai flag server", () => {
    const adjusted = product({ id: "a", penyesuaianHarga: true });
    const fresh = product({ id: "b", isBaru: true });
    const plain = product({ id: "c" });

    expect(
      filterToolbarProducts([adjusted, fresh, plain], {
        q: "",
        kategori: CHIP_PENYESUAIAN_HARGA,
        tab: "semua",
      }).map((p) => p.id)
    ).toEqual(["a"]);
    expect(
      filterToolbarProducts([adjusted, fresh, plain], {
        q: "",
        kategori: CHIP_BARU_UPDATE,
        tab: "semua",
      }).map((p) => p.id)
    ).toEqual(["b"]);
  });
});

describe("buildToolbarChipCounts", () => {
  it("menghitung dari produk aktif, bukan tab/pencarian, dan memakai agregat kategori bila diberikan", () => {
    const products = [
      product({ id: "a", kategori: { id: "kat-a", nama: "A" }, penyesuaianHarga: true }),
      product({ id: "b", kategori: { id: "kat-b", nama: "B" }, isBaru: true }),
      product({ id: "c", kategori: { id: "kat-a", nama: "A" } }),
      product({ id: "d", aktif: false, kategori: { id: "kat-a", nama: "A" } }),
      product({ id: "e", aktif: false, nama: "[Dihapus] Beras 5kg" }),
    ];

    const counts = buildToolbarChipCounts(products, { "kat-a": 2, "kat-b": 1 });
    expect(counts).toEqual({
      semua: 3,
      penyesuaianHarga: 1,
      baruUpdate: 1,
      nonaktif: 1,
      categories: { "kat-a": 2, "kat-b": 1 },
    });

    // Tanpa agregat, jumlah kategori tetap dihitung dari produk aktif.
    expect(buildToolbarChipCounts(products).categories).toEqual({ "kat-a": 2, "kat-b": 1 });
  });
});

describe("countDisplayRows", () => {
  it("mode per varian menghitung setiap baris, mode dikelompokkan menghitung grup", () => {
    const items = [
      product({ id: "a", group: { id: "grp-1", nama: "G" }, groupId: "grp-1" }),
      product({ id: "b", group: { id: "grp-1", nama: "G" }, groupId: "grp-1" }),
      product({ id: "c" }),
    ];
    expect(countDisplayRows(items, "varian")).toBe(3);
    expect(countDisplayRows(items, "grouped")).toBe(2);
  });
});
