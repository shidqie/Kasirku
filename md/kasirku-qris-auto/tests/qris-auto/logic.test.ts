import { describe, it, expect, beforeAll } from "vitest";
import { parseIncomingPayment as parse } from "../../src/lib/qris-auto/parser";
import {
  computeSignature,
  decryptSecret,
  encryptSecret,
  isTimestampFresh,
  verifySignature,
} from "../../src/lib/qris-auto/crypto";

describe("parser notifikasi", () => {
  it("membaca nominal bertitik ribuan", () => {
    expect(parse("Pembayaran QRIS Rp50.123 berhasil diterima")).toEqual({ kind: "amount", amount: 50123 });
  });
  it("membaca 'Rp 1.250.000,00'", () => {
    expect(parse("Kamu menerima Rp 1.250.000,00 dari Budi")).toEqual({ kind: "amount", amount: 1250000 });
  });
  it("nominal sama yang ditulis dua kali tetap diterima", () => {
    expect(parse("Pembayaran Rp15.000 diterima. Total Rp15.000")).toEqual({ kind: "amount", amount: 15000 });
  });
  it("menolak pecahan non-nol, titik rusak, dan 'Rp1.5'", () => {
    expect(parse("Pembayaran diterima Rp50.000,50").kind).toBe("unparsed");
    expect(parse("Pembayaran diterima Rp50.0000").kind).toBe("unparsed");
    expect(parse("Pembayaran diterima Rp1.5").kind).toBe("unparsed");
  });
  it("menolak jika ada dua nominal berbeda (pembayaran + saldo)", () => {
    expect(parse("Pembayaran Rp10.000 diterima, saldo Rp2.000.000").kind).toBe("unparsed");
  });
  it("pembayaran tanpa nominal -> review manual; nominal 0 ditolak", () => {
    expect(parse("Pembayaran baru masuk!").kind).toBe("unparsed");
    expect(parse("Pembayaran Rp0 diterima").kind).toBe("unparsed");
  });
  it("mengabaikan penarikan/gagal/promo", () => {
    expect(parse("Penarikan saldo Rp50.000 berhasil").kind).toBe("ignored");
    expect(parse("Pembayaran Rp50.000 gagal").kind).toBe("ignored");
    expect(parse("Diskon Rp10.000 untukmu").kind).toBe("ignored");
  });
});

describe("HMAC webhook", () => {
  // Vektor dihitung dengan: printf '%s' "$TS.$NONCE.$BODY" | openssl dgst -sha256 -hmac "$SECRET"
  const SECRET = "rahasia-uji-123";
  const TS = "1767225600";
  const NONCE = "abcdefghijklmnop1234";
  const BODY = '{"package":"com.contoh.merchant","text":"Pembayaran Rp50.123 diterima","postTime":1767225600000}';
  const SIG = "7d7d279da23944d7f762d714c965178658d370d04525d75ae9947b7cae39de36";

  it("cocok dengan hasil openssl (jaminan kompatibel dengan Android/curl)", () => {
    expect(computeSignature(SECRET, TS, NONCE, BODY)).toBe(SIG);
    expect(verifySignature(SECRET, TS, NONCE, BODY, SIG)).toBe(true);
  });
  it("menolak signature salah, body diubah, secret salah, nonce diubah, format rusak", () => {
    expect(verifySignature(SECRET, TS, NONCE, BODY + " ", SIG)).toBe(false);
    expect(verifySignature("secret-lain", TS, NONCE, BODY, SIG)).toBe(false);
    expect(verifySignature(SECRET, TS, "nonce-lain-1234567", BODY, SIG)).toBe(false);
    expect(verifySignature(SECRET, TS, NONCE, BODY, "zz")).toBe(false);
  });
  it("timestamp kedaluwarsa (lewat 60 dtk) ditolak", () => {
    const now = Number(TS) * 1000;
    expect(isTimestampFresh(Number(TS), now)).toBe(true);
    expect(isTimestampFresh(Number(TS) - 61, now)).toBe(false);
    expect(isTimestampFresh(Number(TS) + 61, now)).toBe(false);
    expect(isTimestampFresh(Number.NaN, now)).toBe(false);
  });
});

describe("enkripsi secret perangkat", () => {
  beforeAll(() => {
    process.env.DEVICE_SECRET_KEK = "a".repeat(64);
  });
  it("round-trip, dan gagal jika data diubah / kunci salah", () => {
    const enc = encryptSecret("rahasia");
    expect(enc).not.toContain("rahasia");
    expect(decryptSecret(enc)).toBe("rahasia");

    const [iv, tag, ct] = enc.split(".").map((x) => Buffer.from(x, "base64"));
    ct[0] ^= 0xff;
    const tampered = [iv, tag, ct].map((b) => b.toString("base64")).join(".");
    expect(() => decryptSecret(tampered)).toThrow();

    process.env.DEVICE_SECRET_KEK = "b".repeat(64);
    expect(() => decryptSecret(enc)).toThrow();
  });
});
