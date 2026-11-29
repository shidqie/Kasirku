import bcrypt from "bcryptjs";
import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { Role } from "@prisma/client";
import { randomBytes } from "crypto";

const COOKIE_NAME = "kasirku_session";
export const SESSION_MAX_AGE_SECONDS = 60 * 60 * 12; // 12 jam
const SESSION_EXPIRATION = "12h";

function getSessionSecretKey(): Uint8Array {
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

const key = getSessionSecretKey();

export interface SessionPayload {
  userId: string;
  username: string;
  nama: string;
  role: Role;
  tokoId?: string;
  permissions?: string[];
  /** Token unik per sesi — untuk validasi 1 akun 1 perangkat */
  sessionToken?: string;
  iat?: number;
  exp?: number;
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 10);
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

/** Buat token unik per sesi login */
export function generateSessionToken(): string {
  return randomBytes(32).toString("hex");
}

export async function encryptSession(payload: SessionPayload): Promise<string> {
  return new SignJWT({ ...payload })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(SESSION_EXPIRATION)
    .sign(key);
}

async function decryptSession(token: string): Promise<SessionPayload | null> {
  try {
    const { payload } = await jwtVerify(token, key, {
      algorithms: ["HS256"],
    });
    return payload as unknown as SessionPayload;
  } catch {
    return null;
  }
}

export async function setSessionCookie(payload: SessionPayload): Promise<void> {
  const token = await encryptSession(payload);
  const cookieStore = cookies();
  cookieStore.set(COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_MAX_AGE_SECONDS,
  });
}

/**
 * Ambil & validasi sesi.
 * Jika sessionToken di JWT tidak cocok dengan yang di DB → sesi dianggap tidak valid
 * (artinya user sudah login di perangkat lain).
 */
export async function getSession(): Promise<SessionPayload | null> {
  const cookieStore = cookies();
  const token = cookieStore.get(COOKIE_NAME)?.value;
  if (!token) return null;

  const payload = await decryptSession(token);
  if (!payload) return null;

  // Jika JWT mengandung sessionToken, validasi ke DB
  if (payload.sessionToken) {
    // Lazy import prisma agar tidak circular
    const { prisma } = await import("@/lib/db");
    const user = await prisma.user.findUnique({
      where: { id: payload.userId },
      select: { sessionToken: true, aktif: true },
    });
    // Token tidak cocok (login di perangkat lain) atau akun dinonaktifkan
    if (!user || !user.aktif || user.sessionToken !== payload.sessionToken) {
      return null;
    }
  }

  return payload;
}

export async function clearSessionCookie(): Promise<void> {
  const cookieStore = cookies();
  cookieStore.set(COOKIE_NAME, "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
}


