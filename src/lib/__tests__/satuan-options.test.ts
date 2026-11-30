import { describe, expect, it } from "vitest";
import {
  SATUAN_DASAR,
  SATUAN_KEMASAN,
  SATUAN_KHUSUS,
  SATUAN_OPTIONS,
  SATUAN_PATTERNS,
  SATUAN_STOK_TUNGGAL,
  buildKonversiText,
  normalisasiSatuan,
  satuanBeliTerkait,
  toDropdownOptions,
  unitForProduct,
  validateKonversi,
} from "../satuan-options";

describe("Satuan options", () => {
  it("hanya memuat satuan yang umum dipakai warung", () => {
    expect(SATUAN_DASAR).toEqual(["Pcs", "Kg", "Gram", "Liter", "Ml"]);
    expect(SATUAN_KEMASAN).toContain("Renteng");
    expect(SATUAN_KEMASAN).toContain("Slop");
    expect(SATUAN_KHUSUS).toEqual(["Batang", "Strip", "Tablet", "Lembar"]);
    expect(SATUAN_OPTIONS.map((item) => item.value)).not.toContain("Meter");
    expect(SATUAN_OPTIONS.map((item) => item.value)).not.toContain("Porsi");
    expect(SATUAN_OPTIONS.map((item) => item.value)).not.toContain("Pasang");
  });

  it("menyediakan delapan pola dengan satuan stok sebagai satuan terkecil", () => {
    expect(SATUAN_PATTERNS.map((item) => item.label)).toEqual([
      "Satuan tunggal",
      "Dus → Pcs",
      "Karton → Pcs",
      "Renteng → Sachet",
      "Pack → Pcs",
      "Karung → Kg",
      "Slop → Bungkus",
      "Atur sendiri",
    ]);

    const dus = SATUAN_PATTERNS.find((item) => item.id === "dus-pcs");
    expect(dus).toMatchObject({ satuanStok: "Pcs", satuanBeli: "Dus", isi: 24 });

    const renteng = SATUAN_PATTERNS.find((item) => item.id === "renteng-sachet");
    expect(renteng).toMatchObject({ satuanStok: "Sachet", satuanBeli: "Renteng", isi: 10 });
  });

  it("mengelompokkan opsi dropdown dan menawarkan satuan beli yang relevan", () => {
    expect(SATUAN_STOK_TUNGGAL).toHaveLength(10);
    expect(toDropdownOptions(["Pcs", "Dus"]).map((item) => item.hint)).toEqual([
      "Satuan dasar",
      "Satuan kemasan",
    ]);
    expect(satuanBeliTerkait("Pcs")).toEqual(["Pcs", "Pack", "Dus", "Karton"]);
    expect(satuanBeliTerkait("Kg")).toEqual(["Kg", "Karung"]);
  });

  it("menukar satuan bila stok diisi satuan kemasan dan beli satuan dasar", () => {
    expect(normalisasiSatuan("Dus", "Pcs")).toEqual({ satuanStok: "Pcs", satuanBeli: "Dus" });
    expect(normalisasiSatuan("Pcs", "Dus")).toEqual({ satuanStok: "Pcs", satuanBeli: "Dus" });
    expect(normalisasiSatuan("Kg", "Karung")).toEqual({ satuanStok: "Kg", satuanBeli: "Karung" });
  });

  it("memakai ejaan lama pada data produk yang sudah tersimpan", () => {
    expect(unitForProduct("Renteng")).toBe("Renceng");
    expect(unitForProduct("Dus")).toBe("Dus");
  });
});

describe("Konversi satuan", () => {
  it("menolak jumlah konversi selain angka positif", () => {
    expect(validateKonversi(10)).toBe(true);
    expect(validateKonversi("40")).toBe(true);
    expect(validateKonversi(0)).toBe(false);
    expect(validateKonversi(-1)).toBe(false);
    expect(validateKonversi("")).toBe(false);
    expect(validateKonversi(null)).toBe(false);
    expect(validateKonversi("abc")).toBe(false);
  });

  it("membuat keterangan otomatis yang mudah dipahami", () => {
    expect(buildKonversiText({ satuanStok: "Pcs", satuanBeli: "Pcs", isi: 1 })).toBe(
      "Stok dihitung dan dibeli per Pcs."
    );
    expect(buildKonversiText({ satuanStok: "Pcs", satuanBeli: "Dus", isi: 24 })).toBe(
      "Stok disimpan dalam Pcs. Setiap pembelian 1 Dus akan menambah stok sesuai isi Dus."
    );
  });
});
