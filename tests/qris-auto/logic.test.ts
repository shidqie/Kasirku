import { describe, it, expect } from "vitest";
import { parseIncomingPayment as parse } from "@/lib/qris-auto/parser";
import {
  computeSignature,
  decryptSecret,
  encryptSecret,
  isTimestampFresh,
  verifySignature,
} from "@/lib/qris-auto/crypto";

describe("parser notifikasi", () => {
  it("membaca nominal bertitik ribuan", () => {
    expect(parse("Pembayaran QRIS Rp50.123 berhasil diterima")).toEqual({
      kind: "amount",
      amount: 50123,
    });
  });
  it("membaca 'Rp 1.250.000,00'", () => {
    expect(parse("Kamu menerima Rp 1.250.000,00 dari Budi")).toEqual({
      kind: "amount",
      amount: 1250000,
    });
  });
  it("nominal sama yang ditulis dua kali tetap diterima", () => {
    expect(parse("Pembayaran Rp15.000 diterima. Total Rp15.000")).toEqual({
      kind: "amount",
      amount: 15000,
    });
  });
  it("menolak pecahan non-nol, titik rusak, dan 'Rp1.5'", () => {
    expect(parse("Pembayaran diterima Rp50.000,50").kind).toBe("unparsed");
    expect(parse("Pembayaran diterima Rp50.0000").kind).toBe("unparsed");
    expect(parse("Pembayaran diterima Rp1.5").kind).toBe("unparsed");
  });
  it("menolak jika ada dua nominal berbeda (pembayaran + saldo)", () => {
    expect(parse("Pembayaran Rp10.000 diterima, saldo Rp2.000.000").kind).toBe("unparsed");
  });
  it("mengabaikan promo, penarikan, dan transaksi keluar", () => {
    expect(parse("Promo cashback Rp10.000 untukmu").kind).toBe("ignored");
    expect(parse("Penarikan Rp100.000 berhasil").kind).toBe("ignored");
    expect(parse("Pembayaran keluar Rp50.000").kind).toBe("ignored");
  });
});

describe("crypto HMAC", () => {
  const SECRET = "rahasia-uji";
  const TS = "1700000000";
  const NONCE = "abcdef1234567890";
  const BODY = '{"text":"Pembayaran QRIS Rp50.000 diterima"}';

  it("verifikasi signature valid dan menolak yang salah", () => {
    expect(computeSignature(SECRET, TS, NONCE, BODY)).toBe(
      "1764794a2de935d6e32cd46aadc8d22bc744b0c762226db126aeb1bb845b7a63"
    );
    const sig = computeSignature(SECRET, TS, NONCE, BODY);
    expect(verifySignature(SECRET, TS, NONCE, BODY, sig)).toBe(true);
    expect(verifySignature(SECRET, TS, NONCE, BODY, sig.replace(/^./, "0"))).toBe(false);
  });

  it("timestamp kedaluwarsa ditolak", () => {
    const now = 1_700_000_030_000;
    expect(isTimestampFresh(1_700_000_000, now)).toBe(true);
    expect(isTimestampFresh(1_699_999_000, now)).toBe(false);
  });

  it("enkripsi secret bolak-balik", () => {
    process.env.DEVICE_SECRET_KEK = "a".repeat(64);
    const blob = encryptSecret("secret-perangkat");
    expect(blob).not.toContain("secret-perangkat");
    expect(decryptSecret(blob)).toBe("secret-perangkat");
  });
});
