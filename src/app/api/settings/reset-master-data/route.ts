import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/auth/session";
import { getLiveUserFromSession } from "@/lib/auth/cost-access";
import { resetMasterDataSchema } from "@/lib/validations/auth.schema";
import { verifyOwnerPin } from "@/services/pin.service";
import { logActivity } from "@/services/activity-log.service";
import {
  getMasterDataCounts,
  resetMasterData,
} from "@/services/master-data-reset.service";

async function authorizeOwner() {
  const session = await getSession();
  if (!session) {
    return { error: NextResponse.json({ error: "Sesi tidak valid" }, { status: 401 }) };
  }

  const user = await getLiveUserFromSession(session);
  if (!user || user.role !== "OWNER") {
    return {
      error: NextResponse.json(
        { error: "Akses ditolak. Reset data master hanya untuk Pemilik Toko." },
        { status: 403 }
      ),
    };
  }

  return { session, user };
}

/** Ringkasan jumlah data sebelum reset, untuk ditampilkan di halaman pengaturan. */
export async function GET() {
  const auth = await authorizeOwner();
  if ("error" in auth) return auth.error;

  try {
    const counts = await getMasterDataCounts();
    return NextResponse.json({ counts });
  } catch (error: any) {
    return NextResponse.json(
      { error: error?.message || "Gagal memuat ringkasan data master" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  const auth = await authorizeOwner();
  if ("error" in auth) return auth.error;

  try {
    const body = await req.json();
    const validated = resetMasterDataSchema.safeParse(body);
    if (!validated.success) {
      return NextResponse.json(
        {
          error:
            validated.error.errors[0]?.message ||
            "Input tidak valid. Ketik RESET dan masukkan PIN Owner.",
        },
        { status: 400 }
      );
    }

    const ip = req.headers.get("x-forwarded-for") || req.ip || undefined;
    const pinResult = await verifyOwnerPin(validated.data.pin, auth.session.userId, ip);
    if (!pinResult.valid) {
      return NextResponse.json(
        {
          error: pinResult.message || "PIN Owner salah",
          remainingAttempts: pinResult.remainingAttempts,
          lockedUntil: pinResult.lockedUntil,
        },
        { status: 403 }
      );
    }

    const result = await resetMasterData();

    await logActivity({
      userId: auth.session.userId,
      role: "OWNER",
      aksi: "RESET_DATA_MASTER",
      entitas: "PengaturanToko",
      entitasId: "default",
      sebelumJson: { ...result.sebelum },
      sesudahJson: {
        ...result.sesudah,
        produkDihapus: result.produkDihapus,
        produkDiarsipkan: result.produkDiarsipkan,
        diproteksi: result.diproteksi,
      },
      ip,
    });

    return NextResponse.json({
      message: `Data master berhasil direset. ${result.produkDihapus} produk dihapus, ${result.produkDiarsipkan} produk berhistori disembunyikan. Data piutang, transaksi, dan member tetap aman.`,
      result,
    });
  } catch (error: any) {
    const message = error?.message || "Gagal mereset data master";
    return NextResponse.json(
      { error: message },
      { status: message.includes("Reset dibatalkan") ? 409 : 400 }
    );
  }
}
