import { beforeEach, describe, expect, it, vi } from "vitest";
import { Prisma } from "@prisma/client";

vi.mock("@/lib/db", () => ({
  prisma: {
    transaksi: { findUnique: vi.fn() },
    produk: { findMany: vi.fn() },
    promoRule: { findMany: vi.fn() },
    $transaction: vi.fn(),
  },
}));

vi.mock("@/services/settings.service", () => ({
  getSettings: vi.fn(),
}));

vi.mock("@/services/activity-log.service", () => ({
  logActivity: vi.fn(),
}));

vi.mock("@/services/pin.service", () => ({
  verifyOwnerPin: vi.fn(),
}));

import { prisma } from "@/lib/db";
import { getSettings } from "@/services/settings.service";
import { checkout } from "@/services/transaction.service";

type MockFn = ReturnType<typeof vi.fn>;

const db = prisma as unknown as {
  transaksi: { findUnique: MockFn };
  produk: { findMany: MockFn };
  promoRule: { findMany: MockFn };
  $transaction: MockFn;
};

function makeTx(intent: unknown) {
  return {
    receiptSequence: { upsert: vi.fn().mockResolvedValue({ counter: 1 }) },
    transaksi: {
      create: vi.fn().mockImplementation(({ data }: { data: Record<string, unknown> }) => ({
        id: "trx-1",
        nomorStruk: "TR-20261203-0001",
        ...data,
      })),
      findUnique: vi.fn().mockResolvedValue({ id: "trx-1" }),
    },
    transaksiItem: { createMany: vi.fn(), create: vi.fn() },
    pembayaran: { create: vi.fn() },
    stokMutasi: { create: vi.fn() },
    produk: { update: vi.fn(), findUnique: vi.fn() },
    kasbonMutasi: { create: vi.fn() },
    member: { update: vi.fn() },
    qrisIntent: {
      findUnique: vi.fn().mockResolvedValue(intent),
      updateMany: vi.fn().mockResolvedValue({ count: 1 }),
    },
  };
}

function baseCheckout(qrisIntentId?: string) {
  return {
    idempotencyKey: `test-${Math.random()}`,
    items: [{ produkId: "p1", satuanProdukId: "s1", qty: 1 }],
    diskon: 0,
    metodePembayaran: "TRANSFER" as const,
    qrisIntentId,
  };
}

describe("transaction.service + QRIS intent", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    db.transaksi.findUnique.mockResolvedValue(null);
    db.produk.findMany.mockResolvedValue([
      {
        id: "p1",
        nama: "Produk Uji",
        aktif: true,
        kategoriId: null,
        stokCache: 100,
        satuanDasar: "pcs",
        satuanProduk: [
          {
            id: "s1",
            namaSatuan: "pcs",
            faktorKeDasar: new Prisma.Decimal(1),
            hargaJual: 10000,
            hargaBeli: 8000,
          },
        ],
      },
    ]);
    db.promoRule.findMany.mockResolvedValue([]);
    vi.mocked(getSettings).mockResolvedValue({
      batasDiskonStaff: 0,
      bolehJualStokNol: true,
      pembulatan: "BULAT_0",
    } as Awaited<ReturnType<typeof getSettings>>);
  });

  it("menolak intent yang belum lunas", async () => {
    const tx = makeTx({ status: "PENDING", transaksiId: null, baseTotal: 10000, offset: 0 });
    db.$transaction.mockImplementation(async (fn: (t: unknown) => unknown) => fn(tx));

    await expect(checkout(baseCheckout("11111111-1111-4111-8111-111111111111"), {
      id: "k1",
      role: "OWNER",
    })).rejects.toThrow("INTENT_INVALID");
    expect(tx.transaksi.create).not.toHaveBeenCalled();
  });

  it("menolak intent yang sudah dipakai transaksi lain", async () => {
    const tx = makeTx({ status: "PAID", transaksiId: "trx-lain", baseTotal: 10000, offset: 0 });
    db.$transaction.mockImplementation(async (fn: (t: unknown) => unknown) => fn(tx));

    await expect(checkout(baseCheckout("22222222-2222-4222-8222-222222222222"), {
      id: "k1",
      role: "OWNER",
    })).rejects.toThrow("INTENT_INVALID");
    expect(tx.transaksi.create).not.toHaveBeenCalled();
  });

  it("menolak jika baseTotal intent beda dengan total hitungan server", async () => {
    const tx = makeTx({ status: "PAID", transaksiId: null, baseTotal: 9000, offset: 0 });
    db.$transaction.mockImplementation(async (fn: (t: unknown) => unknown) => fn(tx));

    await expect(checkout(baseCheckout("33333333-3333-4333-8333-333333333333"), {
      id: "k1",
      role: "OWNER",
    })).rejects.toThrow("INTENT_INVALID");
    expect(tx.transaksi.create).not.toHaveBeenCalled();
  });

  it("memasukkan offset intent ke total dan pembulatan", async () => {
    const tx = makeTx({ status: "PAID", transaksiId: null, baseTotal: 10000, offset: 5 });
    db.$transaction.mockImplementation(async (fn: (t: unknown) => unknown) => fn(tx));

    await checkout(baseCheckout("44444444-4444-4444-8444-444444444444"), {
      id: "k1",
      role: "OWNER",
    });

    expect(tx.transaksi.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ total: 10005, pembulatan: 5 }),
      })
    );
    expect(tx.pembayaran.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ jumlah: 10005, metode: "TRANSFER" }),
      })
    );
    expect(tx.qrisIntent.updateMany).toHaveBeenCalledWith({
      where: {
        id: "44444444-4444-4444-8444-444444444444",
        status: "PAID",
        transaksiId: null,
      },
      data: { transaksiId: "trx-1" },
    });
  });
});
