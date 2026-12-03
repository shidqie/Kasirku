import { NextResponse } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/auth/session";
import { prisma } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const REVIEW_ROLES = new Set(["OWNER", "KEPALA_TOKO"]);

export async function GET() {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (!REVIEW_ROLES.has(session.role)) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  try {
    const [notifs, intents] = await Promise.all([
    prisma.notifPembayaran.findMany({
      where: {
        status: { in: ["UNMATCHED", "LATE", "UNPARSED"] },
        ditinjauPada: null,
      },
      orderBy: { diterimaPada: "desc" },
      take: 100,
      select: {
        id: true,
        jumlah: true,
        status: true,
        teks: true,
        waktuNotif: true,
        diterimaPada: true,
      },
    }),
    prisma.qrisIntent.findMany({
      where: { status: "PAID", transaksiId: null, ditinjauPada: null },
      orderBy: { paidAt: "desc" },
      take: 100,
      select: {
        id: true,
        amount: true,
        paidAt: true,
        expiresAt: true,
        dibuatPada: true,
      },
    }),
  ]);

  const items = [
    ...notifs.map((n) => ({
      kind: "notif" as const,
      id: n.id,
      amount: n.jumlah,
      status: n.status,
      text: n.teks,
      at: n.waktuNotif.toISOString(),
      receivedAt: n.diterimaPada.toISOString(),
    })),
    ...intents.map((i) => ({
      kind: "intent" as const,
      id: i.id,
      amount: i.amount,
      status: "PAID" as const,
      text: "Intent lunas tetapi belum terhubung ke transaksi.",
      at: (i.paidAt ?? i.dibuatPada).toISOString(),
      receivedAt: i.dibuatPada.toISOString(),
    })),
  ].sort((a, b) => b.at.localeCompare(a.at));

  return NextResponse.json({ items });
  } catch (error: any) {
    return NextResponse.json(
      { error: error?.message || "Gagal memuat data review QRIS", items: [] },
      { status: 500 }
    );
  }
}

const MarkBody = z.object({ kind: z.enum(["notif", "intent"]) }).strict();

export async function POST(req: Request) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (!REVIEW_ROLES.has(session.role)) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  const url = new URL(req.url);
  const id = z.string().uuid().safeParse(url.searchParams.get("id"));
  const parsed = MarkBody.safeParse(await req.json().catch(() => null));
  if (!id.success || !parsed.success) {
    return NextResponse.json({ error: "bad_request" }, { status: 400 });
  }

  if (parsed.data.kind === "notif") {
    await prisma.notifPembayaran.updateMany({
      where: { id: id.data, status: { in: ["UNMATCHED", "LATE", "UNPARSED"] } },
      data: { ditinjauPada: new Date() },
    });
  } else {
    await prisma.qrisIntent.updateMany({
      where: { id: id.data, status: "PAID", transaksiId: null },
      data: { ditinjauPada: new Date() },
    });
  }

  return NextResponse.json({ ok: true });
}
