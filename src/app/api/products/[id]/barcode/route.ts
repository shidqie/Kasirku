import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/auth/session";
import { prisma } from "@/lib/db";
import { getCostAccessContext } from "@/lib/auth/cost-access";
import { sanitizeProductCost } from "@/lib/product-visibility";

export async function POST(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Sesi tidak valid" }, { status: 401 });
  }

  try {
    const { barcode, source, transfer } = await req.json();
    const cleanBarcode = String(barcode || "").trim();

    if (!cleanBarcode) {
      return NextResponse.json(
        { error: "Barcode tidak boleh kosong" },
        { status: 400 }
      );
    }
    if (/^https?:\/\//i.test(cleanBarcode)) {
      return NextResponse.json(
        { error: "Kode barcode tidak boleh berupa link URL" },
        { status: 400 }
      );
    }

    // Cek apakah barcode sudah dipakai produk lain (di Produk maupun ProductBarcode)
    const [existing, existingExtra] = await Promise.all([
      prisma.produk.findFirst({
        where: { barcode: cleanBarcode, id: { not: params.id } },
        select: { id: true, sku: true, nama: true },
      }),
      prisma.productBarcode.findFirst({
        where: { code: cleanBarcode, productId: { not: params.id } },
        include: { product: { select: { id: true, sku: true, nama: true } } },
      }),
    ]);

    const conflictProduct = existing || existingExtra?.product || null;

    if (conflictProduct && !transfer) {
      return NextResponse.json(
        {
          error: `Barcode ${cleanBarcode} sudah dipakai oleh produk "${conflictProduct.nama}"`,
          conflict: {
            id: conflictProduct.id,
            sku: conflictProduct.sku || "",
            nama: conflictProduct.nama,
          },
        },
        { status: 409 }
      );
    }

    const src = ["ean", "gtin", "qr", "manual"].includes(source) ? String(source) : "manual";

    // Transaksi atomik: jika transfer=true, kosongkan barang lama dulu baru pasang di barang ini
    const updated = await prisma.$transaction(async (tx) => {
      if (transfer) {
        await tx.produk.updateMany({
          where: { barcode: cleanBarcode, id: { not: params.id } },
          data: { barcode: null },
        });
        await tx.productBarcode.deleteMany({
          where: { code: cleanBarcode, productId: { not: params.id } },
        });
      }

      await tx.productBarcode.upsert({
        where: { code: cleanBarcode },
        update: { productId: params.id, source: src },
        create: { productId: params.id, code: cleanBarcode, source: src },
      });
      return tx.produk.update({
        where: { id: params.id },
        data: { barcode: cleanBarcode },
        include: {
          satuanProduk: true,
          kategori: true,
          barcodes: { orderBy: { createdAt: "asc" } },
        },
      });
    });

    const costCtx = await getCostAccessContext(session);
    return NextResponse.json({
      message: conflictProduct
        ? `Barcode dipindahkan dari "${conflictProduct.nama}" ke "${updated.nama}"`
        : `Barcode berhasil didaftarkan ke produk "${updated.nama}"`,
      transferredFrom: conflictProduct
        ? { id: conflictProduct.id, sku: conflictProduct.sku || "", nama: conflictProduct.nama }
        : null,
      product: sanitizeProductCost(updated, costCtx.showCost),
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || "Gagal mendaftarkan barcode" },
      { status: 400 }
    );
  }
}
