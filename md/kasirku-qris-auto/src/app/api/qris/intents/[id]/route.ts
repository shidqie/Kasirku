import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth"; // <- SESUAIKAN
import { prisma } from "@/lib/prisma"; // <- SESUAIKAN

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const IdSchema = z.string().uuid();

/** Cek status (untuk polling dari layar kasir). Hanya mengembalikan status. */
export async function GET(_req: Request, { params }: { params: { id: string } }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const id = IdSchema.safeParse(params.id);
  if (!id.success) return NextResponse.json({ error: "not_found" }, { status: 404 });

  const intent = await prisma.qrisIntent.findFirst({
    where: { id: id.data, kasirId: user.id },
    select: { status: true, expiresAt: true },
  });
  if (!intent) return NextResponse.json({ error: "not_found" }, { status: 404 });

  const status =
    intent.status === "PENDING" && intent.expiresAt <= new Date() ? "EXPIRED" : intent.status;
  return NextResponse.json({ status });
}

/** Kasir menutup dialog QR / membatalkan: bebaskan nominalnya. */
export async function DELETE(_req: Request, { params }: { params: { id: string } }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const id = IdSchema.safeParse(params.id);
  if (!id.success) return NextResponse.json({ error: "not_found" }, { status: 404 });

  await prisma.qrisIntent.updateMany({
    where: { id: id.data, kasirId: user.id, status: "PENDING" },
    data: { status: "CANCELLED" },
  });
  return NextResponse.json({ ok: true });
}
