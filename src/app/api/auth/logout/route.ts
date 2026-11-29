import { NextResponse } from "next/server";
import { clearSessionCookie, getSession } from "@/lib/auth/session";
import { logActivity } from "@/services/activity-log.service";
import { prisma } from "@/lib/db";

export async function POST() {
  const session = await getSession();
  if (session) {
    await logActivity({
      userId: session.userId,
      role: session.role,
      aksi: "LOGOUT",
      entitas: "User",
      entitasId: session.userId,
    });
    // Hapus sessionToken di DB agar sesi benar-benar tidak valid
    await prisma.user.update({
      where: { id: session.userId },
      data: { sessionToken: null },
    }).catch(() => {/* silent */});
  }
  await clearSessionCookie();
  return NextResponse.json({ message: "Logout berhasil" });
}
