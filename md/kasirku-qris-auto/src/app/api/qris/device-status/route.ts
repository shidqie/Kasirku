import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth"; // <- SESUAIKAN
import { prisma } from "@/lib/prisma"; // <- SESUAIKAN

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const STALE_SEC = Number(process.env.QRIS_HEARTBEAT_STALE_SEC ?? 300);

/** Apakah ada HP merchant yang aktif (heartbeat < 5 menit)? Jika tidak, UI kasir harus menawarkan konfirmasi manual. */
export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const online = await prisma.perangkatNotif.count({
    where: { aktif: true, terakhirAktif: { gte: new Date(Date.now() - STALE_SEC * 1000) } },
  });
  return NextResponse.json({ online: online > 0 });
}
