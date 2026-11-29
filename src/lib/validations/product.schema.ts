import { z } from "zod";

export const categorySchema = z.object({
  nama: z.string().min(2, "Nama kategori minimal 2 karakter").max(50),
});

export const satuanProdukSchema = z.object({
  id: z.string().optional(),
  namaSatuan: z.string().min(1, "Nama satuan wajib diisi"), // misal: "kg", "karung 25kg", "dus"
  faktorKeDasar: z.number().positive("Faktor konversi harus lebih dari 0"), // misal: 25 untuk karung 25kg
  hargaJual: z
    .number()
    .int()
    .nonnegative("Harga jual tidak boleh negatif")
    .default(0), // harga boleh kosong saat tambah barang; disimpan sebagai 0 (belum ada harga)
  hargaBeli: z.number().int().nonnegative("Harga beli tidak boleh negatif").optional(),
  isDefault: z.boolean().default(false),
  isDefaultBeli: z.boolean().default(false),
});

export const createProductSchema = z.object({
  sku: z.string().trim().max(50, "SKU maksimal 50 karakter").nullable().optional(),
  nama: z.string().min(2, "Nama produk minimal 2 karakter"),
  merek: z.string().trim().max(80, "Merek maksimal 80 karakter").nullable().optional(),
  kategoriId: z.string().nullable().optional(),
  groupId: z.string().nullable().optional(),
  variantName: z.string().nullable().optional(),
  barcode: z.string().nullable().optional(),
  satuanDasar: z.string().min(1, "Satuan dasar wajib diisi"), // misal: "kg", "pcs", "butir"
  stokMinimum: z.number().nonnegative("Stok minimum tidak boleh negatif").default(0),
  stokKosong: z.number().nonnegative("Stok kosong tidak boleh negatif").optional(),
  isRefill: z.boolean().optional(),
  aktif: z.boolean().default(true),
  satuanList: z.array(satuanProdukSchema).min(1, "Minimal harus ada satu satuan"),
});

export const updateProductSchema = z.object({
  sku: z.string().trim().max(50, "SKU maksimal 50 karakter").nullable().optional(),
  nama: z.string().min(2, "Nama produk minimal 2 karakter").optional(),
  merek: z.string().trim().max(80, "Merek maksimal 80 karakter").nullable().optional(),
  kategoriId: z.string().nullable().optional(),
  groupId: z.string().nullable().optional(),
  variantName: z.string().nullable().optional(),
  barcode: z.string().nullable().optional(),
  satuanDasar: z.string().min(1, "Satuan dasar wajib diisi").optional(),
  stokMinimum: z.number().nonnegative("Stok minimum tidak boleh negatif").optional(),
  stokKosong: z.number().nonnegative("Stok kosong tidak boleh negatif").optional(),
  isRefill: z.boolean().optional(),
  aktif: z.boolean().optional(),
  satuanList: z.array(satuanProdukSchema).min(1, "Minimal harus ada satu satuan dan harga").optional(),
});

