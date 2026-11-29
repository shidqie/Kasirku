import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import {
  DELETED_PRODUCT_PREFIX,
  isPermanentlyDeletedProduct,
} from "./product.service";

/** Data yang tidak boleh berubah sama sekali saat reset data master. */
const PROTECTED_KEYS = [
  "kasbonMutasi",
  "kasbonPembayaran",
  "transaksi",
  "member",
] as const;

type ProtectedKey = (typeof PROTECTED_KEYS)[number];

export interface MasterDataCounts {
  produk: number;
  satuanProduk: number;
  kategori: number;
  productGroup: number;
  promoRule: number;
  kasbonMutasi: number;
  kasbonPembayaran: number;
  transaksi: number;
  member: number;
}

export interface ResetMasterDataResult {
  sebelum: MasterDataCounts;
  sesudah: MasterDataCounts;
  produkDihapus: number;
  produkDiarsipkan: number;
  diproteksi: Pick<MasterDataCounts, ProtectedKey>;
}

type CountClient = Prisma.TransactionClient | typeof prisma;

async function countMasterData(client: CountClient): Promise<MasterDataCounts> {
  const [
    produk,
    satuanProduk,
    kategori,
    productGroup,
    promoRule,
    kasbonMutasi,
    kasbonPembayaran,
    transaksi,
    member,
  ] = await Promise.all([
    client.produk.count(),
    client.satuanProduk.count(),
    client.kategori.count(),
    client.productGroup.count(),
    client.promoRule.count(),
    client.kasbonMutasi.count(),
    client.kasbonPembayaran.count(),
    client.transaksi.count(),
    client.member.count(),
  ]);

  return {
    produk,
    satuanProduk,
    kategori,
    productGroup,
    promoRule,
    kasbonMutasi,
    kasbonPembayaran,
    transaksi,
    member,
  };
}

export function getMasterDataCounts(): Promise<MasterDataCounts> {
  return countMasterData(prisma);
}

function pickProtected(counts: MasterDataCounts): Pick<MasterDataCounts, ProtectedKey> {
  return {
    kasbonMutasi: counts.kasbonMutasi,
    kasbonPembayaran: counts.kasbonPembayaran,
    transaksi: counts.transaksi,
    member: counts.member,
  };
}

function chunk<T>(items: T[], size: number): T[][] {
  const result: T[][] = [];
  for (let i = 0; i < items.length; i += size) {
    result.push(items.slice(i, i + size));
  }
  return result;
}

/**
 * Kosongkan data master (produk & harga, satuan & konversi, kategori, grup produk,
 * dan aturan promo). Transaksi, stok, member, dan piutang sengaja tidak disentuh.
 *
 * Produk yang sudah dipakai transaksi/stok tidak bisa dihapus karena FK bersifat
 * restrict. Barisnya tetap disimpan dengan identitas tersembunyi agar laporan lama
 * tetap bisa dibaca, tetapi tidak muncul lagi di daftar/arsip produk.
 */
export async function resetMasterData(): Promise<ResetMasterDataResult> {
  return prisma.$transaction(
    async (tx) => {
      const sebelum = await countMasterData(tx);

      const [products, mutasi, barangMasuk, opname, transaksiItem] = await Promise.all([
        tx.produk.findMany({ select: { id: true, nama: true } }),
        tx.stokMutasi.findMany({ select: { produkId: true }, distinct: ["produkId"] }),
        tx.barangMasukItem.findMany({ select: { produkId: true }, distinct: ["produkId"] }),
        tx.stokOpnameItem.findMany({ select: { produkId: true }, distinct: ["produkId"] }),
        tx.transaksiItem.findMany({ select: { produkId: true }, distinct: ["produkId"] }),
      ]);

      const historyIds = new Set<string>(
        [...mutasi, ...barangMasuk, ...opname, ...transaksiItem].map((row) => row.produkId)
      );

      // Hapus promo lebih dulu karena punya FK ke produk & kategori.
      await tx.promoRule.deleteMany({});

      // Lepaskan relasi kategori/grup sebelum keduanya dihapus.
      await tx.produk.updateMany({ data: { kategoriId: null, groupId: null } });
      await tx.productGroup.updateMany({ data: { kategoriId: null } });

      // Barcode ikut dihapus; SKU/barcode lama jadi bisa dipakai ulang.
      await tx.productBarcode.deleteMany({});

      const deletableIds = products
        .filter((product) => !historyIds.has(product.id))
        .map((product) => product.id);

      for (const ids of chunk(deletableIds, 250)) {
        await tx.produk.deleteMany({ where: { id: { in: ids } } });
      }

      // Produk berhistori disembunyikan, bukan dihapus, supaya laporan lama utuh.
      const archivedIds: string[] = [];
      for (const product of products) {
        if (!historyIds.has(product.id)) continue;
        archivedIds.push(product.id);
        await tx.produk.update({
          where: { id: product.id },
          data: {
            aktif: false,
            nama: isPermanentlyDeletedProduct(product.nama)
              ? product.nama
              : `${DELETED_PRODUCT_PREFIX}${product.nama}`,
            sku: null,
            barcode: null,
            merek: null,
            variantName: null,
            kategoriId: null,
            groupId: null,
            stokMinimum: 0,
            stokCache: 0,
            stokKosong: 0,
            isRefill: false,
          },
        });
      }

      // Semua harga/satuan ikut dihapus, termasuk milik produk berhistori.
      await tx.satuanProduk.deleteMany({});
      await tx.kategori.deleteMany({});
      await tx.productGroup.deleteMany({});

      const sesudah = await countMasterData(tx);

      // Pengaman terakhir: jika data piutang/transaksi berubah, rollback semuanya.
      const protectedSebelum = pickProtected(sebelum);
      const protectedSesudah = pickProtected(sesudah);
      for (const key of PROTECTED_KEYS) {
        if (protectedSebelum[key] !== protectedSesudah[key]) {
          throw new Error(`Reset dibatalkan karena data ${key} berubah saat proses berjalan`);
        }
      }

      return {
        sebelum,
        sesudah,
        produkDihapus: deletableIds.length,
        produkDiarsipkan: archivedIds.length,
        diproteksi: protectedSesudah,
      };
    },
    { maxWait: 10_000, timeout: 120_000 }
  );
}
