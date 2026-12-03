import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth"; // <- SESUAIKAN: fungsi yang mengembalikan user login ({ id }) atau null
import { createQrisIntent, IntentError } from "@/lib/qris-auto/intents";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const Body = z.object({ total: z.number().int().min(1).max(100_000_000) }).strict();

/** Kasir meminta nominal QR untuk sebuah keranjang. Pakai `amount` dari respons ini untuk membuat QR. */
export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "bad_request" }, { status: 400 });

  try {
    const intent = await createQrisIntent(user.id, parsed.data.total);
    return NextResponse.json(
      {
        id: intent.id,
        amount: intent.amount, // nominal yang harus dimasukkan ke QR
        offset: intent.offset, // selisih Rp dari total (biasanya 0)
        expiresAt: intent.expiresAt.toISOString(),
      },
      { status: 201 },
    );
  } catch (e) {
    if (e instanceof IntentError) {
      const status = e.code === "TOO_MANY_PENDING" ? 429 : e.code === "NO_FREE_AMOUNT" ? 409 : 400;
      return NextResponse.json({ error: e.code.toLowerCase() }, { status });
    }
    console.error("[qris-intent] gagal membuat intent", e);
    return NextResponse.json({ error: "server_error" }, { status: 500 });
  }
}
