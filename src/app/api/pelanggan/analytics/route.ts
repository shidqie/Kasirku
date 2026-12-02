import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/auth/session";
import { prisma } from "@/lib/db";

function getDateRange(period: string, startParam?: string | null, endParam?: string | null) {
  const now = new Date();
  const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate(), 0, 0, 0, 0);
  const endOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate(), 23, 59, 59, 999);

  switch (period) {
    case "today":
      return { gte: startOfDay(now), lte: endOfDay(now) };
    case "7d": {
      const d = new Date(now);
      d.setDate(d.getDate() - 6);
      return { gte: startOfDay(d), lte: endOfDay(now) };
    }
    case "month":
      return { gte: new Date(now.getFullYear(), now.getMonth(), 1), lte: endOfDay(now) };
    case "last_month":
      return {
        gte: new Date(now.getFullYear(), now.getMonth() - 1, 1),
        lte: new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59, 999),
      };
    case "year":
      return { gte: new Date(now.getFullYear(), 0, 1), lte: endOfDay(now) };
    case "custom":
      if (startParam && endParam) {
        return { gte: startOfDay(new Date(startParam)), lte: endOfDay(new Date(endParam)) };
      }
      return undefined;
    case "all":
    default:
      return undefined;
  }
}

export async function GET(req: NextRequest) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Sesi tidak valid" }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const period = searchParams.get("period") || "all";
  const dateFilter = getDateRange(period, searchParams.get("start"), searchParams.get("end"));

  const [members, transactions] = await Promise.all([
    prisma.member.findMany({
      orderBy: { nama: "asc" },
      select: {
        id: true,
        nama: true,
        telepon: true,
        alamat: true,
        aktif: true,
        createdAt: true,
      },
    }),
    prisma.transaksi.findMany({
      where: {
        memberId: { not: null },
        status: "SELESAI",
        ...(dateFilter ? { dibuatPada: dateFilter } : {}),
      },
      select: {
        id: true,
        memberId: true,
        nomorStruk: true,
        total: true,
        pembayaran: { select: { metode: true }, take: 1 },
        status: true,
        dibuatPada: true,
      },
      orderBy: { dibuatPada: "desc" },
    }),
  ]);

  const txByMember = new Map<string, typeof transactions>();
  for (const t of transactions) {
    if (!t.memberId) continue;
    const list = txByMember.get(t.memberId) || [];
    list.push(t);
    txByMember.set(t.memberId, list);
  }

  const customers = members.map((m, idx) => {
    const list = (txByMember.get(m.id) || []).map((t) => ({
      ...t,
      nomorTransaksi: t.nomorStruk,
      metodePembayaran: t.pembayaran[0]?.metode || "TUNAI",
    }));
    const jumlahTransaksi = list.length;
    const totalBelanja = list.reduce((sum, t) => sum + (Number(t.total) || 0), 0);
    const rataRata = jumlahTransaksi > 0 ? Math.round(totalBelanja / jumlahTransaksi) : 0;
    const transaksiTerakhir = list[0]?.dibuatPada ?? null;
    return {
      id: m.id,
      kode: `MBR-${String(idx + 1).padStart(4, "0")}`,
      nama: m.nama,
      telepon: m.telepon,
      alamat: m.alamat,
      aktif: m.aktif,
      dibuatPada: m.createdAt,
      jumlahTransaksi,
      totalBelanja,
      rataRata,
      transaksiTerakhir,
      transaksi: list,
    };
  });

  const topFrequent = [...customers]
    .filter((c) => c.jumlahTransaksi > 0)
    .sort((a, b) => b.jumlahTransaksi - a.jumlahTransaksi || b.totalBelanja - a.totalBelanja);

  const topSpender = [...customers]
    .filter((c) => c.totalBelanja > 0)
    .sort((a, b) => b.totalBelanja - a.totalBelanja || b.jumlahTransaksi - a.jumlahTransaksi);

  return NextResponse.json({ customers, topFrequent, topSpender });
}
