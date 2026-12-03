import {
  createCipheriv,
  createDecipheriv,
  createHmac,
  randomBytes,
  timingSafeEqual,
} from "node:crypto";

/** Kunci enkripsi secret perangkat: 32 byte = 64 hex. Buat dengan: openssl rand -hex 32 */
function kek(): Buffer {
  const hex = process.env.DEVICE_SECRET_KEK ?? "";
  if (!/^[0-9a-fA-F]{64}$/.test(hex)) {
    throw new Error("DEVICE_SECRET_KEK harus 64 karakter hex");
  }
  return Buffer.from(hex, "hex");
}

/** Secret HMAC tidak bisa di-hash (server perlu nilai aslinya), jadi dienkripsi di database. */
export function encryptSecret(plain: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", kek(), iv, { authTagLength: 16 });
  const enc = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  return [iv, cipher.getAuthTag(), enc].map((b) => b.toString("base64")).join(".");
}

export function decryptSecret(blob: string): string {
  const parts = blob.split(".").map((p) => Buffer.from(p, "base64"));
  const [iv, tag, enc] = parts;
  if (parts.length !== 3 || !iv || !tag || !enc) throw new Error("format secret tidak valid");
  const decipher = createDecipheriv("aes-256-gcm", kek(), iv, { authTagLength: 16 });
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(enc), decipher.final()]).toString("utf8");
}

/** HMAC-SHA256 atas `${timestamp}.${nonce}.${rawBody}` (hex). Android menghitung dengan cara yang sama. */
export function computeSignature(
  secret: string,
  timestamp: string,
  nonce: string,
  rawBody: string,
): string {
  return createHmac("sha256", secret).update(`${timestamp}.${nonce}.${rawBody}`).digest("hex");
}

/** Perbandingan constant-time. */
export function verifySignature(
  secret: string,
  timestamp: string,
  nonce: string,
  rawBody: string,
  provided: string,
): boolean {
  if (!/^[0-9a-fA-F]{64}$/.test(provided)) return false;
  const expected = Buffer.from(computeSignature(secret, timestamp, nonce, rawBody), "hex");
  const given = Buffer.from(provided, "hex");
  return given.length === expected.length && timingSafeEqual(given, expected);
}

/** Timestamp (detik epoch) harus dalam jendela +-windowSec dari sekarang. */
export function isTimestampFresh(tsSeconds: number, nowMs: number = Date.now(), windowSec = 60): boolean {
  return Number.isInteger(tsSeconds) && Math.abs(nowMs / 1000 - tsSeconds) <= windowSec;
}
