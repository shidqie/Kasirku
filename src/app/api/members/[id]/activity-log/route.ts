import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/auth/session";
import { prisma } from "@/lib/db";

export async function GET(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const session = await getSession();
  if (!session || (session.role !== "OWNER" && session.role !== "KEPALA_TOKO" && session.role !== "SUPER_ADMIN")) {
    return NextResponse.json({ error: "Akses ditolak." }, { status: 403 });
  }

  const memberId = params.id;

  // Pastikan member ada dan milik toko yang sama
  const member = await prisma.member.findUnique({
    where: { id: memberId },
    select: { id: true },
  });
  if (!member) {
    return NextResponse.json({ error: "Member tidak ditemukan." }, { status: 404 });
  }

  const { searchParams } = new URL(req.url);
  const limit = Math.min(parseInt(searchParams.get("limit") || "50", 10), 100);
  const offset = parseInt(searchParams.get("offset") || "0", 10);

  // Ambil semua KasbonMutasi dan KasbonPembayaran milik member ini
  // untuk bisa filter activity log berdasarkan entitasId mereka
  const [kasbonMutasiIds, kasbonPembayaranIds] = await Promise.all([
    prisma.kasbonMutasi.findMany({
      where: { memberId },
      select: { id: true },
    }),
    prisma.kasbonPembayaran.findMany({
      where: { memberId },
      select: { id: true },
    }),
  ]);

  const mutasiIds = kasbonMutasiIds.map((m) => m.id);
  const pembayaranIds = kasbonPembayaranIds.map((p) => p.id);

  const [items, total] = await Promise.all([
    prisma.activityLog.findMany({
      where: {
        OR: [
          { entitas: "Member", entitasId: memberId },
          { entitas: "KasbonMutasi", entitasId: { in: mutasiIds } },
          { entitas: "KasbonPembayaran", entitasId: { in: pembayaranIds } },
        ],
      },
      orderBy: { dibuatPada: "desc" },
      take: limit,
      skip: offset,
      include: {
        user: {
          select: { id: true, nama: true, username: true, role: true },
        },
      },
    }),
    prisma.activityLog.count({
      where: {
        OR: [
          { entitas: "Member", entitasId: memberId },
          { entitas: "KasbonMutasi", entitasId: { in: mutasiIds } },
          { entitas: "KasbonPembayaran", entitasId: { in: pembayaranIds } },
        ],
      },
    }),
  ]);

  return NextResponse.json({ items, total });
}
