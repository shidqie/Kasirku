/**
 * Tes integrasi: butuh Postgres UJI (bukan produksi) dengan migration + partial unique index sudah diterapkan.
 *   TEST_DATABASE_URL="postgresql://...test..." npx vitest run tests/qris-auto/webhook-core.integration.test.ts
 * Dilewati otomatis jika TEST_DATABASE_URL tidak diset. Tes ini MENGHAPUS data tabel QRIS.
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { PrismaClient } from "@prisma/client";
import { recordIncomingPayment, type PaymentInput } from "../../src/lib/qris-auto/webhook-core";

const url = process.env.TEST_DATABASE_URL;

describe.skipIf(!url)("recordIncomingPayment (Postgres uji)", () => {
  let db: PrismaClient;
  const DEV = "test-device-0001";
  const TEXT = "Pembayaran QRIS Rp50.000 berhasil diterima";

  beforeAll(async () => {
    if (!/test/i.test(url!)) throw new Error("TEST_DATABASE_URL harus mengandung kata 'test' (pengaman)");
    db = new PrismaClient({ datasourceUrl: url });
    await db.perangkatNotif.upsert({
      where: { id: DEV },
      update: {},
      create: { id: DEV, nama: "uji", secretEnc: "x", paketDiizinkan: ["com.test.merchant"] },
    });
  });
  beforeEach(async () => {
    await db.qrisIntent.deleteMany();
    await db.notifPembayaran.deleteMany();
  });
  afterAll(async () => {
    await db.qrisIntent.deleteMany();
    await db.notifPembayaran.deleteMany();
    await db.perangkatNotif.deleteMany({ where: { id: DEV } });
    await db.$disconnect();
  });

  const notif = (over: Partial<PaymentInput> = {}): PaymentInput => ({
    perangkatId: DEV,
    paket: "com.test.merchant",
    text: TEXT,
    postTime: Date.now(),
    ...over,
  });
  const mkIntent = (amount: number, over: Record<string, unknown> = {}) =>
    db.qrisIntent.create({
      data: {
        kasirId: "k1",
        baseTotal: amount,
        offset: 0,
        amount,
        expiresAt: new Date(Date.now() + 10 * 60_000),
        ...over,
      },
    });

  it("MATCHED: melunasi intent PENDING dengan nominal sama", async () => {
    const i = await mkIntent(50000);
    expect((await recordIncomingPayment(db, notif())).result).toBe("MATCHED");
    expect((await db.qrisIntent.findUniqueOrThrow({ where: { id: i.id } })).status).toBe("PAID");
  });

  it("DUPLICATE: notifikasi yang sama dua kali tidak melunasi dua kali", async () => {
    await mkIntent(50000);
    const n = notif();
    expect((await recordIncomingPayment(db, n)).result).toBe("MATCHED");
    expect((await recordIncomingPayment(db, n)).result).toBe("DUPLICATE");
    expect(await db.notifPembayaran.count()).toBe(1);
  });

  it("UNMATCHED: nominal tidak cocok dengan intent mana pun", async () => {
    await mkIntent(75000);
    expect((await recordIncomingPayment(db, notif())).result).toBe("UNMATCHED");
  });

  it("LATE: intent sudah kedaluwarsa -> tidak dilunasi, masuk review", async () => {
    const i = await mkIntent(50000, { expiresAt: new Date(Date.now() - 5 * 60_000) });
    expect((await recordIncomingPayment(db, notif())).result).toBe("LATE");
    expect((await db.qrisIntent.findUniqueOrThrow({ where: { id: i.id } })).status).not.toBe("PAID");
  });

  it("notifikasi basi (postTime jauh sebelum intent dibuat) tidak melunasi intent baru", async () => {
    await mkIntent(50000);
    const r = await recordIncomingPayment(db, notif({ postTime: Date.now() - 10 * 60_000 }));
    expect(r.result).toBe("UNMATCHED");
  });

  it("race: dua notifikasi bersamaan untuk satu intent -> tepat satu MATCHED", async () => {
    await mkIntent(50000);
    const t = Date.now();
    const rs = await Promise.all([
      recordIncomingPayment(db, notif({ postTime: t })),
      recordIncomingPayment(db, notif({ postTime: t + 1 })),
    ]);
    expect(rs.filter((r) => r.result === "MATCHED")).toHaveLength(1);
    expect(rs.filter((r) => r.result === "UNMATCHED")).toHaveLength(1);
  });

  it("partial unique index: dua intent PENDING bernominal sama ditolak database", async () => {
    await mkIntent(50000);
    await expect(mkIntent(50000)).rejects.toThrow();
  });

  it("UNPARSED: terlihat pembayaran tapi nominal ambigu -> review manual", async () => {
    await mkIntent(50000);
    const r = await recordIncomingPayment(db, notif({ text: "Pembayaran Rp10.000 diterima, saldo Rp2.000.000" }));
    expect(r.result).toBe("UNPARSED");
  });
});
