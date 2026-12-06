"use client";

import React, {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import { Check, ChevronDown, Search, X } from "lucide-react";

/* ------------------------------------------------------------------ */
/* Wrapper halaman                                                     */
/* ------------------------------------------------------------------ */

export function PageWrap({
  children,
  width = "6xl",
  className = "",
}: {
  children: ReactNode;
  width?: "xl" | "4xl" | "6xl";
  className?: string;
}) {
  const max = width === "xl" ? "max-w-xl" : width === "4xl" ? "max-w-4xl" : "max-w-6xl";
  return (
    <section
      className={`mx-auto flex h-full min-h-0 w-full ${max} flex-col overflow-hidden bg-white p-4 text-slate-900 sm:p-6 ${className}`}
    >
      {children}
    </section>
  );
}

export function PageHead({
  title,
  sub,
  children,
}: {
  title: string;
  sub?: string;
  children?: ReactNode;
}) {
  return (
    <header className="flex shrink-0 flex-wrap items-start justify-between gap-3">
      <div className="min-w-0">
        <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">{title}</h1>
        {sub && <p className="mt-0.5 text-sm text-slate-400">{sub}</p>}
      </div>
      {children && <div className="flex shrink-0 items-center gap-2">{children}</div>}
    </header>
  );
}

/* ------------------------------------------------------------------ */
/* Tombol & input                                                      */
/* ------------------------------------------------------------------ */

export function BtnPrimary({
  children,
  className = "",
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      {...props}
      className={`inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 text-sm font-medium text-white transition-colors hover:bg-slate-700 disabled:bg-slate-200 disabled:text-slate-400 sm:h-9 ${className}`}
    >
      {children}
    </button>
  );
}

export function BtnSecondary({
  children,
  className = "",
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      {...props}
      className={`inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-slate-200 px-3 text-sm text-slate-600 transition-colors hover:bg-slate-50 disabled:opacity-50 sm:h-9 ${className}`}
    >
      {children}
    </button>
  );
}

export function IconBtn({
  label,
  children,
  className = "",
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { label: string }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      {...props}
      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-slate-200 text-slate-600 transition-colors hover:bg-slate-50 disabled:opacity-40 sm:h-9 sm:w-9 ${className}`}
    >
      {children}
    </button>
  );
}

export function SearchField({
  value,
  onChange,
  placeholder,
  className = "",
  onKeyDown,
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  className?: string;
  onKeyDown?: React.KeyboardEventHandler<HTMLInputElement>;
}) {
  return (
    <label
      className={`flex h-10 min-w-0 flex-1 items-center gap-2 rounded-lg border border-slate-200 pl-3 pr-2 transition-colors focus-within:border-slate-400 sm:h-9 ${className}`}
    >
      <Search className="h-4 w-4 shrink-0 text-slate-400" />
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={onKeyDown}
        placeholder={placeholder}
        className="h-full min-w-0 flex-1 border-0 bg-transparent text-base text-slate-900 outline-none placeholder:text-slate-400 sm:text-sm"
      />
    </label>
  );
}

export function UF({
  label,
  value,
  onChange,
  ph,
  type,
  disabled,
  inputMode,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  ph?: string;
  type?: string;
  disabled?: boolean;
  inputMode?: "text" | "numeric" | "decimal" | "tel" | "email";
}) {
  return (
    <label className="block">
      <span className="mb-0.5 block text-xs text-slate-400">{label}</span>
      <input
        type={type || "text"}
        inputMode={inputMode}
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value)}
        placeholder={ph || ""}
        className="h-10 w-full rounded-none border-0 border-b border-slate-200 bg-transparent px-0 text-sm outline-none placeholder:text-slate-300 focus:border-slate-900 disabled:text-slate-300"
      />
    </label>
  );
}

/* ------------------------------------------------------------------ */
/* Tabs & empty state                                                  */
/* ------------------------------------------------------------------ */

export function SmTabs({
  tabs,
  value,
  onChange,
  list = false,
}: {
  tabs: [string, ReactNode][];
  value: string;
  onChange: (id: string) => void;
  list?: boolean;
}) {
  return (
    <nav
      role="tablist"
      className={`mt-3 flex shrink-0 gap-6 overflow-x-auto border-b border-slate-200 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden ${
        list ? "-mx-4 gap-5 px-4 sm:mx-0 sm:gap-6 sm:px-0" : ""
      }`}
    >
      {tabs.map(([id, label]) => {
        const active = value === id;
        return (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(id)}
            className={`-mb-px shrink-0 whitespace-nowrap border-b-2 py-3 text-sm transition-colors sm:py-2.5 ${
              active
                ? "border-slate-900 font-medium text-slate-900"
                : "border-transparent text-slate-500 hover:text-slate-900"
            }`}
          >
            {label}
          </button>
        );
      })}
    </nav>
  );
}

export function SmEmpty({ children }: { children: ReactNode }) {
  return (
    <p className="border-t border-slate-100 py-10 text-center text-sm text-slate-400">
      {children}
    </p>
  );
}

export function TabCount({ n }: { n: number }) {
  return <span className="ml-1 text-slate-400">{n}</span>;
}

/* ------------------------------------------------------------------ */
/* Sheet / drawer                                                      */
/* ------------------------------------------------------------------ */

export function Sheet({
  onClose,
  variant = "drawer",
  wide = false,
  label,
  children,
}: {
  onClose: () => void;
  variant?: "drawer" | "sheet";
  wide?: boolean;
  label?: string;
  children: ReactNode;
}) {
  const [shown, setShown] = useState(false);

  useEffect(() => {
    const raf = requestAnimationFrame(() => setShown(true));
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => {
      cancelAnimationFrame(raf);
      document.removeEventListener("keydown", onKey);
    };
  }, [onClose]);

  // Dirender ke <body> agar lepas dari stacking context halaman
  // dan selalu berada di atas bottom nav.
  if (typeof document === "undefined") return null;

  return createPortal(
    <div className="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-label={label}>
      <div
        onClick={onClose}
        className={`absolute inset-0 bg-slate-900/40 transition-opacity duration-300 ${
          shown ? "opacity-100" : "opacity-0"
        }`}
      />
      {variant === "drawer" ? (
        <aside
          className={`absolute inset-y-0 right-0 flex w-full flex-col bg-white shadow-2xl transition-transform duration-300 ease-out ${
            wide ? "sm:max-w-xl" : "sm:max-w-md"
          } ${shown ? "translate-x-0" : "translate-x-full"}`}
        >
          {children}
        </aside>
      ) : (
        <div className="pointer-events-none absolute inset-0 flex items-end justify-center sm:items-center sm:p-4">
          <div
            className={`pointer-events-auto flex max-h-[92dvh] w-full flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl transition-all duration-300 sm:max-w-md sm:rounded-3xl ${
              shown ? "translate-y-0 opacity-100" : "translate-y-8 opacity-0"
            }`}
          >
            {children}
          </div>
        </div>
      )}
    </div>,
    document.body
  );
}

export function FormSheet({
  title,
  onClose,
  onSave,
  ok,
  label = "Simpan",
  children,
}: {
  title: string;
  onClose: () => void;
  onSave: () => void;
  ok: boolean;
  label?: string;
  children: ReactNode;
}) {
  return (
    <Sheet variant="sheet" onClose={onClose} label={title}>
      <div className="flex shrink-0 items-start justify-between px-5 pt-5">
        <h2 className="text-base font-semibold">{title}</h2>
        <button
          type="button"
          aria-label="Tutup"
          onClick={onClose}
          className="-mr-1 flex h-8 w-8 items-center justify-center text-2xl leading-none text-slate-400 hover:text-slate-700"
        >
          ×
        </button>
      </div>
      <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-5 py-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {children}
      </div>
      <div className="flex shrink-0 gap-2 px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-2">
        <button
          type="button"
          onClick={onClose}
          className="h-11 flex-1 rounded-xl text-sm text-slate-500 hover:bg-slate-50"
        >
          Batal
        </button>
        <button
          type="button"
          disabled={!ok}
          onClick={onSave}
          className="h-11 flex-[2] rounded-xl bg-slate-900 text-sm font-medium text-white hover:bg-slate-700 disabled:bg-slate-200 disabled:text-slate-400"
        >
          {label}
        </button>
      </div>
    </Sheet>
  );
}

export function SheetClose({ onClose }: { onClose: () => void }) {
  return (
    <button
      type="button"
      aria-label="Tutup"
      onClick={onClose}
      className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700"
    >
      <X className="h-5 w-5" />
    </button>
  );
}

/* ------------------------------------------------------------------ */
/* Popover & menu                                                      */
/* ------------------------------------------------------------------ */

export function Popover({
  open,
  onClose,
  width = "w-56",
  children,
}: {
  open: boolean;
  onClose: () => void;
  width?: string;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [up, setUp] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onPointer = (e: PointerEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) onClose();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open, onClose]);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!open || !el || !el.offsetParent) return;
    const parent = (el.offsetParent as HTMLElement).getBoundingClientRect();
    const scroll = el.closest("[data-scroll]")?.getBoundingClientRect();
    const bottom = scroll ? scroll.bottom : window.innerHeight;
    const top = scroll ? scroll.top : 0;
    const need = el.offsetHeight + 8;
    setUp(parent.bottom + need > bottom && parent.top - need > top);
  }, [open]);

  if (!open) return null;

  return (
    <div
      ref={ref}
      className={`absolute right-0 z-20 max-w-[calc(100vw-2rem)] ${width} ${
        up ? "bottom-full mb-2" : "top-full mt-2"
      } rounded-2xl border border-slate-200 bg-white p-2 shadow-lg`}
    >
      {children}
    </div>
  );
}

export function MenuItem({
  icon: Icon,
  children,
  onClick,
  danger = false,
  disabled = false,
}: {
  icon?: React.ComponentType<{ className?: string }>;
  children: ReactNode;
  onClick?: () => void;
  danger?: boolean;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-[15px] hover:bg-slate-100 disabled:opacity-40 ${
        danger ? "text-red-600 hover:bg-red-50" : "text-slate-800"
      }`}
    >
      {Icon && (
        <Icon className={`h-[18px] w-[18px] ${danger ? "text-red-600" : "text-slate-500"}`} />
      )}
      {children}
    </button>
  );
}

export function MenuDivider() {
  return <div className="my-1.5 border-t border-slate-100" />;
}

/* ------------------------------------------------------------------ */
/* Select custom                                                       */
/* ------------------------------------------------------------------ */

export interface SelectOption {
  value: string;
  label: string;
}

export function Select({
  value,
  onChange,
  options,
  id,
  line = false,
  placeholder = "Pilih",
  disabled = false,
  ariaLabel,
  className = "",
}: {
  value: string;
  onChange: (v: string) => void;
  options: (string | SelectOption)[];
  id?: string;
  line?: boolean;
  placeholder?: string;
  disabled?: boolean;
  ariaLabel?: string;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const [up, setUp] = useState(false);
  const [cursor, setCursor] = useState(0);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointer = (e: PointerEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", onPointer);
    return () => document.removeEventListener("pointerdown", onPointer);
  }, [open]);

  const items: SelectOption[] = options.map((o) =>
    typeof o === "string" ? { value: o, label: o } : o
  );
  const selected = items.find((i) => i.value === value);

  const show = () => {
    if (!ref.current) return;
    const box = ref.current.getBoundingClientRect();
    setUp(window.innerHeight - box.bottom < 250 && box.top > window.innerHeight - box.bottom);
    setCursor(Math.max(0, items.findIndex((i) => i.value === value)));
    setOpen(true);
  };

  const choose = (opt: SelectOption) => {
    onChange(opt.value);
    setOpen(false);
  };

  return (
    <div ref={ref} className={`relative ${className}`}>
      <button
        type="button"
        id={id}
        role="combobox"
        disabled={disabled}
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => (open ? setOpen(false) : show())}
        onKeyDown={(e) => {
          if (e.key === "Escape" && open) {
            e.stopPropagation();
            setOpen(false);
          } else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
            e.preventDefault();
            if (!open) return show();
            setCursor((c) => (c + (e.key === "ArrowDown" ? 1 : -1) + items.length) % items.length);
          } else if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            if (open) choose(items[cursor]);
            else show();
          }
        }}
        className={
          line
            ? "mt-1 flex w-full items-center justify-between gap-2 border-0 border-b border-slate-200 bg-transparent py-2.5 text-left text-base outline-none focus:border-slate-900"
            : "flex h-10 w-full items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-3 text-left text-sm hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 sm:h-9"
        }
      >
        <span className={`truncate ${selected ? "" : "text-slate-400"}`}>
          {selected ? selected.label : placeholder}
        </span>
        <ChevronDown
          className={`h-4 w-4 shrink-0 text-slate-500 transition-transform ${open ? "rotate-180" : ""}`}
        />
      </button>

      {open && (
        <ul
          role="listbox"
          className={`absolute inset-x-0 z-30 max-h-60 overflow-auto rounded-xl border border-slate-200 bg-white p-1 shadow-lg [scrollbar-width:none] [&::-webkit-scrollbar]:hidden ${
            up ? "bottom-full mb-1.5" : "top-full mt-1.5"
          }`}
        >
          {items.map((opt, i) => (
            <li key={opt.value} role="presentation">
              <button
                type="button"
                role="option"
                aria-selected={opt.value === value}
                onClick={() => choose(opt)}
                onMouseEnter={() => setCursor(i)}
                className={`flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-sm ${
                  i === cursor ? "bg-slate-100" : ""
                } ${opt.value === value ? "font-medium text-slate-900" : "text-slate-700"}`}
              >
                <span className="truncate">{opt.label}</span>
                {opt.value === value && <Check className="h-4 w-4 shrink-0 text-slate-500" />}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}