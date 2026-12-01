export type ProductFieldType = "text" | "select" | "barcode" | "boolean" | "currency" | "number";

export interface ProductFieldConfig {
  key: string;
  label: string;
  type: ProductFieldType;
  format?: "rupiah" | "decimal" | "sku" | "status";
  order: number;
  required: boolean;
  viewOnly?: boolean;
  validationHint?: string;
}

export interface ProductSectionConfig {
  id: "info" | "satuan" | "harga" | "stok";
  order: number;
  title: string;
  description: string;
  fields: ProductFieldConfig[];
}

export const PRODUCT_SECTIONS: ProductSectionConfig[] = [
  {
    id: "info",
    order: 1,
    title: "Informasi Produk",
    description: "Data dasar yang tampil di kasir dan struk belanja.",
    fields: [
      {
        key: "nama",
        label: "Nama Produk",
        type: "text",
        order: 1,
        required: true,
        validationHint: "Wajib diisi",
      },
      {
        key: "brand",
        label: "Merek",
        type: "text",
        order: 2,
        required: false,
      },
      {
        key: "kategoriId",
        label: "Kategori Produk",
        type: "select",
        order: 3,
        required: false,
      },
      {
        key: "barcode",
        label: "Barcode Produk",
        type: "barcode",
        order: 4,
        required: false,
        validationHint: "6–14 digit angka (opsional)",
      },
      {
        key: "sku",
        label: "Kode Produk (SKU)",
        type: "text",
        format: "sku",
        order: 5,
        required: false,
      },
      {
        key: "aktif",
        label: "Status Produk",
        type: "boolean",
        format: "status",
        order: 6,
        required: false,
      },
    ],
  },
  {
    id: "satuan",
    order: 2,
    title: "Pengaturan Satuan",
    description: "Satuan stok, satuan beli, dan satuan jual di kasir.",
    fields: [
      {
        key: "satuanDasar",
        label: "Satuan Dasar",
        type: "text",
        order: 1,
        required: true,
      },
    ],
  },
  {
    id: "harga",
    order: 3,
    title: "Pengaturan Harga",
    description: "Harga jual dan harga beli per satuan.",
    fields: [
      {
        key: "hargaJual",
        label: "Harga Jual",
        type: "currency",
        format: "rupiah",
        order: 1,
        required: false,
      },
      {
        key: "hargaBeli",
        label: "Harga Beli",
        type: "currency",
        format: "rupiah",
        order: 2,
        required: false,
      },
    ],
  },
  {
    id: "stok",
    order: 4,
    title: "Pengaturan Stok",
    description: "Batas minimum untuk peringatan stok menipis.",
    fields: [
      {
        key: "stokCache",
        label: "Stok Saat Ini",
        type: "number",
        format: "decimal",
        order: 1,
        required: false,
        viewOnly: true,
      },
      {
        key: "stokMinimum",
        label: "Jumlah Stok Minimum",
        type: "number",
        format: "decimal",
        order: 2,
        required: false,
      },
    ],
  },
];
