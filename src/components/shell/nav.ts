import type { LucideIcon } from "lucide-react";
import { House, History, Users, Ellipsis } from "lucide-react";

export type PageId =
  | "beranda"
  | "harga"
  | "riwayat"
  | "piutang"
  | "lainnya"
  | "produk"
  | "pos"
  | "pelanggan"
  | "teratas"
  | "satuan"
  | "kategori"
  | "promo"
  | "stok"
  | "opname"
  | "masuk"
  | "suara";

export const PAGE_TITLES: Record<PageId, string> = {
  beranda: "Beranda",
  harga: "Perubahan Harga",
  riwayat: "Riwayat",
  piutang: "Piutang",
  lainnya: "Lainnya",
  produk: "Produk & Harga",
  pos: "POS Kasir",
  pelanggan: "Daftar Pelanggan",
  teratas: "Pelanggan Teratas",
  satuan: "Satuan & Konversi",
  kategori: "Kategori Produk",
  promo: "Aturan Promo",
  stok: "Manajemen Stok",
  opname: "Stok Opname",
  masuk: "Barang Masuk",
  suara: "Pengaturan Suara",
};

/** Halaman anak yang tetap menyalakan tab "Lainnya" di bottom nav. */
export const LAINNYA_PAGES: PageId[] = [
  "harga",
  "produk",
  "pos",
  "pelanggan",
  "teratas",
  "satuan",
  "kategori",
  "stok",
  "opname",
  "masuk",
  "promo",
];

/** Halaman yang mengelola layout full-bleed sendiri (tanpa padding dari shell). */
export const FULL_BLEED_PATHS = new Set<string>([
  "/kasir/dashboard",
  "/lainnya",
  "/harga",
  "/transaksi",
  "/member",
  "/owner/produk",
  "/kasir",
  "/pelanggan",
  "/pelanggan/teratas",
  "/owner/satuan",
  "/owner/kategori",
  "/owner/promo",
  "/stok/perlu-belanja",
  "/stok/opname",
  "/stok/barang-masuk",
  "/pengaturan",
]);

export function pageFromPath(pathname: string): PageId | null {
  if (pathname === "/kasir/dashboard" || pathname === "/") return "beranda";
  if (pathname === "/harga") return "harga";
  if (pathname === "/transaksi") return "riwayat";
  if (pathname === "/member" || pathname.startsWith("/member/")) return "piutang";
  if (pathname === "/lainnya") return "lainnya";
  if (pathname === "/owner/produk") return "produk";
  if (pathname === "/kasir") return "pos";
  if (pathname === "/pelanggan") return "pelanggan";
  if (pathname === "/pelanggan/teratas") return "teratas";
  if (pathname === "/owner/satuan") return "satuan";
  if (pathname === "/owner/kategori") return "kategori";
  if (pathname === "/owner/promo") return "promo";
  if (pathname === "/stok/perlu-belanja") return "stok";
  if (pathname === "/stok/opname") return "opname";
  if (pathname === "/stok/barang-masuk") return "masuk";
  if (pathname === "/pengaturan") return "suara";
  return null;
}

export interface NavSlot {
  id: "beranda" | "riwayat" | "piutang" | "lainnya";
  label: string;
  href: string;
  icon: LucideIcon;
}

export const NAV_SLOTS: NavSlot[] = [
  { id: "beranda", label: "Beranda", href: "/kasir/dashboard", icon: House },
  { id: "riwayat", label: "Riwayat", href: "/transaksi", icon: History },
  { id: "piutang", label: "Piutang", href: "/member", icon: Users },
  { id: "lainnya", label: "Lainnya", href: "/lainnya", icon: Ellipsis },
];
