import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma"; // <- SESUAIKAN jika client Prisma-mu ada di path lain

const TTL_MIN = Number(process.env.QRIS_INTENT_TTL_MIN ?? 15);
const MAX_OFFSET = Number(process.env.QRIS_MAX_OFFSET ?? 50);
/** Nominal bekas intent kedaluwarsa/batal tidak dipakai lagi selama jeda ini (anti salah-cocok pembayaran telat). */
const REUSE_COOLDOWN_MIN = Number(process.env.QRIS_REUSE_COOLDOWN_MIN ?? 30);
/** Nominal bekas intent lunas tidak dipakai lagi sebentar (anti notifikasi yang di-post ulang). */
const PAID_COOLDOWN_MIN = Number(process.env.QRIS_PAID_COOLDOWN_MIN ?? 5);
const MAX_PENDING_PER_KASIR = 5;
export const MAX_TOTAL = 100_000_000;

export type IntentErrorCode = "INVALID_TOTAL" | "TOO_MANY_PENDING" | "NO_FREE_AMOUNT" | "INTENT_INVALID";
export class IntentError extends Error {
  constructor(public readonly code: IntentErrorCode) {
    super(code);
  }
}

function isUniqueViolation(e: unknown): boolean {
  return e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002";
}

/**
 * Membuat intent pembayaran. Nominal di QR = baseTotal + offset.
 * Offset biasanya 0; naik hanya jika nominal itu sedang dipakai/baru dipakai intent lain.
 * Keunikan nominal PENDING dijamin partial unique index di database (bukan oleh pengecekan di sini).
 */
export async function createQrisIntent(kasirId: string, baseTotal: number) {
  if (!Number.isInteger(baseTotal) || baseTotal < 1 || baseTotal > MAX_TOTAL) {
    throw new IntentError("INVALID_TOTAL");
  }
  const now = new Date();

  // Bebaskan nominal dari intent yang sudah lewat masa berlakunya.
  await prisma.qrisIntent.updateMany({
    where: { status: "PENDING", expiresAt: { lte: now } },
    data: { status: "EXPIRED" },
  });

  const pending = await prisma.qrisIntent.count({ where: { kasirId, status: "PENDING" } });
  if (pending >= MAX_PENDING_PER_KASIR) throw new IntentError("TOO_MANY_PENDING");

  const blockedRows = await prisma.qrisIntent.findMany({
    where: {
      OR: [
        {
          status: { in: ["EXPIRED", "CANCELLED"] },
          dibuatPada: { gte: new Date(now.getTime() - (TTL_MIN + REUSE_COOLDOWN_MIN) * 60_000) },
        },
        { status: "PAID", paidAt: { gte: new Date(now.getTime() - PAID_COOLDOWN_MIN * 60_000) } },
      ],
    },
    select: { amount: true },
  });
  const blocked = new Set(blockedRows.map((r) => r.amount));
  const expiresAt = new Date(now.getTime() + TTL_MIN * 60_000);

  for (let offset = 0; offset <= MAX_OFFSET; offset++) {
    const amount = baseTotal + offset;
    if (blocked.has(amount)) continue;
    try {
      return await prisma.qrisIntent.create({ data: { kasirId, baseTotal, offset, amount, expiresAt } });
    } catch (e) {
      if (isUniqueViolation(e)) continue; // nominal diambil request lain di saat yang sama
      throw e;
    }
  }
  throw new IntentError("NO_FREE_AMOUNT");
}

/**
 * Dipanggil DI DALAM transaksi database saat menyelesaikan transaksi kasir.
 * Memastikan intent sudah LUNAS (oleh webhook), belum dipakai, dan baseTotal sama dengan
 * total versi SERVER. Mengembalikan offset yang harus ditambahkan ke total/pembulatan.
 */
export async function assertPaidIntent(
  tx: Prisma.TransactionClient,
  intentId: string,
  serverBaseTotal: number,
): Promise<number> {
  const intent = await tx.qrisIntent.findUnique({ where: { id: intentId } });
  if (
    !intent ||
    intent.status !== "PAID" ||
    intent.transaksiId !== null ||
    intent.baseTotal !== serverBaseTotal
  ) {
    throw new IntentError("INTENT_INVALID");
  }
  return intent.offset;
}

/** Mengikat intent ke transaksi. Atomik: dua request bersamaan tidak bisa memakai intent yang sama. */
export async function linkIntentToTransaksi(
  tx: Prisma.TransactionClient,
  intentId: string,
  transaksiId: string,
): Promise<void> {
  const r = await tx.qrisIntent.updateMany({
    where: { id: intentId, status: "PAID", transaksiId: null },
    data: { transaksiId },
  });
  if (r.count !== 1) throw new IntentError("INTENT_INVALID");
}
