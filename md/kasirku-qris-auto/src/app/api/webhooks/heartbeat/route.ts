import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma"; // <- SESUAIKAN jika perlu
import { authenticateDeviceRequest } from "@/lib/qris-auto/device-auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Dipanggil HP tiap ~60 dtk (body "{}" tetap ditandatangani) supaya web tahu HP masih hidup. */
export async function POST(req: Request) {
  const auth = await authenticateDeviceRequest(req);
  if (!auth.ok) return auth.response;
  await prisma.perangkatNotif.update({
    where: { id: auth.device.id },
    data: { terakhirAktif: new Date() },
  });
  return NextResponse.json({ ok: true });
}
