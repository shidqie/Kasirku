"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { CheckCircle2, Moon, Sun, WifiOff } from "lucide-react";
import { useTheme } from "@/components/shared/ThemeProvider";
import { useOffline } from "@/components/offline/OfflineProvider";
import { PAGE_TITLES, pageFromPath } from "./nav";

const BULAN = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "Mei",
  "Jun",
  "Jul",
  "Agu",
  "Sep",
  "Okt",
  "Nov",
  "Des",
];

function formatStamp(d: Date) {
  const tgl = `${d.getDate()} ${BULAN[d.getMonth()]} ${d.getFullYear()}`;
  const jam = `${String(d.getHours()).padStart(2, "0")}.${String(d.getMinutes()).padStart(2, "0")}`;
  return `${tgl} ${jam}`;
}

export function AppHeader({ storeName }: { storeName: string }) {
  const pathname = usePathname();
  const { resolvedTheme, toggleTheme } = useTheme();
  const { isOnline } = useOffline();
  const [now, setNow] = useState<Date | null>(null);
  const [open, setOpen] = useState(false);
  const popRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setNow(new Date());
    const t = setInterval(() => setNow(new Date()), 30_000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    if (!open) return;
    const onPointer = (e: PointerEvent) => {
      if (popRef.current && !popRef.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const page = pageFromPath(pathname);
  const title = page ? PAGE_TITLES[page] : "Dashboard";
  const dark = resolvedTheme === "dark";

  return (
    <header className="relative z-20 flex h-12 shrink-0 items-center justify-between gap-3 border-b border-slate-100 bg-white px-4">
      <div className="flex min-w-0 items-center gap-1.5 text-sm">
        <img
          src="/logo.png"
          alt={storeName || "Toko Gagan"}
          className="h-5 w-5 shrink-0 rounded-md object-contain"
        />
        <span className="truncate text-slate-400">{storeName || "Toko Gagan"}</span>
        <span aria-hidden="true" className="text-slate-300">
          /
        </span>
        <span className="truncate font-semibold text-slate-900">{title}</span>
      </div>

      <div className="flex shrink-0 items-center gap-1">
        <div ref={popRef} className="relative">
          <button
            type="button"
            aria-haspopup="dialog"
            aria-expanded={open}
            onClick={() => setOpen((v) => !v)}
            className="flex h-9 items-center gap-1.5 rounded-full px-2.5 text-xs text-slate-400 outline-none transition-colors hover:bg-slate-100 focus-visible:ring-2 focus-visible:ring-slate-900"
          >
            <span className="relative flex h-1.5 w-1.5">
              {isOnline && (
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-60" />
              )}
              <span
                className={`relative inline-flex h-1.5 w-1.5 rounded-full ${
                  isOnline ? "bg-emerald-500" : "bg-slate-300"
                }`}
              />
            </span>
            {isOnline ? "Online" : "Offline"}
          </button>

          {open && (
            <div
              role="dialog"
              aria-label="Status koneksi"
              className="absolute right-0 top-full z-30 mt-2 w-[min(20rem,calc(100vw-2rem))] overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-lg"
            >
              <div className="flex items-start gap-2.5 px-4 py-3">
                <span className={isOnline ? "text-emerald-500" : "text-slate-400"}>
                  {isOnline ? (
                    <CheckCircle2 className="mt-0.5 h-5 w-5" />
                  ) : (
                    <WifiOff className="mt-0.5 h-5 w-5" />
                  )}
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-semibold">
                    {isOnline ? "Koneksi Online" : "Koneksi Offline"}
                  </p>
                  <p className="text-sm text-slate-500">
                    {isOnline
                      ? "Data otomatis tersinkron ke server."
                      : "Data disimpan di perangkat dan diupload saat online."}
                  </p>
                </div>
              </div>
              <p className="border-t border-slate-100 px-4 py-5 text-center text-sm text-slate-400">
                Tidak ada data offline yang menunggu diupload.
              </p>
            </div>
          )}
        </div>

        <button
          type="button"
          aria-label={dark ? "Mode terang" : "Mode gelap"}
          aria-pressed={dark}
          title={dark ? "Mode terang" : "Mode gelap"}
          onClick={toggleTheme}
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-slate-500 outline-none transition-[background-color,transform,color] duration-200 hover:bg-slate-100 focus-visible:ring-2 focus-visible:ring-slate-900 active:scale-90"
        >
          {dark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
        </button>
      </div>
    </header>
  );
}
