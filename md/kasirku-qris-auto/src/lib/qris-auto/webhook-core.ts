import { createHash } from "node:crypto";
import { Prisma, type PrismaClient } from "@prisma/client";
import { parseIncomingPayment } from "./parser";

export type PaymentInput = {
  perangkatId: string;
  paket: string;
  title?: string;
  text: string;
  postTime: number; // ms epoch, waktu notifikasi muncul di HP
  notifKey?: string;
};

export type PaymentOutcome = {
  result: "MATCHED" | "UNMATCHED" | "LATE" | "UNPARSED" | "IGNORED" | "DUPLICATE";
  intentId?: string;
};

const LATE_WINDOW_MS = 24 * 3600 * 1000;
/** Toleransi selisih jam HP vs server (request dengan selisih > 60 dtk sudah ditolak di autentikasi). */
const CLOCK_SKEW_MS = 60_000;

/**
 * Inti pencocokan. Terpisah dari HTTP supaya bisa diuji langsung.
 * - Idempotent: event_hash unik -> notifikasi yang sama dua kali tidak pernah melunasi dua kali.
 * - Pencocokan = SATU statement UPDATE ... WHERE (atomik) di dalam transaksi.
 */
export async function recordIncomingPayment(
  db: PrismaClient,
  input: PaymentInput,
  now: Date = new Date(),
): Promise<PaymentOutcome> {
  const fullText = [input.title, input.text].filter(Boolean).join(" | ");
  const parsed = parseIncomingPayment(fullText);
  if (parsed.kind === "ignored") return { result: "IGNORED" };

  const eventHash = createHash("sha256")
    .update([input.perangkatId, input.paket, input.postTime, input.notifKey ?? "", fullText].join("\u0000"))
    .digest("hex");
  const base = {
    perangkatId: input.perangkatId,
    eventHash,
    paket: input.paket,
    teks: fullText.slice(0, 160),
    waktuNotif: new Date(input.postTime),
  };

  try {
    return await db.$transaction(async (tx): Promise<PaymentOutcome> => {
      if (parsed.kind === "unparsed") {
        await tx.notifPembayaran.create({ data: { ...base, jumlah: null, status: "UNPARSED" } });
        return { result: "UNPARSED" };
      }

      const event = await tx.notifPembayaran.create({
        data: { ...base, jumlah: parsed.amount, status: "UNMATCHED" },
      });

      // Intent harus dibuat SEBELUM notifikasi muncul (notifikasi basi/antrian lama tidak boleh
      // melunasi intent baru yang kebetulan bernominal sama) dan belum kedaluwarsa.
      const paid = await tx.qrisIntent.updateMany({
        where: {
          status: "PENDING",
          amount: parsed.amount,
          expiresAt: { gt: now },
          dibuatPada: { lte: new Date(input.postTime + CLOCK_SKEW_MS) },
        },
        data: { status: "PAID", paidAt: now, eventId: event.id },
      });

      if (paid.count === 1) {
        await tx.notifPembayaran.update({ where: { id: event.id }, data: { status: "MATCHED" } });
        const intent = await tx.qrisIntent.findUnique({ where: { eventId: event.id }, select: { id: true } });
        return { result: "MATCHED", intentId: intent?.id };
      }

      const late = await tx.qrisIntent.findFirst({
        where: {
          amount: parsed.amount,
          status: { in: ["PENDING", "EXPIRED"] },
          expiresAt: { lte: now, gte: new Date(now.getTime() - LATE_WINDOW_MS) },
        },
        select: { id: true },
      });
      if (late) {
        await tx.notifPembayaran.update({ where: { id: event.id }, data: { status: "LATE" } });
        return { result: "LATE" };
      }
      return { result: "UNMATCHED" };
    });
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
      return { result: "DUPLICATE" }; // event_hash sudah ada -> sudah diproses
    }
    throw e;
  }
}
