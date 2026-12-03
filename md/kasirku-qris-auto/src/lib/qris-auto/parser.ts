/**
 * Parser teks notifikasi pembayaran masuk. SENGAJA KETAT:
 * lebih baik jatuh ke "review manual" daripada salah melunasi order.
 *
 * PENTING: kata kunci di bawah adalah tebakan umum. Sesuaikan dengan teks notifikasi
 * ASLI dari aplikasi merchant yang kamu pakai (lihat README, bagian "Tuning parser").
 */

export type ParseResult =
  | { kind: "amount"; amount: number }
  | { kind: "unparsed" } // tampak seperti pembayaran masuk, tapi nominal ambigu/tak terbaca
  | { kind: "ignored" }; // bukan pembayaran masuk (promo, penarikan, gagal, dll.)

export const MAX_AMOUNT = 100_000_000;

const INCOMING = /\b(diterima|menerima|masuk|berhasil|pembayaran|dibayar|received|payment)\b/i;
const OUTGOING =
  /\b(keluar|dikirim|mengirim|refund|dikembalikan|gagal|ditolak|dibatalkan|failed|sent|withdraw|penarikan|tarik)\b/i;

// Rp50.000 | Rp 50000 | Rp1.250.000,00 | IDR 15.000 . Menolak "Rp50.0000" atau "Rp1.5".
const AMOUNT_RE = /(?:Rp\.?|IDR)\s?(\d{1,3}(?:\.\d{3})+|\d+)(?:,(\d{1,2}))?(?![.,]?\d)/gi;

export function parseIncomingPayment(text: string): ParseResult {
  if (!INCOMING.test(text) || OUTGOING.test(text)) return { kind: "ignored" };

  const amounts = new Set<number>();
  let invalid = false;
  for (const m of text.matchAll(AMOUNT_RE)) {
    const fraction = m[2];
    if (fraction !== undefined && Number(fraction) !== 0) {
      invalid = true; // pecahan non-nol: tidak wajar untuk QRIS rupiah
      continue;
    }
    amounts.add(parseInt(m[1].replace(/\./g, ""), 10));
  }

  // Dua nominal berbeda (mis. pembayaran + sisa saldo) = ambigu -> jangan ditebak.
  if (invalid || amounts.size !== 1) return { kind: "unparsed" };

  const [amount] = [...amounts];
  if (!Number.isSafeInteger(amount) || amount < 1 || amount > MAX_AMOUNT) return { kind: "unparsed" };
  return { kind: "amount", amount };
}
