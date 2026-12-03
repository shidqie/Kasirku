import { NextResponse } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/auth/session";
import { prisma } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const IdSchema = z.string().uuid();

/** Cek status (untuk polling dari layar kasir). Hanya mengembalikan status. */
export async function GET(_req: Request, { params }: { params: { id: string } }) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const id = IdSchema.safeParse(params.id);
  if (!id.success) return NextResponse.json({ error: "not_found" }, { status: 404 });

  const intent = await prisma.qrisIntent.findFirst({
    where: { id: id.data, kasirId: session.userId },
    select: { status: true, expiresAt: true, transaksiId: true },
  });
  if (!intent) return NextResponse.json({ error: "not_found" }, { status: 404 });

  const status =
    intent.status === "PENDING" && intent.expiresAt <= new Date() ? "EXPIRED" : intent.status;
  return NextResponse.json({ status, transaksiId: intent.transaksiId });
}

/** Kasir menutup dialog QR / membatalkan: bebaskan nominalnya. */
export async function DELETE(_req: Request, { params }: { params: { id: string } }) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const id = IdSchema.safeParse(params.id);
  if (!id.success) return NextResponse.json({ error: "not_found" }, { status: 404 });

  await prisma.qrisIntent.updateMany({
    where: { id: id.data, kasirId: session.userId, status: "PENDING" },
    data: { status: "CANCELLED" },
  });
  return NextResponse.json({ ok: true });
}
