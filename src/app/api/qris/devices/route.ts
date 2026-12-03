import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth/session";
import { prisma } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Daftar perangkat notifikasi. Secret TIDAK pernah dikirim ke web. */
export async function GET() {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (session.role !== "OWNER") {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  try {
    const staleSec = Number(process.env.QRIS_HEARTBEAT_STALE_SEC ?? 300);
    const staleBefore = new Date(Date.now() - staleSec * 1000);

    const devices = await prisma.perangkatNotif.findMany({
      orderBy: { dibuatPada: "desc" },
      select: {
        id: true,
        nama: true,
        paketDiizinkan: true,
        aktif: true,
        terakhirAktif: true,
        dibuatPada: true,
      },
    });

    return NextResponse.json({
      devices: devices.map((d) => ({
        ...d,
        online: Boolean(d.aktif && d.terakhirAktif && d.terakhirAktif >= staleBefore),
      })),
    });
  } catch (error: any) {
    return NextResponse.json(
      { error: error?.message || "Gagal memuat perangkat notifikasi", devices: [] },
      { status: 500 }
    );
  }
}
