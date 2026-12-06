import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { jwtVerify } from "jose";
import {
  getDefaultLandingRoute,
  hasAnyPermission,
  hasPermission,
  Permission,
} from "@/lib/auth/permissions";

function getMiddlewareSecretKey(): Uint8Array {
  const secret = process.env.SESSION_SECRET;
  if (process.env.NODE_ENV === "production") {
    if (!secret || secret.length < 32) {
      throw new Error(
        "SESSION_SECRET wajib diatur minimal 32 karakter pada mode production."
      );
    }
    return new TextEncoder().encode(secret);
  }
  return new TextEncoder().encode(
    secret && secret.length >= 32
      ? secret
      : "dev-only-kasirku-session-secret-32-chars"
  );
}

const key = getMiddlewareSecretKey();

interface JwtUser {
  userId: string;
  username: string;
  nama: string;
  role: string;
  tokoId?: string;
  permissions?: string[];
}

/** Halaman tujuan login hanya boleh dipakai jika perannya memang memiliki akses. */
function isLandingRouteAllowed(user: JwtUser, landing: string): boolean {
  if (landing === "/admin") return user.role === "SUPER_ADMIN";
  if (landing === "/owner/dashboard") return hasAnyPermission(user, ["dashboard:view"]);
  if (landing === "/kasir") return hasAnyPermission(user, ["kasir:access"]);
  return true;
}

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Izinkan asset statis, halaman maintenance, login, dan reset password dengan PIN Owner
  if (
    pathname.startsWith("/_next") ||
    pathname === "/maintenance" ||
    pathname.startsWith("/api/auth/login") ||
    pathname.startsWith("/api/auth/reset-password") ||
    pathname.startsWith("/favicon.ico") ||
    pathname.includes(".")
  ) {
    return NextResponse.next();
  }

  // Webhook HP merchant memakai HMAC, bukan sesi login. Hanya dua path ini (bukan wildcard).
  const PUBLIC_HMAC_PATHS = ["/api/webhooks/payment-notif", "/api/webhooks/heartbeat"];
  if (PUBLIC_HMAC_PATHS.includes(pathname)) {
    return NextResponse.next();
  }

  const token = request.cookies.get("kasirku_session")?.value;
  let user: JwtUser | null = null;

  if (token) {
    try {
      const { payload } = await jwtVerify(token, key, { algorithms: ["HS256"] });
      user = payload as unknown as JwtUser;
    } catch {
      user = null;
    }
  }

  // 1. Rute Login
  if (pathname === "/login") {
    // Jangan redirect bawa sesi ke halaman login saat sedang ada pesan error
    // (misal sesi stale), karena akan berulang login -> dashboard -> login.
    const hasError = request.nextUrl.searchParams.has("error");
    if (user && !hasError) {
      const landing = getDefaultLandingRoute(user.role);
      if (landing !== "/login" && isLandingRouteAllowed(user, landing)) {
        return NextResponse.redirect(new URL(landing, request.url));
      }
    }
    return NextResponse.next();
  }

  // 2. Proteksi seluruh rute dashboard & API (Kecuali login)
  if (!user) {
    if (pathname.startsWith("/api/")) {
      const res = NextResponse.json(
        { error: "Sesi tidak valid atau telah berakhir. Silakan login kembali." },
        { status: 401 }
      );
      if (token) res.cookies.delete("kasirku_session");
      return res;
    }
    const res = NextResponse.redirect(new URL("/login", request.url));
    if (token) res.cookies.delete("kasirku_session");
    return res;
  }

  const deny = (msg = "Akses ditolak. Anda tidak memiliki izin untuk fitur ini.") => {
    if (pathname.startsWith("/api/")) {
      return NextResponse.json({ error: msg }, { status: 403 });
    }
    const landing = getDefaultLandingRoute(user!.role);
    // Hindari loop: halaman tujuan sama dengan halaman yang ditolak,
    // atau tujuan yang juga tidak bisa diakses role tersebut.
    if (landing === pathname || !isLandingRouteAllowed(user!, landing)) {
      return NextResponse.redirect(
        new URL(`/login?error=${encodeURIComponent(msg)}`, request.url)
      );
    }
    return NextResponse.redirect(new URL(landing, request.url));
  };

  // 3. Rute Super Admin (Platform) — eksklusif SUPER_ADMIN
  if (pathname.startsWith("/admin") || pathname.startsWith("/api/admin")) {
    if (user.role !== "SUPER_ADMIN") {
      return deny("Akses ditolak. Khusus Super Admin platform.");
    }
    return NextResponse.next();
  }

  // Super Admin tidak mengakses rute operasional toko langsung
  if (
    user.role === "SUPER_ADMIN" &&
    (pathname.startsWith("/kasir") ||
      pathname.startsWith("/transaksi") ||
      pathname.startsWith("/member") ||
      pathname.startsWith("/stok") ||
      pathname.startsWith("/owner"))
  ) {
    return deny("Super Admin mengelola platform, bukan operasional toko harian.");
  }

  // 4. Otorisasi berbasis Permission Granular per Rute Web & API
  const routeRules: { prefix: string; anyOf: Permission[] }[] = [
    { prefix: "/kasir", anyOf: ["kasir:access"] },
    { prefix: "/transaksi", anyOf: ["transaksi:view"] },
    { prefix: "/member", anyOf: ["pelanggan:view", "piutang:view"] },
    { prefix: "/stok/barang-masuk", anyOf: ["stok:barang_masuk"] },
    { prefix: "/stok/opname", anyOf: ["stok:opname_submit", "stok:opname_approve"] },
    { prefix: "/stok", anyOf: ["stok:view"] },
    { prefix: "/owner/dashboard", anyOf: ["dashboard:view"] },
    {
      prefix: "/owner/laporan",
      anyOf: ["reports:sales", "reports:profit", "reports:debts", "reports:operational"],
    },
    {
      prefix: "/owner/produk-terlaris",
      anyOf: ["reports:top_products", "reports:sales"],
    },
    { prefix: "/owner/produk", anyOf: ["produk:view", "produk:manage"] },
    { prefix: "/owner/promo", anyOf: ["produk:view", "produk:manage", "kasir:access"] },
    { prefix: "/owner/satuan", anyOf: ["satuan:manage"] },
    { prefix: "/owner/kategori", anyOf: ["kategori:manage"] },
    { prefix: "/owner/pengaturan", anyOf: ["settings:manage", "users:manage"] },
    { prefix: "/owner/qris-review", anyOf: ["dashboard:view"] },
    { prefix: "/owner/qris-devices", anyOf: ["settings:manage"] },
    { prefix: "/api/qris/review", anyOf: ["dashboard:view"] },
    { prefix: "/api/qris/devices", anyOf: ["settings:manage"] },
    { prefix: "/owner/activity-log", anyOf: ["audit:view"] },
    { prefix: "/owner/go-live", anyOf: ["golive:view"] },
    { prefix: "/api/users", anyOf: ["users:manage"] },
    {
      prefix: "/api/reports/profit",
      anyOf: ["reports:profit", "produk:cost"],
    },
    {
      prefix: "/api/reports/sales",
      anyOf: ["reports:sales", "reports:operational"],
    },
    {
      prefix: "/api/reports/debts",
      anyOf: ["reports:debts", "reports:operational"],
    },
    {
      prefix: "/api/reports/top-products",
      anyOf: ["reports:top_products", "reports:sales"],
    },
    { prefix: "/api/reports/dashboard", anyOf: ["dashboard:view"] },
    { prefix: "/api/activity-log", anyOf: ["audit:view"] },
  ];

  for (const rule of routeRules) {
    if (pathname.startsWith(rule.prefix)) {
      if (!hasAnyPermission(user, rule.anyOf)) {
        return deny();
      }
      break;
    }
  }

  // Legacy STAFF_GUDANG diarahkan keluar dari halaman operasional hingga Owner memindahkan rolenya
  if (user.role === "STAFF_GUDANG") {
    if (pathname.startsWith("/api/") && !pathname.startsWith("/api/auth/")) {
      return deny("Akun Petugas Gudang perlu dipindahkan ke role Kepala Toko oleh Pemilik.");
    }
  }

  // PUT /api/settings khusus yang memiliki settings:manage
  if (
    pathname === "/api/settings" &&
    request.method === "PUT" &&
    !hasPermission(user, "settings:manage")
  ) {
    return deny("Akses ditolak. Pengaturan toko hanya untuk Pemilik Toko.");
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
