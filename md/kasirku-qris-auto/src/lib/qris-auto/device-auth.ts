import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma"; // <- SESUAIKAN jika perlu
import { decryptSecret, isTimestampFresh, verifySignature } from "./crypto";

export const MAX_BODY_BYTES = 10 * 1024;
const FAIL_WINDOW_MS = 5 * 60_000;
const FAIL_LIMIT_PER_IP = 20;

export type AuthedDevice = { id: string; paketDiizinkan: string[] };
export type DeviceAuthResult =
  | { ok: true; device: AuthedDevice; rawBody: string; ip: string }
  | { ok: false; response: Response };

export function clientIp(req: Request): string {
  return req.headers.get("x-forwarded-for")?.split(",")[0]?.trim().slice(0, 64) || "unknown";
}

export async function writeAudit(
  perangkatId: string | null,
  ip: string,
  hasil: "DITERIMA" | "DITOLAK" | "DIABAIKAN",
  alasan: string,
): Promise<void> {
  try {
    await prisma.webhookAudit.create({ data: { perangkatId, ip, hasil, alasan: alasan.slice(0, 120) } });
  } catch (e) {
    console.error("[qris-audit] gagal menulis audit", e); // jangan sampai audit menjatuhkan request
  }
}

const generic = (status: number, error: string) => Response.json({ error }, { status });

async function readLimited(req: Request, max: number): Promise<string | null> {
  const reader = req.body?.getReader();
  if (!reader) return "";
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > max) {
      await reader.cancel();
      return null;
    }
    chunks.push(value);
  }
  return Buffer.concat(chunks).toString("utf8");
}

/**
 * Autentikasi request dari HP merchant:
 *  header X-Device-Id, X-Timestamp (detik), X-Nonce, X-Signature = HMAC-SHA256(secret, `${ts}.${nonce}.${rawBody}`)
 * Urutan sengaja: murah dulu -> mahal; nonce baru disimpan SETELAH signature valid
 * (penyerang tanpa secret tidak bisa memenuhi tabel nonce).
 * Pesan error ke klien sengaja generik; alasan sebenarnya hanya masuk audit log.
 */
export async function authenticateDeviceRequest(req: Request): Promise<DeviceAuthResult> {
  const ip = clientIp(req);
  const deny = async (status: number, publicMsg: string, alasan: string, id: string | null = null) => {
    await writeAudit(id, ip, "DITOLAK", alasan);
    return { ok: false, response: generic(status, publicMsg) } as const;
  };

  // Rate limit kegagalan per IP (tanpa menulis audit baru saat sudah terblokir).
  const gagal = await prisma.webhookAudit.count({
    where: { ip, hasil: "DITOLAK", dibuatPada: { gte: new Date(Date.now() - FAIL_WINDOW_MS) } },
  });
  if (gagal >= FAIL_LIMIT_PER_IP) return { ok: false, response: generic(429, "too_many_requests") };

  if (Number(req.headers.get("content-length") ?? "0") > MAX_BODY_BYTES) {
    return deny(413, "payload_too_large", "content-length melebihi batas");
  }
  const rawBody = await readLimited(req, MAX_BODY_BYTES);
  if (rawBody === null) return deny(413, "payload_too_large", "body melebihi batas");

  const deviceId = req.headers.get("x-device-id") ?? "";
  const timestamp = req.headers.get("x-timestamp") ?? "";
  const nonce = req.headers.get("x-nonce") ?? "";
  const signature = req.headers.get("x-signature") ?? "";
  if (
    !/^[A-Za-z0-9_-]{8,64}$/.test(deviceId) ||
    !/^\d{10}$/.test(timestamp) ||
    !/^[A-Za-z0-9_-]{16,64}$/.test(nonce) ||
    !/^[0-9a-fA-F]{64}$/.test(signature)
  ) {
    return deny(401, "unauthorized", "format header tidak valid");
  }

  const device = await prisma.perangkatNotif.findUnique({
    where: { id: deviceId },
    select: { id: true, aktif: true, secretEnc: true, paketDiizinkan: true },
  });
  if (!device || !device.aktif) return deny(401, "unauthorized", "perangkat tidak dikenal/nonaktif", deviceId);

  if (!isTimestampFresh(Number(timestamp))) {
    return deny(401, "unauthorized", "timestamp di luar jendela 60 detik", device.id);
  }

  let secret: string;
  try {
    secret = decryptSecret(device.secretEnc);
  } catch (e) {
    console.error("[qris-auth] gagal dekripsi secret (cek DEVICE_SECRET_KEK)", e);
    return { ok: false, response: generic(500, "server_error") };
  }
  if (!verifySignature(secret, timestamp, nonce, rawBody, signature)) {
    return deny(401, "unauthorized", "signature salah", device.id);
  }

  // Anti replay: nonce yang sama untuk perangkat yang sama ditolak.
  try {
    await prisma.webhookNonce.create({ data: { perangkatId: device.id, nonce } });
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
      return deny(401, "unauthorized", "nonce dipakai ulang (replay)", device.id);
    }
    throw e;
  }

  // Pembersihan nonce lama sesekali (jendela waktu hanya 60 dtk, 10 menit lebih dari cukup).
  if (Math.random() < 0.02) {
    prisma.webhookNonce
      .deleteMany({ where: { dibuatPada: { lt: new Date(Date.now() - 10 * 60_000) } } })
      .catch(() => {});
  }

  return { ok: true, device: { id: device.id, paketDiizinkan: device.paketDiizinkan }, rawBody, ip };
}
