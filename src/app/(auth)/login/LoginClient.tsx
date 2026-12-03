"use client";

import { useState, useEffect } from "react";
import { Lock, User, AlertCircle, ArrowRight, Eye, EyeOff, KeyRound, CheckCircle2, ArrowLeft, Sun, Moon } from "lucide-react";
import { getDefaultLandingRoute } from "@/lib/auth/permissions";
import { useTheme } from "@/components/shared/ThemeProvider";

// Kunci localStorage untuk fitur "Ingat saya" (berlaku 7 hari)
const REMEMBER_KEY = "kasirku:remembered-username";
const REMEMBER_CRED_KEY = "kasirku:remembered-cred";
const REMEMBER_TTL_MS = 7 * 24 * 60 * 60 * 1000;

export function LoginClient({
  storeName,
  logoToko = "/logo.png",
}: {
  storeName: string;
  logoToko?: string;
}) {
  const { resolvedTheme, toggleTheme } = useTheme();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [remember, setRemember] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  // Mode Reset Password dengan PIN Owner
  const [isResetMode, setIsResetMode] = useState(false);
  const [resetUsername, setResetUsername] = useState("");
  const [ownerPin, setOwnerPin] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [resetLoading, setResetLoading] = useState(false);

  // Isi username & password otomatis jika sebelumnya dicentang "Ingat saya" (maks 7 hari)
  useEffect(() => {
    try {
      const rawCred = localStorage.getItem(REMEMBER_CRED_KEY);
      if (rawCred) {
        const parsed = JSON.parse(rawCred);
        if (parsed?.expiresAt && Date.now() < parsed.expiresAt) {
          if (parsed.username) setUsername(parsed.username);
          if (parsed.password) {
            setPassword(decodeURIComponent(escape(atob(parsed.password))));
          }
          setRemember(true);
          return;
        } else {
          localStorage.removeItem(REMEMBER_CRED_KEY);
        }
      }
      const saved = localStorage.getItem(REMEMBER_KEY);
      if (saved) {
        setUsername(saved);
        setRemember(true);
      }
    } catch {}

    const nav: any = typeof navigator !== "undefined" ? navigator : null;
    if (nav?.credentials?.get && "PasswordCredential" in window) {
      nav.credentials
        .get({ password: true, mediation: "silent" })
        .then((cred: any) => {
          if (cred?.type === "password") {
            setUsername(cred.id);
            setPassword(cred.password);
            setRemember(true);
          }
        })
        .catch(() => {});
    }
  }, []);

  // Baca pesan error dari query parameter (misal dari form redirect fallback)
  useEffect(() => {
    if (typeof window !== "undefined") {
      try {
        const query = window.location.search;
        if (query) {
          const params = new URLSearchParams(query);
          const err = params.get("error");
          if (err) {
            setError(decodeURIComponent(err));
          }
        }
      } catch {}
    }
  }, []);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!username || !password) {
      setError("Silakan isi username dan password.");
      return;
    }

    setLoading(true);
    setError(null);

    const formElement = e.currentTarget;
    const payload = JSON.stringify({ username, password, remember });

    try {
      let data: any;
      let ok = false;

      if (typeof window !== "undefined" && typeof window.fetch === "function") {
        const res = await fetch("/api/auth/login", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: payload,
        });
        ok = res.ok;
        data = await res.json();
      } else {
        // Fallback XMLHttpRequest jika window.fetch tidak tersedia
        const xhrRes = await new Promise<{ ok: boolean; data: any }>((resolve, reject) => {
          const xhr = new XMLHttpRequest();
          xhr.open("POST", "/api/auth/login", true);
          xhr.setRequestHeader("Content-Type", "application/json");
          xhr.onload = function () {
            try {
              const parsed = JSON.parse(xhr.responseText);
              resolve({ ok: xhr.status >= 200 && xhr.status < 300, data: parsed });
            } catch (err) {
              reject(err);
            }
          };
          xhr.onerror = function () {
            reject(new Error("Gagal menghubungi server"));
          };
          xhr.send(payload);
        });
        ok = xhrRes.ok;
        data = xhrRes.data;
      }

      if (!ok) {
        setError(data?.error || "Gagal masuk ke sistem.");
        setLoading(false);
      } else {
        // Simpan / hapus username & password (7 hari) sesuai pilihan "Ingat saya"
        try {
          if (remember) {
            localStorage.setItem(REMEMBER_KEY, username.trim());
            localStorage.setItem(
              REMEMBER_CRED_KEY,
              JSON.stringify({
                username: username.trim(),
                password: btoa(unescape(encodeURIComponent(password))),
                expiresAt: Date.now() + REMEMBER_TTL_MS,
              })
            );
          } else {
            localStorage.removeItem(REMEMBER_KEY);
            localStorage.removeItem(REMEMBER_CRED_KEY);
          }
        } catch {}

        // Simpan password ke password manager browser (terenkripsi oleh browser),
        // bukan ke localStorage. Jika tidak dicentang, matikan isi otomatis.
        try {
          const nav: any = navigator;
          if (nav?.credentials) {
            if (remember && "PasswordCredential" in window) {
              const cred = new (window as any).PasswordCredential({
                id: username.trim(),
                password,
                name: username.trim(),
              });
              await nav.credentials.store(cred);
            } else if (nav.credentials.preventSilentAccess) {
              await nav.credentials.preventSilentAccess();
            }
          }
        } catch {}

        // Login Berhasil: Redirect sesuai role
        const user = data?.user;
        const targetUrl = getDefaultLandingRoute(user?.role || "STAFF_KASIR");
        window.location.href = targetUrl;
      }
    } catch {
      // Jika AJAX / fetch gagal total, gunakan submit form HTML standar sebagai cadangan terkuat
      if (formElement && typeof formElement.submit === "function") {
        formElement.submit();
      } else {
        setError("Tidak dapat terhubung ke server. Periksa jaringan Anda.");
        setLoading(false);
      }
    }
  };

  const handleResetPassword = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);

    const trimmedUser = resetUsername.trim();
    if (!trimmedUser) {
      setError("Username wajib diisi.");
      return;
    }
    if (!/^\d{6}$/.test(ownerPin)) {
      setError("PIN Owner harus berupa 6 digit angka.");
      return;
    }
    if (newPassword.length < 6) {
      setError("Password baru minimal 6 karakter.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setError("Konfirmasi password tidak cocok.");
      return;
    }

    setResetLoading(true);
    try {
      const res = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username: trimmedUser,
          pin: ownerPin,
          password: newPassword,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data?.error || "Gagal mereset password.");
      } else {
        setSuccessMsg(data?.message || "Password berhasil direset. Silakan masuk.");
        setUsername(trimmedUser);
        setPassword("");
        setOwnerPin("");
        setNewPassword("");
        setConfirmPassword("");
        setIsResetMode(false);
      }
    } catch {
      setError("Tidak dapat terhubung ke server. Periksa jaringan Anda.");
    } finally {
      setResetLoading(false);
    }
  };

  return (
    <main className="min-h-screen w-full grid grid-cols-1 lg:grid-cols-12 bg-white dark:bg-[#09090B] text-slate-900 dark:text-zinc-100 selection:bg-red-500/20">
      {/* Panel Kiri: Identitas Kasirku & Pratinjau Struk POS */}
      <section className="hidden lg:flex lg:col-span-6 flex-col justify-between p-12 xl:p-16 bg-slate-50 dark:bg-[#111114] border-r border-slate-200/80 dark:border-zinc-800/80">
        {/* Brand Header */}
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 p-1.5 flex items-center justify-center overflow-hidden">
            <img
              src={logoToko || "/logo.png"}
              alt={`Logo ${storeName}`}
              className="w-full h-full object-contain"
            />
          </div>
          <div className="flex items-center gap-2">
            <span className="font-semibold text-sm tracking-tight text-slate-900 dark:text-zinc-100">
              {storeName}
            </span>
            <span className="text-[11px] font-mono uppercase tracking-wider px-2 py-0.5 rounded bg-slate-200/70 dark:bg-zinc-800 text-slate-600 dark:text-zinc-400">
              POS
            </span>
          </div>
        </div>

        {/* Editorial Headline + Minimalist Receipt Preview */}
        <div className="max-w-md space-y-8">
          <div className="space-y-3">
            <h2 className="text-3xl font-semibold tracking-tight text-slate-900 dark:text-zinc-50 leading-[1.2]">
              Kasir cepat, stok terjaga, laporan rapi.
            </h2>
            <p className="text-sm text-slate-500 dark:text-zinc-400 leading-relaxed">
              Sistem kasir harian untuk transaksi eceran maupun grosir, multi-satuan, dan pantauan stok real-time.
            </p>
          </div>

          {/* Minimalist POS Receipt Card (Product-specific motif) */}
          <div className="rounded-xl bg-white dark:bg-[#18181B] border border-slate-200 dark:border-zinc-800 p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-dashed border-slate-200 dark:border-zinc-800 pb-3">
              <div>
                <p className="text-xs font-mono uppercase tracking-wider text-slate-400 dark:text-zinc-500">
                  Struk #TRX-0482
                </p>
                <p className="text-sm font-medium text-slate-900 dark:text-zinc-100 mt-0.5">
                  {storeName}
                </p>
              </div>
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/50 px-2.5 py-1 rounded-md">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                Lunas
              </span>
            </div>

            <div className="space-y-2 text-xs font-mono">
              <div className="flex justify-between text-slate-600 dark:text-zinc-300">
                <span>Indomie Goreng × 5 pcs</span>
                <span className="tabular-nums">Rp 15.000</span>
              </div>
              <div className="flex justify-between text-slate-600 dark:text-zinc-300">
                <span>Kopi ABC Susu × 1 rcg</span>
                <span className="tabular-nums">Rp 18.000</span>
              </div>
            </div>

            <div className="flex items-center justify-between border-t border-slate-200 dark:border-zinc-800 pt-3">
              <span className="text-xs font-medium text-slate-500 dark:text-zinc-400">
                Total Bayar
              </span>
              <span className="text-base font-semibold font-mono tabular-nums text-slate-900 dark:text-zinc-50">
                Rp 33.000
              </span>
            </div>
          </div>
        </div>

        {/* Footer */}
        <p className="text-xs text-slate-400 dark:text-zinc-500">
          Kasirku POS · Sistem Kasir & Inventori Toko
        </p>
      </section>

      {/* Panel Kanan: Form Login Bersih */}
      <section className="lg:col-span-6 relative flex flex-col items-center justify-center p-6 sm:p-12 min-h-screen">
        {/* Theme Toggle */}
        <button
          type="button"
          onClick={toggleTheme}
          aria-label={resolvedTheme === "dark" ? "Aktifkan Light Mode" : "Aktifkan Dark Mode"}
          title={resolvedTheme === "dark" ? "Ganti ke Light Mode" : "Ganti ke Dark Mode"}
          className="absolute top-6 right-6 w-9 h-9 rounded-lg border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-slate-600 dark:text-zinc-300 hover:bg-slate-50 dark:hover:bg-zinc-800 flex items-center justify-center transition-colors cursor-pointer"
        >
          {resolvedTheme === "dark" ? (
            <Sun className="w-4 h-4 text-amber-400" />
          ) : (
            <Moon className="w-4 h-4" />
          )}
        </button>

        {/* Form Container */}
        <div className="w-full max-w-[360px] space-y-6">
          {/* Mobile Brand Header (hanya tampil di layar kecil) */}
          <div className="flex lg:hidden items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-slate-50 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 p-1.5 flex items-center justify-center overflow-hidden">
              <img
                src={logoToko || "/logo.png"}
                alt={`Logo ${storeName}`}
                className="w-full h-full object-contain"
              />
            </div>
            <span className="font-semibold text-sm text-slate-900 dark:text-zinc-100">
              {storeName}
            </span>
          </div>

          {/* Heading */}
          <div className="space-y-1.5">
            <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-zinc-50">
              {isResetMode ? "Reset Password" : "Masuk ke Kasirku"}
            </h1>
            <p className="text-sm text-slate-500 dark:text-zinc-400">
              {isResetMode
                ? "Masukkan username dan PIN Owner (6 digit)."
                : `Masuk sebagai kasir atau owner ${storeName}.`}
            </p>
          </div>

          {/* Success Alert */}
          {successMsg && (
            <div className="flex items-center gap-2.5 p-3 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/60 rounded-lg text-emerald-800 dark:text-emerald-200 text-xs">
              <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
              <span>{successMsg}</span>
            </div>
          )}

          {/* Error Alert */}
          {error && (
            <div className="flex items-center gap-2.5 p-3 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/60 rounded-lg text-rose-800 dark:text-rose-200 text-xs">
              <AlertCircle className="w-4 h-4 shrink-0 text-rose-600 dark:text-rose-400" />
              <span>{error}</span>
            </div>
          )}

          {!isResetMode ? (
            /* Form Login */
            <form
              action="/api/auth/login"
              method="POST"
              onSubmit={handleSubmit}
              className="space-y-4"
            >
              <div className="space-y-1.5">
                <label
                  htmlFor="username"
                  className="block text-xs font-medium text-slate-700 dark:text-zinc-300"
                >
                  Username
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-slate-400 dark:text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="username"
                    type="text"
                    name="username"
                    autoComplete="username"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="Masukkan username"
                    className="w-full pl-10 pr-4 h-10 rounded-lg bg-white dark:bg-zinc-900 text-slate-900 dark:text-zinc-100 text-sm placeholder:text-slate-400 dark:placeholder:text-zinc-500 border border-slate-200 dark:border-zinc-800 focus:outline-none focus:border-slate-900 dark:focus:border-zinc-100 transition-colors"
                    disabled={loading}
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label
                    htmlFor="password"
                    className="block text-xs font-medium text-slate-700 dark:text-zinc-300"
                  >
                    Password
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setError(null);
                      setSuccessMsg(null);
                      setResetUsername(username);
                      setIsResetMode(true);
                    }}
                    className="text-xs text-slate-500 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-100 transition-colors cursor-pointer"
                  >
                    Lupa password?
                  </button>
                </div>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 dark:text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="password"
                    type={showPassword ? "text" : "password"}
                    name="password"
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Masukkan password"
                    className="w-full pl-10 pr-10 h-10 rounded-lg bg-white dark:bg-zinc-900 text-slate-900 dark:text-zinc-100 text-sm placeholder:text-slate-400 dark:placeholder:text-zinc-500 border border-slate-200 dark:border-zinc-800 focus:outline-none focus:border-slate-900 dark:focus:border-zinc-100 transition-colors"
                    disabled={loading}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? "Sembunyikan password" : "Lihat password"}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-zinc-200 transition-colors cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {/* Ingat saya */}
              <label className="flex items-center gap-2.5 cursor-pointer select-none w-fit">
                <input
                  type="checkbox"
                  name="remember"
                  checked={remember}
                  onChange={(e) => setRemember(e.target.checked)}
                  disabled={loading}
                  className="w-4 h-4 rounded border-slate-300 dark:border-zinc-700 accent-[var(--primary,#DC2626)] cursor-pointer"
                />
                <span className="text-xs text-slate-600 dark:text-zinc-300">
                  Ingat saya (7 hari)
                </span>
              </label>

              <div className="pt-2">
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full h-10 rounded-lg text-white font-medium text-sm hover:opacity-95 active:scale-[0.99] disabled:opacity-50 transition-all flex items-center justify-center gap-2 cursor-pointer"
                  style={{
                    backgroundColor: "var(--primary, #DC2626)",
                  }}
                >
                  {loading ? (
                    <span>Memeriksa kredensial...</span>
                  ) : (
                    <>
                      <span>Masuk</span>
                      <ArrowRight className="w-4 h-4" />
                    </>
                  )}
                </button>
              </div>
            </form>
          ) : (
            /* Form Reset Password dengan PIN Owner */
            <form onSubmit={handleResetPassword} className="space-y-3.5">
              <div className="space-y-1.5">
                <label
                  htmlFor="reset-username"
                  className="block text-xs font-medium text-slate-700 dark:text-zinc-300"
                >
                  Username Akun
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-slate-400 dark:text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="reset-username"
                    type="text"
                    value={resetUsername}
                    onChange={(e) => setResetUsername(e.target.value)}
                    placeholder="Masukkan username"
                    className="w-full pl-10 pr-4 h-10 rounded-lg bg-white dark:bg-zinc-900 text-slate-900 dark:text-zinc-100 text-sm placeholder:text-slate-400 dark:placeholder:text-zinc-500 border border-slate-200 dark:border-zinc-800 focus:outline-none focus:border-slate-900 dark:focus:border-zinc-100 transition-colors"
                    disabled={resetLoading}
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="owner-pin"
                  className="block text-xs font-medium text-slate-700 dark:text-zinc-300"
                >
                  PIN Owner (6 Digit)
                </label>
                <div className="relative">
                  <KeyRound className="w-4 h-4 text-slate-400 dark:text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="owner-pin"
                    type="password"
                    inputMode="numeric"
                    maxLength={6}
                    value={ownerPin}
                    onChange={(e) => setOwnerPin(e.target.value.replace(/\D/g, "").slice(0, 6))}
                    placeholder="••••••"
                    className="w-full pl-10 pr-4 h-10 rounded-lg bg-white dark:bg-zinc-900 text-slate-900 dark:text-zinc-100 text-sm font-mono tracking-[0.25em] placeholder:tracking-normal placeholder:text-slate-400 dark:placeholder:text-zinc-500 border border-slate-200 dark:border-zinc-800 focus:outline-none focus:border-slate-900 dark:focus:border-zinc-100 transition-colors"
                    disabled={resetLoading}
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="new-password"
                  className="block text-xs font-medium text-slate-700 dark:text-zinc-300"
                >
                  Password Baru
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 dark:text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="new-password"
                    type={showNewPassword ? "text" : "password"}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Minimal 6 karakter"
                    className="w-full pl-10 pr-10 h-10 rounded-lg bg-white dark:bg-zinc-900 text-slate-900 dark:text-zinc-100 text-sm placeholder:text-slate-400 dark:placeholder:text-zinc-500 border border-slate-200 dark:border-zinc-800 focus:outline-none focus:border-slate-900 dark:focus:border-zinc-100 transition-colors"
                    disabled={resetLoading}
                  />
                  <button
                    type="button"
                    onClick={() => setShowNewPassword((prev) => !prev)}
                    aria-label={showNewPassword ? "Sembunyikan password" : "Lihat password"}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-zinc-200 transition-colors cursor-pointer"
                  >
                    {showNewPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="confirm-password"
                  className="block text-xs font-medium text-slate-700 dark:text-zinc-300"
                >
                  Konfirmasi Password Baru
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 dark:text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="confirm-password"
                    type={showNewPassword ? "text" : "password"}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Ulangi password baru"
                    className="w-full pl-10 pr-4 h-10 rounded-lg bg-white dark:bg-zinc-900 text-slate-900 dark:text-zinc-100 text-sm placeholder:text-slate-400 dark:placeholder:text-zinc-500 border border-slate-200 dark:border-zinc-800 focus:outline-none focus:border-slate-900 dark:focus:border-zinc-100 transition-colors"
                    disabled={resetLoading}
                  />
                </div>
              </div>

              <div className="pt-2 space-y-2.5">
                <button
                  type="submit"
                  disabled={resetLoading}
                  className="w-full h-10 rounded-lg text-white font-medium text-sm hover:opacity-95 active:scale-[0.99] disabled:opacity-50 transition-all flex items-center justify-center gap-2 cursor-pointer"
                  style={{
                    backgroundColor: "var(--primary, #DC2626)",
                  }}
                >
                  {resetLoading ? (
                    <span>Memproses reset...</span>
                  ) : (
                    <>
                      <span>Reset Password</span>
                      <ArrowRight className="w-4 h-4" />
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setError(null);
                    setIsResetMode(false);
                  }}
                  className="w-full h-9 rounded-lg border border-slate-200 dark:border-zinc-800 text-slate-600 dark:text-zinc-300 hover:bg-slate-50 dark:hover:bg-zinc-800 text-xs font-medium transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Kembali ke Masuk</span>
                </button>
              </div>
            </form>
          )}
        </div>
      </section>
    </main>
  );
}