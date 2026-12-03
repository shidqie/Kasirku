import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth/session";
import { prisma } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const STALE_SEC = Number(process.env.QRIS_HEARTBEAT_STALE_SEC ?? 300);

/** Apakah ada HP merchant yang aktif (heartbeat < 5 menit)? */
export async function GET() {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const online = await prisma.perangkatNotif.count({
    where: { aktif: true, terakhirAktif: { gte: new Date(Date.now() - STALE_SEC * 1000) } },
  });
  return NextResponse.json({ online: online > 0 });
}
