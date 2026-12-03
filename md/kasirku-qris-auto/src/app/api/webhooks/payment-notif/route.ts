import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma"; // <- SESUAIKAN jika perlu
import { authenticateDeviceRequest, writeAudit } from "@/lib/qris-auto/device-auth";
import { recordIncomingPayment } from "@/lib/qris-auto/webhook-core";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const Payload = z
  .object({
    package: z.string().min(3).max(100),
    title: z.string().max(200).optional(),
    text: z.string().max(1000),
    postTime: z.number().int().positive(),
    notifKey: z.string().max(300).optional(),
  })
  .strict();

export async function POST(req: Request) {
  const auth = await authenticateDeviceRequest(req);
  if (!auth.ok) return auth.response;
  const { device, rawBody, ip } = auth;

  let json: unknown;
  try {
    json = JSON.parse(rawBody);
  } catch {
    json = null;
  }
  const parsed = Payload.safeParse(json);
  if (!parsed.success) {
    await writeAudit(device.id, ip, "DITOLAK", "payload tidak valid");
    return NextResponse.json({ error: "bad_request" }, { status: 400 });
  }
  const p = parsed.data;

  // Hanya aplikasi merchant yang di-whitelist untuk perangkat ini.
  if (!device.paketDiizinkan.includes(p.package)) {
    await writeAudit(device.id, ip, "DITOLAK", "paket tidak diizinkan");
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }
  if (p.postTime > Date.now() + 60_000) {
    await writeAudit(device.id, ip, "DITOLAK", "postTime di masa depan");
    return NextResponse.json({ error: "bad_request" }, { status: 400 });
  }

  try {
    const outcome = await recordIncomingPayment(prisma, {
      perangkatId: device.id,
      paket: p.package,
      title: p.title,
      text: p.text,
      postTime: p.postTime,
      notifKey: p.notifKey,
    });
    await writeAudit(device.id, ip, outcome.result === "IGNORED" ? "DIABAIKAN" : "DITERIMA", outcome.result);
    // Respons sengaja minimal: tidak membocorkan hasil pencocokan ke pengirim.
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error("[qris-webhook] gagal memproses", e);
    return NextResponse.json({ error: "server_error" }, { status: 500 }); // 5xx -> Android mencoba lagi
  }
}
