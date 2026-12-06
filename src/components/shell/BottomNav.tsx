"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { X, Zap, QrCode, FilePlus2, Tag, ShoppingCart, type LucideIcon } from "lucide-react";
import { LAINNYA_PAGES, NAV_SLOTS, pageFromPath } from "./nav";

type ActionId = "quick-qris" | "tambah-piutang" | "cek-harga" | "pos-kasir";

interface NavAction {
  id: ActionId;
  label: [string, string];
  x: number;
  y: number;
  d: number;
  icon: LucideIcon;
}

const ACTIONS: NavAction[] = [
  { id: "quick-qris", label: ["Quick", "QRIS"], x: -118, y: -49, d: 70, icon: QrCode },
  { id: "tambah-piutang", label: ["Tambah", "Piutang"], x: -49, y: -118, d: 30, icon: FilePlus2 },
  { id: "cek-harga", label: ["Cek", "Harga"], x: 49, y: -118, d: 30, icon: Tag },
  { id: "pos-kasir", label: ["POS", "Kasir"], x: 118, y: -49, d: 70, icon: ShoppingCart },
];

// Warna nav (light / dark) dibuat satu sumber supaya sisi kiri-kanan dan lekukan tengah selalu sama.
const NAV_BG = "bg-white dark:bg-[#202B3A]";
const NAV_BORDER = "border-slate-200 dark:border-[#344256]";

export function BottomNav() {
  const pathname = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  const page = pageFromPath(pathname);
  const active = page && LAINNYA_PAGES.includes(page) ? "lainnya" : page;

  const go = (href: string) => {
    setOpen(false);
    router.push(href);
  };

  const runAction = (id: ActionId) => {
    setOpen(false);
    if (id === "quick-qris") return go("/kasir?qris=1");
    if (id === "tambah-piutang") return go("/member?tambah=1");
    if (id === "cek-harga") return go("/owner/produk");
    return go("/kasir");
  };

  const left = NAV_SLOTS.slice(0, 2);
  const right = NAV_SLOTS.slice(2);

  return (
    <>
      <div
        aria-hidden="true"
        onClick={() => setOpen(false)}
        className={`fixed inset-0 z-30 bg-slate-900/60 transition-opacity duration-300 ease-out ${
          open ? "opacity-100" : "pointer-events-none opacity-0"
        }`}
      />
      <nav aria-label="Navigasi utama" className="relative z-40 shrink-0">
        <ul className="mx-auto flex h-[68px] max-w-xl items-stretch">
          {left.map((item) => {
            const Icon = item.icon;
            const on = active === item.id;
            return (
              <li key={item.id} className={`min-w-0 flex-1 border-t ${NAV_BORDER} ${NAV_BG}`}>
                <button
                  type="button"
                  aria-label={item.label}
                  aria-current={on ? "page" : undefined}
                  onClick={() => go(item.href)}
                  className={`flex h-full w-full min-w-0 flex-col items-center justify-end gap-1 px-1 pb-2 text-[11px] font-medium outline-none transition-[color,transform] duration-200 active:scale-95 focus-visible:text-slate-900 ${
                    on ? "font-semibold text-slate-900" : "text-slate-400 hover:text-slate-900"
                  }`}
                >
                  <Icon className="h-6 w-6 shrink-0" strokeWidth={on ? 2.1 : 1.8} />
                  <span className="w-full truncate text-center leading-none">{item.label}</span>
                </button>
              </li>
            );
          })}

          <li className="relative w-[124px] shrink-0">
            <svg
              aria-hidden="true"
              viewBox="0 0 124 68"
              preserveAspectRatio="none"
              className="pointer-events-none absolute inset-0 h-full w-full overflow-visible fill-white dark:fill-[#202B3A]"
            >
              <path d="M-1 0H0C26 0 30 44 62 44C94 44 98 0 124 0H125V68H-1Z" />
              <path
                d="M-1 0H0C26 0 30 44 62 44C94 44 98 0 124 0H125"
                fill="none"
                strokeWidth={1}
                vectorEffect="non-scaling-stroke"
                className="stroke-slate-200 dark:stroke-[#344256]"
              />
            </svg>

            <div className="absolute left-1/2 top-0 h-0 w-0">
              <div role="menu" aria-label="Quick Action" className="contents">
                {ACTIONS.map((action) => {
                  const Icon = action.icon;
                  return (
                    <button
                      key={action.id}
                      type="button"
                      role="menuitem"
                      tabIndex={open ? 0 : -1}
                      aria-hidden={open ? undefined : "true"}
                      onClick={() => runAction(action.id)}
                      className={`absolute left-0 top-0 -ml-[34px] -mt-[34px] flex h-[68px] w-[68px] flex-col items-center justify-center gap-1 rounded-full border border-slate-200 bg-white px-1 text-xs font-medium leading-[1.15] text-slate-900 shadow-[0_6px_20px_rgba(15,23,42,0.18)] outline-none will-change-transform hover:border-slate-300 focus-visible:ring-2 focus-visible:ring-white dark:border-[#344256] dark:bg-[#283548] dark:text-zinc-100 dark:hover:border-[#475870] ${
                        open ? "opacity-100" : "pointer-events-none opacity-0"
                      }`}
                      style={{
                        transform: open
                          ? `translate(${action.x}px,${action.y}px) scale(1)`
                          : "translate(0px,0px) scale(.3)",
                        transition: open
                          ? `transform 420ms cubic-bezier(.34,1.45,.64,1) ${action.d}ms, opacity 240ms ease ${action.d}ms`
                          : "transform 220ms cubic-bezier(.4,0,.2,1), opacity 150ms ease",
                      }}
                    >
                      <Icon className="h-5 w-5" />
                      <span className="text-center">
                        {action.label[0]}
                        <br />
                        {action.label[1]}
                      </span>
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                aria-label={open ? "Tutup Quick Action" : "Buka Quick Action"}
                aria-haspopup="menu"
                aria-expanded={open}
                onClick={() => setOpen((v) => !v)}
                className="absolute left-0 top-0 -ml-7 -mt-6 flex h-14 w-14 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-900 ring-[6px] ring-white outline-none transition-[background-color,transform] duration-200 hover:bg-slate-50 active:scale-95 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-8 focus-visible:outline-slate-900 dark:border-[#344256] dark:bg-[#283548] dark:text-zinc-100 dark:ring-[#202B3A] dark:hover:bg-[#344256] dark:focus-visible:outline-zinc-200"
              >
                <span
                  className={`absolute inset-0 flex items-center justify-center transition-[transform,opacity] duration-300 ease-[cubic-bezier(.4,0,.2,1)] ${
                    open ? "rotate-90 scale-50 opacity-0" : "rotate-0 scale-100 opacity-100"
                  }`}
                >
                  <Zap className="h-6 w-6" />
                </span>
                <span
                  className={`absolute inset-0 flex items-center justify-center transition-[transform,opacity] duration-300 ease-[cubic-bezier(.4,0,.2,1)] ${
                    open ? "rotate-0 scale-100 opacity-100" : "-rotate-90 scale-50 opacity-0"
                  }`}
                >
                  <X className="h-7 w-7" />
                </span>
              </button>
            </div>

            <span
              aria-hidden="true"
              className={`pointer-events-none absolute inset-x-0 bottom-2 whitespace-nowrap text-center text-[11px] font-medium leading-none text-slate-400 transition-opacity ${
                open ? "opacity-0" : "opacity-100"
              }`}
            >
              Quick Action
            </span>
          </li>

          {right.map((item) => {
            const Icon = item.icon;
            const on = active === item.id;
            return (
              <li key={item.id} className={`min-w-0 flex-1 border-t ${NAV_BORDER} ${NAV_BG}`}>
                <button
                  type="button"
                  aria-label={item.label}
                  aria-current={on ? "page" : undefined}
                  onClick={() => go(item.href)}
                  className={`flex h-full w-full min-w-0 flex-col items-center justify-end gap-1 px-1 pb-2 text-[11px] font-medium outline-none transition-[color,transform] duration-200 active:scale-95 focus-visible:text-slate-900 ${
                    on ? "font-semibold text-slate-900" : "text-slate-400 hover:text-slate-900"
                  }`}
                >
                  <Icon className="h-6 w-6 shrink-0" strokeWidth={on ? 2.1 : 1.8} />
                  <span className="w-full truncate text-center leading-none">{item.label}</span>
                </button>
              </li>
            );
          })}
        </ul>
      </nav>
    </>
  );
}