import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/auth/session";
import { getProducts, createProduct, checkPrice, getActiveCategoryCounts } from "@/services/product.service";
import { createProductSchema } from "@/lib/validations/product.schema";
import {
  buildToolbarChipCounts,
  filterToolbarProducts,
  matchesToolbarSearch,
  parseToolbarFilters,
  TOOLBAR_PAGE_SIZE,
} from "@/lib/product-toolbar";
import { groupProductsForDisplay } from "@/lib/product-grouping";
import { getCostAccessContext, hasLiveAnyPermission } from "@/lib/auth/cost-access";
import { sanitizeProductCost, sanitizeProductsCost } from "@/lib/product-visibility";

export async function GET(req: NextRequest) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Sesi tidak valid" }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const search = searchParams.get("search") || undefined;
  const kategoriId = searchParams.get("kategoriId") || undefined;
  const groupBy = searchParams.get("groupBy") || undefined;
  const includeInactive = searchParams.get("includeInactive") === "true";
  const isCheckPrice = searchParams.get("checkPrice") === "true";

  const costCtx = await getCostAccessContext(session);

  // Toolbar Daftar Produk: filter, hitungan, dan paginasi dikerjakan di server.
  // Param lama (search/kategoriId/includeInactive/groupBy) tetap dipertahankan
  // untuk kasir, offline, scan barcode, dan halaman lain.
  const isToolbarRequest = ["kategori", "tab", "q", "mode", "page"].some((key) =>
    searchParams.has(key)
  );
  if (isToolbarRequest) {
    const filters = parseToolbarFilters(searchParams);
    const allRaw = await getProducts({ aktifOnly: false });
    const all = sanitizeProductsCost(allRaw, costCtx.showCost);
    const categoryCounts = await getActiveCategoryCounts();
    const counts = buildToolbarChipCounts(all as any, categoryCounts);
    const matched = filterToolbarProducts(all as any, filters);

    const normalized = matched.map((p: any) => ({
      ...p,
      stokCache: Number(p.stokCache),
      stokMinimum: Number(p.stokMinimum),
      satuanProduk: (p.satuanProduk || []).map((s: any) => ({
        ...s,
        faktorKeDasar: Number(s.faktorKeDasar),
      })),
    }));
    const groupedAll = groupProductsForDisplay(normalized as any);
    const displayItems =
      filters.mode === "grouped"
        ? groupedAll
        : normalized.map((product) => ({ type: "standalone" as const, product }));
    const totalRows = displayItems.length;
    const page = Math.min(
      filters.page,
      Math.max(1, Math.ceil(totalRows / TOOLBAR_PAGE_SIZE))
    );
    const pageItems = displayItems.slice(
      (page - 1) * TOOLBAR_PAGE_SIZE,
      page * TOOLBAR_PAGE_SIZE
    );
    const products = pageItems.flatMap((item: any) =>
      item.type === "group" ? item.variants : [item.product]
    );
    const grouped =
      filters.mode === "grouped"
        ? pageItems.filter((item: any) => item.type === "group")
        : undefined;
    const searchMatchedGroupIds = filters.q
      ? Array.from(
          new Set(
            matched
              .filter((p: any) => matchesToolbarSearch(p as any, filters.q))
              .map((p: any) => p.group?.id || p.groupId)
              .filter(Boolean)
          )
        )
      : [];

    return NextResponse.json({
      products,
      grouped,
      allMatched: matched,
      total: matched.length,
      totalRows,
      page,
      pageSize: TOOLBAR_PAGE_SIZE,
      counts,
      searchMatchedGroupIds,
      meta: costCtx,
    });
  }

  if (isCheckPrice && search) {
    const rawResults = await checkPrice(search);
    const results = sanitizeProductsCost(rawResults, costCtx.showCost);
    return NextResponse.json({ results, meta: costCtx });
  }

  const rawProducts = await getProducts({
    search,
    kategoriId,
    aktifOnly: !includeInactive,
  });
  const products = sanitizeProductsCost(rawProducts, costCtx.showCost);

  if (groupBy === "group") {
    const grouped = groupProductsForDisplay(
      products.map((p) => ({
        ...p,
        stokCache: Number(p.stokCache),
        stokMinimum: Number(p.stokMinimum),
        satuanProduk: p.satuanProduk.map((s) => ({
          ...s,
          faktorKeDasar: Number(s.faktorKeDasar),
        })),
      }))
    );
    return NextResponse.json({ products, grouped, meta: costCtx });
  }
  return NextResponse.json({ products, meta: costCtx });
}

export async function POST(req: NextRequest) {
  const session = await getSession();
  if (!session || !(await hasLiveAnyPermission(session, ["produk:manage"]))) {
    return NextResponse.json(
      {
        error:
          "Akses ditolak. Hanya Pemilik atau Kepala Toko yang dapat menambah produk langsung; kasir silakan gunakan Ajukan Produk Baru.",
      },
      { status: 403 }
    );
  }

  try {
    const body = await req.json();
    const validated = createProductSchema.safeParse(body);
    if (!validated.success) {
      return NextResponse.json(
        { error: validated.error.errors[0]?.message || "Input produk tidak valid" },
        { status: 400 }
      );
    }

    const costCtx = await getCostAccessContext(session);
    const ip = req.headers.get("x-forwarded-for") || req.ip || undefined;
    const product = await createProduct(validated.data, session.userId, ip, {
      allowEditHargaBeli: costCtx.canViewHargaBeli,
      userRole: session.role,
    });

    return NextResponse.json(
      {
        message: "Produk berhasil ditambahkan",
        product: sanitizeProductCost(product, costCtx.showCost),
      },
      { status: 201 }
    );
  } catch (error: any) {
    return NextResponse.json(
      { error: error?.message || "Gagal menambahkan produk" },
      { status: 400 }
    );
  }
}

