import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/auth/session";
import { hasAnyPermission } from "@/lib/auth/permissions";
import {
  getProductById,
  updateProduct,
  deleteProduct,
  permanentlyDeleteProduct,
} from "@/services/product.service";
import { updateProductSchema } from "@/lib/validations/product.schema";
import { getCostAccessContext, getLiveUserFromSession } from "@/lib/auth/cost-access";
import { sanitizeProductCost } from "@/lib/product-visibility";

export async function GET(
  _req: NextRequest,
  { params }: { params: { id: string } }
) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Sesi tidak valid" }, { status: 401 });
  }

  const product = await getProductById(params.id);
  if (!product) {
    return NextResponse.json({ error: "Produk tidak ditemukan" }, { status: 404 });
  }

  const costCtx = await getCostAccessContext(session);
  return NextResponse.json({
    product: sanitizeProductCost(product, costCtx.showCost),
    meta: costCtx,
  });
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Sesi tidak valid" }, { status: 401 });
  }

  const liveUser = await getLiveUserFromSession(session);
  if (
    !liveUser ||
    !hasAnyPermission({ role: liveUser.role, permissions: liveUser.permissions }, ["produk:manage", "produk:price", "satuan:manage"])
  ) {
    return NextResponse.json({ error: "Akses ditolak. Anda tidak memiliki izin mengelola produk." }, { status: 403 });
  }

  try {
    const body = await req.json();
    const validated = updateProductSchema.safeParse(body);
    if (!validated.success) {
      return NextResponse.json(
        { error: validated.error.errors[0]?.message || "Input produk tidak valid" },
        { status: 400 }
      );
    }

    const costCtx = await getCostAccessContext(session);
    const ip = req.headers.get("x-forwarded-for") || req.ip || undefined;
    const product = await updateProduct(params.id, validated.data, session.userId, ip, {
      allowEditHargaBeli: costCtx.canViewHargaBeli,
      userRole: liveUser.role,
    });

    return NextResponse.json({
      message: "Produk berhasil diperbarui",
      product: product ? sanitizeProductCost(product, costCtx.showCost) : product,
    });
  } catch (error: any) {
    return NextResponse.json(
      { error: error?.message || "Gagal memperbarui produk" },
      { status: 400 }
    );
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Sesi tidak valid" }, { status: 401 });
  }

  const liveUser = await getLiveUserFromSession(session);
  if (
    !liveUser ||
    !hasAnyPermission({ role: liveUser.role, permissions: liveUser.permissions }, ["produk:manage"])
  ) {
    return NextResponse.json({ error: "Akses ditolak. Anda tidak memiliki izin menghapus produk." }, { status: 403 });
  }

  try {
    const ip = req.headers.get("x-forwarded-for") || req.ip || undefined;
    const permanent = req.nextUrl.searchParams.get("permanent") === "true";

    if (permanent) {
      const deleted = await permanentlyDeleteProduct(params.id, session.userId, ip);
      return NextResponse.json({
        message:
          deleted.mode === "arsip"
            ? `Produk "${deleted.nama}" dihapus dari daftar. Riwayat transaksi tetap disimpan untuk laporan.`
            : `Produk "${deleted.nama}" berhasil dihapus permanen`,
        product: deleted,
      });
    }

    const product = await deleteProduct(params.id, session.userId, ip);
    return NextResponse.json({
      message: product.hasHistory
        ? "Produk diarsipkan (dinonaktifkan) karena sudah memiliki riwayat transaksi/stok"
        : "Produk berhasil dinonaktifkan (diarsipkan)",
      product,
    });
  } catch (error: any) {
    const message = error?.message || "Gagal menonaktifkan produk";
    return NextResponse.json(
      { error: message },
      { status: message.includes("tidak dapat dihapus permanen") ? 409 : 400 }
    );
  }
}

