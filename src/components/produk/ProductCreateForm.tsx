"use client";

import React, {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from "react";
import { SATUAN_PATTERNS, unitForProduct } from "@/lib/satuan-options";

export const CREATE_CATEGORY_NAMES = [
  "ATK",
  "Bahan Kue",
  "Beras & Bahan Pokok",
  "Bumbu & Bahan Masakan",
  "Gas & Kebutuhan Dapur",
  "Kebutuhan Rumah Tangga",
  "Kopi Sachet",
  "Makanan & Snack",
  "Mie & Makanan Instant",
  "Minuman",
  "Minuman Sachet",
  "Minyak Gula & Tepung",
  "Obat - Obatan",
  "Perawatan Diri",
  "Rokok",
  "Lainnya",
] as const;

const UNITS = [
  "Pcs",
  "Kg",
  "Gram",
  "Liter",
  "Ml",
  "Sachet",
  "Bungkus",
  "Renceng",
  "Pack",
  "Dus",
  "Karton",
  "Karung",
  "Botol",
  "Kaleng",
  "Galon",
  "Slop",
  "Batang",
  "Strip",
  "Tablet",
  "Lembar",
] as const;

// Sumber pilihan yang sama dengan halaman Pengaturan Satuan.
const PATTERNS = SATUAN_PATTERNS.map((pattern) => ({
  label: pattern.label,
  su: unitForProduct(pattern.satuanStok),
  sb: unitForProduct(pattern.satuanBeli),
  isi: pattern.isi,
}));

export type CreateMode = 1 | 2;

export interface PromoSettings {
  on: boolean;
  t: "gratis" | "paket";
  b: number;
  g: number;
  n: number;
  h: number;
  u: string;
  k: boolean;
  d1: string;
  d2: string;
}

export interface CreateVariantPayload {
  nama: string;
  barcode: string;
  hargaJual: number;
  hargaBeli: number;
  stokAwal: number;
}

export interface CreateProductPayload {
  mode: CreateMode;
  nama: string;
  merek: string;
  kategoriNama: string;
  kategoriId: string | null;
  barcode: string;
  aktif: boolean;
  stokMinimum: number;
  satuanDasar: string;
  satuanBeli: string;
  isiBeli: number;
  satuanJual: Array<{ id: string; u: string; i: number; base: boolean }>;
  harga: Array<{ id: string; u: string; i: number; jual: number; beli: number }>;
  promo: PromoSettings | null;
  variants: CreateVariantPayload[];
}

export interface CreateProductFormHandle {
  setBarcode: (value: string) => void;
  setVariantBarcode: (index: number, value: string) => void;
}

interface CategoryOption {
  id: string;
  nama: string;
}

interface Props {
  categories: CategoryOption[];
  showCost: boolean;
  submitting: boolean;
  initialBarcode?: string;
  onCancel: () => void;
  onSubmit: (payload: CreateProductPayload) => void;
  onRequestScan: (target: "FORM" | "VARIANT", index?: number) => void;
}

interface SaleUnitRow {
  id: string;
  u: string;
  i: number;
  base?: boolean;
  x?: number;
}

interface VariantRow {
  id: string;
  n: string;
  b: string;
  j: number;
  beli: number;
  s: number;
}

const inputCls =
  "w-full border-0 border-b border-[#ececee] bg-transparent px-0 py-2.5 text-[14px] leading-6 text-[#18181b] placeholder:text-[#8a8a92] focus:border-[#18181b] focus:outline-none";
const compactInputCls =
  "w-full border-0 border-b border-[#ececee] bg-transparent px-0 py-1.5 text-[13px] leading-6 text-[#18181b] placeholder:text-[#8a8a92] focus:border-[#18181b] focus:outline-none";
const selectCls = `${inputCls} cursor-pointer`;
const labelCls = "mb-1.5 block text-[13px] font-medium text-[#18181b]";
const hintCls = "mt-1.5 text-[12px] leading-[1.45] text-[#8a8a92]";
const sectionCls = "mt-7 border-t border-[#ececee] pt-7";
const sectionTitleCls = "m-0 text-[18px] font-semibold tracking-[-0.01em] text-[#18181b]";
const sectionSubCls = "mb-5 mt-1 text-[13px] text-[#8a8a92]";
const thCls = "border-b border-[#ececee] px-2 py-1.5 text-left text-[12px] font-medium text-[#8a8a92] first:pl-0 last:pr-0";
const tdCls = "border-b border-[#ececee] px-2 py-1.5 align-middle first:pl-0 last:pr-0";
const redLinkCls =
  "mt-3.5 bg-transparent p-0 text-[13px] font-medium text-[#c8102e] hover:underline cursor-pointer";

const fmt = (n: string | number) =>
  String(n || "")
    .replace(/\D/g, "")
    .replace(/\B(?=(\d{3})+(?!\d))/g, ".");

const rp = (n: number) => `Rp ${(Number(n) || 0).toLocaleString("id-ID")}`;

function newVariant(): VariantRow {
  return { id: `v-${Math.random().toString(36).slice(2, 9)}`, n: "", b: "", j: 0, beli: 0, s: 0 };
}

function digits(value: string) {
  return value.replace(/\D/g, "");
}

function moneyValue(value: number) {
  return value ? fmt(value) : "";
}

function collectBarcodes(data: any): Set<string> {
  const found = new Set<string>();
  const entries = Array.isArray(data?.products) ? data.products : [];
  for (const p of entries) {
    const primary = String(p?.barcode || "").trim();
    if (primary) found.add(primary);
    for (const b of Array.isArray(p?.barcodes) ? p.barcodes : []) {
      const code = String(b?.code || "").trim();
      if (code) found.add(code);
    }
  }
  return found;
}

const ProductCreateForm = forwardRef<CreateProductFormHandle, Props>(function ProductCreateForm(
  { categories, showCost, submitting, initialBarcode = "", onCancel, onSubmit, onRequestScan },
  ref
) {
  const [mode, setMode] = useState<CreateMode>(1);
  const [nama, setNama] = useState("");
  const [merek, setMerek] = useState("");
  const [brandTouched, setBrandTouched] = useState(false);
  const [kategori, setKategori] = useState("");
  const [barcode, setBarcodeState] = useState(digits(initialBarcode));
  const [aktif, setAktif] = useState(true);
  const [patternIdx, setPatternIdx] = useState(0);
  const [su, setSu] = useState<string>(PATTERNS[0].su);
  const [sb, setSb] = useState<string>(PATTERNS[0].sb);
  const [isi, setIsi] = useState<number>(PATTERNS[0].isi);
  const [extras, setExtras] = useState<Array<{ id: string; u: string; i: number }>>([]);
  const [prices, setPrices] = useState<Record<string, { j: number; b: number }>>({});
  const [variants, setVariants] = useState<VariantRow[]>(() => [newVariant(), newVariant()]);
  const [promo, setPromo] = useState<PromoSettings>({
    on: false,
    t: "gratis",
    b: 2,
    g: 1,
    n: 4,
    h: 5000,
    u: "Pcs",
    k: true,
    d1: "",
    d2: "",
  });
  const [stokMinimum, setStokMinimum] = useState(5);
  const [toast, setToast] = useState<string | null>(null);
  const [knownBarcodes, setKnownBarcodes] = useState<Set<string>>(() => new Set());
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const rowSeq = useRef(0);

  const nextRowId = () => `u-${++rowSeq.current}`;

  useEffect(() => {
    let alive = true;
    fetch("/api/products?includeInactive=true")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (alive && data) setKnownBarcodes(collectBarcodes(data));
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    if (initialBarcode) setBarcodeState(digits(initialBarcode));
  }, [initialBarcode]);

  useEffect(() => {
    return () => {
      if (toastTimer.current) clearTimeout(toastTimer.current);
    };
  }, []);

  useImperativeHandle(ref, () => ({
    setBarcode: (value: string) => setBarcodeState(digits(value)),
    setVariantBarcode: (index: number, value: string) =>
      setVariants((prev) =>
        prev.map((row, i) => (i === index ? { ...row, b: digits(value) } : row))
      ),
  }));

  const showToast = (message: string) => {
    setToast(message);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 1800);
  };

  const rows = useMemo<SaleUnitRow[]>(() => {
    const result: SaleUnitRow[] = [{ id: "base", u: su, i: 1, base: true }];
    if (sb !== su && isi > 1) result.push({ id: "buy", u: sb, i: isi });
    for (const extra of extras) {
      result.push({ id: extra.id, u: extra.u, i: extra.i, x: extras.indexOf(extra) });
    }
    return result;
  }, [su, sb, isi, extras]);

  const promoUnits = useMemo(() => Array.from(new Set(rows.map((r) => r.u))), [rows]);
  const promoUnit = promoUnits.includes(promo.u) ? promo.u : promoUnits[0] || "Pcs";
  const lowerSu = su.toLowerCase();

  const updatePrice = (id: string, field: "j" | "b", value: number) => {
    setPrices((prev) => ({ ...prev, [id]: { ...(prev[id] || { j: 0, b: 0 }), [field]: value } }));
  };

  const handleMoneyInput = (
    event: React.ChangeEvent<HTMLInputElement>,
    setter: (value: number) => void
  ) => {
    const el = event.target;
    const raw = el.value;
    const caret = el.selectionStart ?? raw.length;
    const digitsBeforeCaret = raw.slice(0, caret).replace(/\D/g, "").length;
    const clean = raw.replace(/\D/g, "").replace(/^0+(?=\d)/, "");
    setter(clean ? Number(clean) : 0);
    const formatted = fmt(clean);
    requestAnimationFrame(() => {
      let position = 0;
      let seen = 0;
      while (position < formatted.length && seen < digitsBeforeCaret) {
        if (/\d/.test(formatted[position])) seen += 1;
        position += 1;
      }
      try {
        el.setSelectionRange(position, position);
      } catch {
        /* input tidak mendukung selectionRange */
      }
    });
  };

  const choosePattern = (index: number) => {
    const pattern = PATTERNS[index];
    setPatternIdx(index);
    setSu(pattern.su);
    setSb(pattern.sb);
    setIsi(pattern.isi);
    setExtras([]);
  };

  const changeStockUnit = (value: string) => {
    setPatternIdx(PATTERNS.length - 1);
    setSu(value);
    if (sb === value) setIsi(1);
  };

  const changeBuyUnit = (value: string) => {
    setPatternIdx(PATTERNS.length - 1);
    setSb(value);
    if (value === su) setIsi(1);
    else if (isi < 2) setIsi(10);
  };

  const changeMode = (next: CreateMode) => {
    if (next === mode) return;
    setMode(next);
    if (next === 2) setBrandTouched(true);
  };

  const validate = () => {
    const name = nama.trim();
    if (!name) return mode === 2 ? "Nama induk wajib diisi" : "Nama produk wajib diisi";

    const used = new Set<string>();
    const checkBarcode = (value: string) => {
      const code = String(value || "").trim();
      if (!code) return null;
      if (!/^\d{6,14}$/.test(code)) return "Barcode harus 6–14 angka";
      if (knownBarcodes.has(code) || used.has(code)) return `Barcode ${code} sudah dipakai`;
      used.add(code);
      return null;
    };

    if (mode === 1) {
      const error = checkBarcode(barcode);
      if (error) return error;
    } else {
      const filled = variants.filter(
        (v) => v.n.trim() || v.b.trim() || v.j > 0 || v.s > 0 || v.beli > 0
      );
      if (filled.length === 0) return "Isi minimal satu varian";
      if (filled.some((v) => !v.n.trim())) return "Nama varian wajib diisi";
      for (const v of filled) {
        const error = checkBarcode(v.b);
        if (error) return error;
      }
    }
    return null;
  };

  const submit = () => {
    const error = validate();
    if (error) {
      showToast(error);
      return;
    }

    const kategoriId = categories.find((c) => c.nama === kategori)?.id || null;
    const variantPayload: CreateVariantPayload[] =
      mode === 2
        ? variants
            .filter((v) => v.n.trim() || v.b.trim() || v.j > 0 || v.s > 0 || v.beli > 0)
            .map((v) => ({
              nama: v.n.trim(),
              barcode: v.b.trim(),
              hargaJual: v.j || 0,
              hargaBeli: v.beli || 0,
              stokAwal: v.s || 0,
            }))
        : [];

    onSubmit({
      mode,
      nama: nama.trim(),
      merek: merek.trim(),
      kategoriNama: kategori || "",
      kategoriId,
      barcode: barcode.trim(),
      aktif,
      stokMinimum: Number(stokMinimum) || 0,
      satuanDasar: lowerSu,
      satuanBeli: sb,
      isiBeli: sb === su ? 1 : isi,
      satuanJual: rows.map((r) => ({ id: r.id, u: r.u, i: r.i, base: Boolean(r.base) })),
      harga: rows.map((r) => {
        const p = prices[r.id] || { j: 0, b: 0 };
        return { id: r.id, u: r.u, i: r.i, jual: p.j || 0, beli: p.b || 0 };
      }),
      promo: promo.on ? { ...promo, u: promoUnit } : null,
      variants: variantPayload,
    });
  };

  const productNameLabel = mode === 2 ? "Nama Induk / Merek" : "Nama Produk";
  const saveLabel =
    mode === 2
      ? `Simpan ${variants.filter((v) => v.n.trim() || v.b.trim() || v.j > 0 || v.s > 0 || v.beli > 0).length || variants.length} Varian`
      : "Simpan Produk";

  const promoAturan =
    promo.t === "paket"
      ? `${promo.n} ${promoUnit} = ${rp(promo.h)}${promo.k ? " (kelipatan)" : ""}`
      : `Beli ${promo.b} gratis ${promo.g} (${promoUnit}${promo.k ? ", kelipatan" : ""})`;

  const promoPreview =
    promo.t === "paket"
      ? `Pratinjau: beli ${promo.n} ${promoUnit.toLowerCase()} cukup bayar ${rp(promo.h)} (${rp(Math.round(promo.h / promo.n))} per ${promoUnit.toLowerCase()}).${
          (() => {
            const match = rows.find((r) => r.u === promoUnit);
            const normal = match ? Number(prices[match.id]?.j || 0) : 0;
            return normal && normal * promo.n > promo.h
              ? ` Hemat ${rp(normal * promo.n - promo.h)} dari harga biasa.`
              : "";
          })()
        }`
      : `Pratinjau: beli ${promo.b} ${promoUnit.toLowerCase()}, gratis ${promo.g} ${promoUnit.toLowerCase()}. Pelanggan bayar ${promo.b} ${promoUnit.toLowerCase()} dan membawa pulang ${promo.b + promo.g} ${promoUnit.toLowerCase()}.`;

  const kelipatanHint =
    promo.t === "paket"
      ? `Jika aktif, beli ${promo.n * 2} ${promoUnit.toLowerCase()} otomatis jadi ${rp(promo.h * 2)}, dan seterusnya.`
      : `Jika aktif, beli ${promo.b * 2} otomatis gratis ${promo.g * 2}, dan seterusnya.`;

  const dateText = (value: string) => value.split("-").reverse().join("/");
  const promoPeriode =
    promo.d1 && promo.d2
      ? `${dateText(promo.d1)} s/d ${dateText(promo.d2)}`
      : promo.d1
      ? `Mulai ${dateText(promo.d1)}`
      : promo.d2
      ? `Sampai ${dateText(promo.d2)}`
      : "Tanpa batas waktu";

  return (
    <>
    <div
      className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs drawer-backdrop"
      onClick={onCancel}
    >
      {toast && (
        <div className="absolute left-1/2 top-3.5 z-[70] -translate-x-1/2 rounded-lg bg-[#18181b] px-[18px] py-2.5 text-[14px] font-medium text-white">
          {toast}
        </div>
      )}
    </div>
    <div className="create-product-form drawer-panel fixed inset-y-0 right-0 z-50 w-full max-w-[600px] overflow-y-auto border-l border-[#ececee] bg-white text-[#18181b] shadow-2xl">
      <div className="mx-auto max-w-[560px] px-5 pb-8 pt-7">
        <h1 className="m-0 text-[22px] font-semibold tracking-[-0.02em]">Tambah Produk Baru</h1>
        <p className="mb-6 mt-1 text-[14px] text-[#8a8a92]">
          Lengkapi informasi produk. Yang bertanda <span className="text-[#c8102e]">*</span> wajib
          diisi.
        </p>

        <div
          role="tablist"
          aria-label="Jenis input produk"
          className="mb-5 inline-flex rounded-full border border-[#ececee] p-[3px]"
        >
          {([1, 2] as CreateMode[]).map((value) => (
            <button
              key={value}
              type="button"
              role="tab"
              aria-selected={mode === value}
              data-mode={value === 1 ? "single" : "multi"}
              onClick={() => changeMode(value)}
              className={`rounded-full px-4 py-1.5 text-[13px] cursor-pointer transition-colors ${
                mode === value
                  ? "bg-[#18181b] text-white"
                  : "bg-transparent text-[#8a8a92]"
              }`}
            >
              {value === 1 ? "1 Produk" : "Multi Varian"}
            </button>
          ))}
        </div>

        <section>
          <h2 className={sectionTitleCls}>Informasi Produk</h2>
          <p className={sectionSubCls}>Data dasar yang tampil di kasir dan struk belanja.</p>

          <div className="mb-5 last:mb-0">
            <label htmlFor="nama" className={labelCls}>
              {productNameLabel} <span className="text-[#c8102e]">*</span>
            </label>
            <input
              id="nama"
              value={nama}
              onChange={(event) => {
                const value = event.target.value;
                setNama(value);
                if (mode === 1 && !brandTouched) {
                  setMerek(value.trim().split(" ")[0] || "");
                }
              }}
              placeholder={
                mode === 2 ? "Contoh: Cimory" : "Contoh: Indomie Goreng Original 85g"
              }
              className={inputCls}
            />
            <p className={hintCls}>Nama yang akan tampil di kasir dan struk belanja.</p>
          </div>

          <div className={`mb-5 grid gap-5 sm:grid-cols-2 ${mode === 2 ? "hidden" : ""}`}>
            <div>
              <label htmlFor="merek" className={labelCls}>
                Merek
              </label>
              <input
                id="merek"
                value={merek}
                onChange={(event) => {
                  setBrandTouched(true);
                  setMerek(event.target.value);
                }}
                placeholder="Terisi otomatis dari nama"
                className={inputCls}
              />
            </div>
            <div>
              <label htmlFor="kategori" className={labelCls}>
                Kategori Produk
              </label>
              <select
                id="kategori"
                value={kategori}
                onChange={(event) => setKategori(event.target.value)}
                className={selectCls}
              >
                <option value="">Pilih kategori</option>
                {CREATE_CATEGORY_NAMES.map((name) => (
                  <option key={name} value={name}>
                    {name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {mode === 2 && (
            <div className="mb-5">
              <label htmlFor="kategori-multi" className={labelCls}>
                Kategori Produk
              </label>
              <select
                id="kategori-multi"
                value={kategori}
                onChange={(event) => setKategori(event.target.value)}
                className={selectCls}
              >
                <option value="">Pilih kategori</option>
                {CREATE_CATEGORY_NAMES.map((name) => (
                  <option key={name} value={name}>
                    {name}
                  </option>
                ))}
              </select>
            </div>
          )}

          {mode === 1 && (
            <>
              <div className="mb-5">
                <label htmlFor="barcode" className={labelCls}>
                  Barcode Produk
                </label>
                <div className="flex items-end gap-2.5">
                  <input
                    id="barcode"
                    value={barcode}
                    onChange={(event) => setBarcodeState(digits(event.target.value))}
                    placeholder="Ketik / scan barcode"
                    inputMode="numeric"
                    className={inputCls}
                  />
                  <button
                    type="button"
                    onClick={() => onRequestScan("FORM")}
                    className="h-[38px] shrink-0 rounded-lg border border-[#ececee] bg-transparent px-3 text-[13px] text-[#18181b] cursor-pointer"
                    title="Scan kamera"
                  >
                    Scan
                  </button>
                </div>
                <p className={hintCls}>
                  Opsional. Input manual atau tekan ikon kamera untuk scan.
                </p>
              </div>

              <div className="mb-5 grid gap-5 sm:grid-cols-2">
                <div>
                  <label className={labelCls}>Kode Produk (SKU)</label>
                  <input value="Otomatis (PRD-…)" disabled className={`${inputCls} text-[#8a8a92]`} />
                  <p className={hintCls}>Kosongkan agar dibuat otomatis oleh sistem.</p>
                </div>
                <div>
                  <span className={labelCls}>Status Produk</span>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={aktif}
                    onClick={() => setAktif((value) => !value)}
                    className="flex w-full items-center gap-2.5 py-2.5 cursor-pointer"
                  >
                    <span
                      className={`relative h-5 w-[34px] shrink-0 rounded-full transition-colors ${
                        aktif ? "bg-[#18181b]" : "bg-[#ececee]"
                      }`}
                    >
                      <span
                        className={`absolute top-[3px] h-[14px] w-[14px] rounded-full bg-white transition-all ${
                          aktif ? "left-[17px]" : "left-[3px]"
                        }`}
                      />
                    </span>
                    <span className="text-left text-[14px]">
                      {aktif ? "Aktif & tampil di kasir" : "Nonaktif (disembunyikan dari kasir)"}
                    </span>
                  </button>
                </div>
              </div>
            </>
          )}
        </section>

        <section className={sectionCls}>
          <h2 className={sectionTitleCls}>Pengaturan Satuan</h2>
          <p className={sectionSubCls}>Tentukan satuan stok, satuan beli, dan satuan jual.</p>

          <p className="mb-3 mt-0 text-[13px] font-medium">
            1. Produk ini biasanya dibeli dan dijual bagaimana?
          </p>
          <div className="flex flex-wrap gap-2">
            {PATTERNS.map((pattern, index) => (
              <button
                key={pattern.label}
                type="button"
                onClick={() => choosePattern(index)}
                className={`rounded-full border px-3.5 py-2 text-[13px] cursor-pointer ${
                  patternIdx === index
                    ? "border-[#18181b] bg-[#18181b] text-white"
                    : "border-[#ececee] bg-transparent text-[#18181b]"
                }`}
              >
                {pattern.label}
              </button>
            ))}
          </div>

          <p className="mb-3 mt-6 text-[13px] font-medium">2. Atur detailnya</p>
          <div className="mb-2 flex flex-wrap items-baseline gap-x-2.5 gap-y-1 text-[14px] text-[#8a8a92]">
            <label htmlFor="satuan-stok">Stok dihitung per</label>
            <select
              id="satuan-stok"
              value={su}
              onChange={(event) => changeStockUnit(event.target.value)}
              className="w-auto min-w-[90px] border-0 border-b border-[#ececee] bg-transparent py-1.5 text-[14px] text-[#18181b] focus:border-[#18181b] focus:outline-none"
            >
              {UNITS.map((unit) => (
                <option key={unit}>{unit}</option>
              ))}
            </select>
          </div>
          <div className="mb-2 flex flex-wrap items-baseline gap-x-2.5 gap-y-1 text-[14px] text-[#8a8a92]">
            <label htmlFor="satuan-beli">Saya beli per</label>
            <select
              id="satuan-beli"
              value={sb}
              onChange={(event) => changeBuyUnit(event.target.value)}
              className="w-auto min-w-[90px] border-0 border-b border-[#ececee] bg-transparent py-1.5 text-[14px] text-[#18181b] focus:border-[#18181b] focus:outline-none"
            >
              {UNITS.map((unit) => (
                <option key={unit}>{unit}</option>
              ))}
            </select>
            {sb !== su && (
              <span className="inline-flex items-baseline gap-1.5">
                <span>isi</span>
                <input
                  id="isi-beli"
                  type="number"
                  min={1}
                  value={isi}
                  onChange={(event) => setIsi(Math.max(1, Number(event.target.value) || 1))}
                  className="w-20 border-0 border-b border-[#ececee] bg-transparent py-1.5 text-[14px] text-[#18181b] focus:border-[#18181b] focus:outline-none"
                />
                <span>{lowerSu}</span>
              </span>
            )}
          </div>
          <p className="mt-3.5 text-[13px] text-[#8a8a92]">
            {sb === su
              ? `Stok dihitung dan dibeli per ${lowerSu}.`
              : `Stok disimpan dalam ${lowerSu}. Setiap pembelian 1 ${sb.toLowerCase()} akan menambah stok sesuai isi ${sb.toLowerCase()}.`}
          </p>
          <p className={hintCls}>Stok dihitung dengan satuan terkecil agar akurat.</p>

          <p className="mb-3 mt-6 text-[13px] font-medium">
            3. Satuan apa saja yang dijual di kasir?
          </p>
          <div className="-mx-1 overflow-x-auto px-1">
            <table className="w-full min-w-[360px] border-collapse text-[13px]">
              <thead>
                <tr>
                  <th className={thCls}>Satuan</th>
                  <th className={thCls}>Isi ({lowerSu})</th>
                  <th className={thCls}>Konversi</th>
                  <th className={`${thCls} w-7`} />
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.id}>
                    <td className={tdCls}>
                      <span className="font-medium">{row.u}</span>
                      {row.base && <span className="ml-1 text-[11px] text-[#8a8a92]">Dasar</span>}
                    </td>
                    <td className={tdCls}>
                      {row.x !== undefined ? (
                        <input
                          type="number"
                          min={2}
                          value={row.i}
                          onChange={(event) => {
                            const value = Math.max(1, Number(event.target.value) || 1);
                            setExtras((prev) =>
                              prev.map((extra, i) => (i === row.x ? { ...extra, i: value } : extra))
                            );
                          }}
                          className="w-[90px] border-0 border-b border-[#ececee] bg-transparent py-1.5 focus:border-[#18181b] focus:outline-none"
                        />
                      ) : (
                        row.i
                      )}
                    </td>
                    <td className={`${tdCls} text-[#8a8a92]`}>
                      1 {row.u.toLowerCase()} = {row.i} {lowerSu}
                    </td>
                    <td className={tdCls}>
                      {row.x !== undefined && (
                        <button
                          type="button"
                          onClick={() => setExtras((prev) => prev.filter((_, i) => i !== row.x))}
                          className="h-[34px] w-[34px] rounded-lg border border-[#ececee] bg-transparent text-[16px] text-[#18181b] cursor-pointer"
                          aria-label={`Hapus satuan jual ${row.u}`}
                        >
                          ×
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <button
            type="button"
            onClick={() =>
              setExtras((prev) =>
                prev.some((extra) => extra.u === "Pack" && extra.i === 6)
                  ? prev
                  : [...prev, { id: nextRowId(), u: "Pack", i: 6 }]
              )
            }
            className={redLinkCls}
          >
            + Tambah satuan jual
          </button>
        </section>

        {mode === 1 ? (
          <section className={sectionCls}>
            <h2 className={sectionTitleCls}>Pengaturan Harga</h2>
            <p className={sectionSubCls}>Atur harga jual dan harga beli untuk setiap satuan.</p>
            <div className="-mx-1 overflow-x-auto px-1">
              <table className="w-full min-w-[360px] border-collapse text-[13px]">
                <thead>
                  <tr>
                    <th className={thCls}>Satuan</th>
                    <th className={thCls}>Harga Jual</th>
                    <th className={thCls}>Harga Beli</th>
                    <th className={`${thCls} text-right`}>Per {lowerSu}</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row) => {
                    const price = prices[row.id] || { j: 0, b: 0 };
                    return (
                      <tr key={row.id}>
                        <td className={tdCls}>
                          <span className="font-medium">{row.u}</span>
                        </td>
                        <td className={tdCls}>
                          <div className="flex items-center border-b border-[#ececee] focus-within:border-[#18181b]">
                            <span className="pr-1.5 text-[12px] text-[#8a8a92]">Rp</span>
                            <input
                              data-harga={row.id}
                              data-field="jual"
                              inputMode="numeric"
                              placeholder="0"
                              value={moneyValue(price.j)}
                              onChange={(event) =>
                                handleMoneyInput(event, (value) => updatePrice(row.id, "j", value))
                              }
                              className="w-full border-0 bg-transparent py-1.5 text-[13px] focus:outline-none"
                            />
                          </div>
                        </td>
                        <td className={tdCls}>
                          <div className="flex items-center border-b border-[#ececee] focus-within:border-[#18181b]">
                            <span className="pr-1.5 text-[12px] text-[#8a8a92]">Rp</span>
                            <input
                              data-harga={row.id}
                              data-field="beli"
                              disabled={!showCost}
                              title={showCost ? undefined : "Pencatatan harga beli belum aktif"}
                              inputMode="numeric"
                              placeholder="0"
                              value={moneyValue(price.b)}
                              onChange={(event) =>
                                handleMoneyInput(event, (value) => updatePrice(row.id, "b", value))
                              }
                              className="w-full border-0 bg-transparent py-1.5 text-[13px] focus:outline-none"
                            />
                          </div>
                        </td>
                        <td className={`${tdCls} whitespace-nowrap text-right text-[#8a8a92]`}>
                          {rp(Math.round((price.j || 0) / row.i))}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <p className="mt-2.5 text-[12px] leading-[1.45] text-[#8a8a92]">
              Harga jual boleh dikosongkan. Produk tetap bisa disimpan dengan harga Rp 0 dan muncul
              di filter “Tanpa harga” sampai harga diisi.
            </p>
          </section>
        ) : (
          <section className={sectionCls}>
            <h2 className={sectionTitleCls}>Varian &amp; Harga</h2>
            <p className={sectionSubCls}>Isi nama, barcode, harga, dan stok awal setiap varian.</p>
            <div className="-mx-1 overflow-x-auto px-1">
              <table className="w-full min-w-[420px] border-collapse text-[13px]">
                <thead>
                  <tr>
                    <th className={thCls}>Nama varian</th>
                    <th className={thCls}>Barcode</th>
                    <th className={`${thCls} text-right`}>Beli (Rp)</th>
                    <th className={`${thCls} text-right`}>Harga jual (Rp)</th>
                    <th className={`${thCls} text-right`}>Stok awal</th>
                    <th className={`${thCls} w-7`} />
                  </tr>
                </thead>
                <tbody>
                  {variants.map((variant, index) => (
                    <tr key={variant.id}>
                      <td className={tdCls}>
                        <input
                          data-variant={index}
                          data-field="nama"
                          value={variant.n}
                          onChange={(event) =>
                            setVariants((prev) =>
                              prev.map((row, i) =>
                                i === index ? { ...row, n: event.target.value } : row
                              )
                            )
                          }
                          placeholder="Nama varian…"
                          className={compactInputCls}
                        />
                      </td>
                      <td className={tdCls}>
                        <input
                          data-variant={index}
                          data-field="barcode"
                          value={variant.b}
                          onChange={(event) =>
                            setVariants((prev) =>
                              prev.map((row, i) =>
                                i === index ? { ...row, b: digits(event.target.value) } : row
                              )
                            )
                          }
                          placeholder="scan barcode"
                          inputMode="numeric"
                          className={`${compactInputCls} placeholder:text-[#c8102e]`}
                        />
                        <button
                          type="button"
                          onClick={() => onRequestScan("VARIANT", index)}
                          className="mt-1 text-[11px] text-[#8a8a92] hover:text-[#18181b] cursor-pointer"
                        >
                          Scan
                        </button>
                      </td>
                      <td className={tdCls}>
                        <input
                          data-variant={index}
                          data-field="beli"
                          disabled={!showCost}
                          title={showCost ? undefined : "Pencatatan harga beli belum aktif"}
                          inputMode="numeric"
                          placeholder="0"
                          value={moneyValue(variant.beli)}
                          onChange={(event) =>
                            handleMoneyInput(event, (value) =>
                              setVariants((prev) =>
                                prev.map((row, i) =>
                                  i === index ? { ...row, beli: value } : row
                                )
                              )
                            )
                          }
                          className={`${compactInputCls} text-right`}
                        />
                      </td>
                      <td className={tdCls}>
                        <input
                          data-variant={index}
                          data-field="jual"
                          inputMode="numeric"
                          placeholder="0"
                          value={moneyValue(variant.j)}
                          onChange={(event) =>
                            handleMoneyInput(event, (value) =>
                              setVariants((prev) =>
                                prev.map((row, i) => (i === index ? { ...row, j: value } : row))
                              )
                            )
                          }
                          className={`${compactInputCls} text-right`}
                        />
                      </td>
                      <td className={tdCls}>
                        <input
                          data-variant={index}
                          data-field="stok"
                          inputMode="numeric"
                          placeholder="0"
                          value={variant.s ? String(variant.s) : ""}
                          onChange={(event) =>
                            setVariants((prev) =>
                              prev.map((row, i) =>
                                i === index ? { ...row, s: Number(digits(event.target.value)) || 0 } : row
                              )
                            )
                          }
                          className={`${compactInputCls} text-right`}
                        />
                      </td>
                      <td className={tdCls}>
                        {variants.length > 1 && (
                          <button
                            type="button"
                            onClick={() =>
                              setVariants((prev) => prev.filter((_, i) => i !== index))
                            }
                            className="border-0 bg-transparent px-1 text-[16px] text-[#8a8a92] cursor-pointer"
                            aria-label={`Hapus varian ${index + 1}`}
                          >
                            ×
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <button
              type="button"
              onClick={() => setVariants((prev) => [...prev, newVariant()])}
              className={redLinkCls}
            >
              + Tambah varian
            </button>
            <p className="mt-2.5 text-[12px] leading-[1.45] text-[#8a8a92]">
              Harga untuk satuan dasar. Satuan lain (renceng, dus) otomatis = harga × isi. Barcode
              boleh dikosongkan.
            </p>
          </section>
        )}

        <section className={sectionCls}>
          <h2 className={sectionTitleCls}>Pengaturan Promo</h2>
          <p className={sectionSubCls}>Atur promo beli banyak gratis untuk produk ini.</p>

          <button
            id="promo"
            type="button"
            role="switch"
            aria-checked={promo.on}
            onClick={() => setPromo((prev) => ({ ...prev, on: !prev.on }))}
            className="flex items-center gap-2.5 py-2.5 cursor-pointer"
          >
            <span
              className={`relative h-5 w-[34px] shrink-0 rounded-full transition-colors ${
                promo.on ? "bg-[#18181b]" : "bg-[#ececee]"
              }`}
            >
              <span
                className={`absolute top-[3px] h-[14px] w-[14px] rounded-full bg-white transition-all ${
                  promo.on ? "left-[17px]" : "left-[3px]"
                }`}
              />
            </span>
            <span>{promo.on ? "Promo aktif" : "Promo tidak aktif"}</span>
          </button>

          {promo.on && (
            <div className="pt-3">
              <p className="mb-3 mt-0 text-[13px] font-medium">Jenis promo</p>
              <div className="inline-flex flex-wrap gap-2">
                {([
                  ["gratis", "Beli X Gratis Y"],
                  ["paket", "Harga Paket"],
                ] as const).map(([value, label]) => (
                  <button
                    key={value}
                    type="button"
                    onClick={() => setPromo((prev) => ({ ...prev, t: value }))}
                    className={`rounded-full border px-3.5 py-2 text-[13px] cursor-pointer ${
                      promo.t === value
                        ? "border-[#18181b] bg-[#18181b] text-white"
                        : "border-[#ececee] bg-transparent text-[#18181b]"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              <p className="mb-3 mt-6 text-[13px] font-medium">
                {promo.t === "paket"
                  ? `Promo ${rp(promo.h)} untuk ${promo.n} ${promoUnit.toLowerCase()}`
                  : `Promo Beli ${promo.b} Gratis ${promo.g}`}
              </p>

              {promo.t === "gratis" ? (
                <div className="mb-5 grid gap-5 sm:grid-cols-2">
                  <div>
                    <label htmlFor="promo-beli" className={labelCls}>
                      Beli (jumlah)
                    </label>
                    <input
                      id="promo-beli"
                      type="number"
                      min={1}
                      value={promo.b}
                      onChange={(event) =>
                        setPromo((prev) => ({
                          ...prev,
                          b: Math.max(1, Number(event.target.value) || 1),
                        }))
                      }
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label htmlFor="promo-gratis" className={labelCls}>
                      Gratis (jumlah)
                    </label>
                    <input
                      id="promo-gratis"
                      type="number"
                      min={1}
                      value={promo.g}
                      onChange={(event) =>
                        setPromo((prev) => ({
                          ...prev,
                          g: Math.max(1, Number(event.target.value) || 1),
                        }))
                      }
                      className={inputCls}
                    />
                  </div>
                </div>
              ) : (
                <div className="mb-5 grid gap-5 sm:grid-cols-2">
                  <div>
                    <label htmlFor="promo-jumlah" className={labelCls}>
                      Jumlah barang
                    </label>
                    <input
                      id="promo-jumlah"
                      type="number"
                      min={2}
                      value={promo.n}
                      onChange={(event) =>
                        setPromo((prev) => ({
                          ...prev,
                          n: Math.max(2, Number(event.target.value) || 2),
                        }))
                      }
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label htmlFor="promo-harga" className={labelCls}>
                      Harga paket
                    </label>
                    <div className="flex items-center border-b border-[#ececee] focus-within:border-[#18181b]">
                      <span className="pr-1.5 text-[12px] text-[#8a8a92]">Rp</span>
                      <input
                        id="promo-harga"
                        inputMode="numeric"
                        placeholder="0"
                        value={moneyValue(promo.h)}
                        onChange={(event) =>
                          handleMoneyInput(event, (value) =>
                            setPromo((prev) => ({ ...prev, h: value }))
                          )
                        }
                        className="w-full border-0 bg-transparent py-2.5 text-[14px] focus:outline-none"
                      />
                    </div>
                  </div>
                </div>
              )}

              <div className="mb-5">
                <label htmlFor="promo-satuan" className={labelCls}>
                  Satuan Promo
                </label>
                <select
                  id="promo-satuan"
                  value={promoUnit}
                  onChange={(event) => setPromo((prev) => ({ ...prev, u: event.target.value }))}
                  className={selectCls}
                >
                  {promoUnits.map((unit) => (
                    <option key={unit}>{unit}</option>
                  ))}
                </select>
              </div>

              <div className="mb-5">
                <button
                  type="button"
                  role="switch"
                  aria-checked={promo.k}
                  onClick={() => setPromo((prev) => ({ ...prev, k: !prev.k }))}
                  className="flex w-full items-center gap-2.5 cursor-pointer"
                >
                  <span
                    className={`relative h-5 w-[34px] shrink-0 rounded-full transition-colors ${
                      promo.k ? "bg-[#18181b]" : "bg-[#ececee]"
                    }`}
                  >
                    <span
                      className={`absolute top-[3px] h-[14px] w-[14px] rounded-full bg-white transition-all ${
                        promo.k ? "left-[17px]" : "left-[3px]"
                      }`}
                    />
                  </span>
                  <span>Berlaku kelipatan</span>
                </button>
                <p className={hintCls}>{kelipatanHint}</p>
              </div>

              <div className="mb-5 grid gap-5 sm:grid-cols-2">
                <div>
                  <label htmlFor="promo-mulai" className={labelCls}>
                    Mulai
                  </label>
                  <input
                    id="promo-mulai"
                    type="date"
                    value={promo.d1}
                    onChange={(event) => setPromo((prev) => ({ ...prev, d1: event.target.value }))}
                    className={inputCls}
                  />
                </div>
                <div>
                  <label htmlFor="promo-selesai" className={labelCls}>
                    Selesai
                  </label>
                  <input
                    id="promo-selesai"
                    type="date"
                    value={promo.d2}
                    onChange={(event) => setPromo((prev) => ({ ...prev, d2: event.target.value }))}
                    className={inputCls}
                  />
                </div>
              </div>
              <p className="-mt-3 text-[12px] leading-[1.45] text-[#8a8a92]">
                Tanggal boleh dikosongkan jika promo berlaku terus.
              </p>
              <p className="mt-3.5 text-[13px] text-[#8a8a92]">{promoPreview}</p>
            </div>
          )}
        </section>

        <section className={sectionCls}>
          <h2 className={sectionTitleCls}>Pengaturan Stok</h2>
          <p className={sectionSubCls}>Batas minimum untuk peringatan stok menipis.</p>
          <div className="grid gap-5 sm:grid-cols-2">
            <div>
              <label htmlFor="stok-minimum" className={labelCls}>
                Jumlah Stok Minimum
              </label>
              <input
                id="stok-minimum"
                type="number"
                min={0}
                value={stokMinimum}
                onChange={(event) => setStokMinimum(Number(event.target.value) || 0)}
                className={inputCls}
              />
            </div>
            <div>
              <label className={labelCls}>Satuan Stok</label>
              <input value={su} disabled className={`${inputCls} text-[#8a8a92]`} />
            </div>
          </div>
          <p className={hintCls}>Sistem memberi peringatan ketika stok mencapai batas minimum.</p>
        </section>

        <section className={sectionCls}>
          <h2 className={sectionTitleCls}>Ringkasan</h2>
          <p className={sectionSubCls}>Periksa kembali data sebelum disimpan.</p>
          <div className="grid grid-cols-[auto_1fr] gap-x-5 gap-y-2 text-[13px]">
            <div className="col-span-2 mt-2.5 border-t border-[#ececee] pt-3.5 text-[12px] font-semibold uppercase tracking-[0.06em] text-[#8a8a92] first:mt-0 first:border-0 first:pt-0">
              Informasi produk
            </div>
            <span className="text-[#8a8a92]">{mode === 2 ? "Nama induk" : "Nama produk"}</span>
            <div className="min-w-0 break-words font-medium">{nama.trim() || "-"}</div>
            {mode === 1 && (
              <>
                <span className="text-[#8a8a92]">Merek</span>
                <div className="min-w-0 break-words font-medium">{merek.trim() || "-"}</div>
              </>
            )}
            <span className="text-[#8a8a92]">Kategori</span>
            <div className="font-medium">{kategori || "-"}</div>
            {mode === 1 && (
              <>
                <span className="text-[#8a8a92]">Barcode</span>
                <div className="font-medium">{barcode.trim() || "-"}</div>
                <span className="text-[#8a8a92]">Kode (SKU)</span>
                <div className="font-medium">Otomatis (PRD-…)</div>
              </>
            )}
            <span className="text-[#8a8a92]">Status</span>
            <div className="font-medium">
              {aktif ? "Aktif & tampil di kasir" : "Nonaktif"}
            </div>

            <div className="col-span-2 mt-2.5 border-t border-[#ececee] pt-3.5 text-[12px] font-semibold uppercase tracking-[0.06em] text-[#8a8a92]">
              Satuan
            </div>
            <span className="text-[#8a8a92]">Stok dihitung per</span>
            <div className="font-medium">{su}</div>
            <span className="text-[#8a8a92]">Dibeli per</span>
            <div className="font-medium">
              {sb === su ? su : `${sb} (isi ${isi} ${lowerSu})`}
            </div>

            {mode === 2 ? (
              <>
                <div className="col-span-2 mt-2.5 border-t border-[#ececee] pt-3.5 text-[12px] font-semibold uppercase tracking-[0.06em] text-[#8a8a92]">
                  Varian ({variants.filter((v) => v.n.trim() || v.b.trim() || v.j > 0 || v.s > 0 || v.beli > 0).length})
                </div>
                {variants
                  .filter((v) => v.n.trim() || v.b.trim() || v.j > 0 || v.s > 0 || v.beli > 0)
                  .map((variant, index) => (
                    <React.Fragment key={variant.id}>
                      <span className="text-[#8a8a92]">{index + 1}. {variant.n.trim() || "(tanpa nama)"}</span>
                      <div className="font-medium">
                        {rp(variant.j)} · stok awal {variant.s || 0} {lowerSu}
                        {variant.b && <div>Barcode {variant.b}</div>}
                      </div>
                    </React.Fragment>
                  ))}
              </>
            ) : (
              <>
                <span className="text-[#8a8a92]">Dijual di kasir</span>
                <div className="font-medium">
                  {rows
                    .map((row) => (row.base ? `${row.u} (dasar)` : `${row.u} = ${row.i} ${lowerSu}`))
                    .join(", ")}
                </div>

                <div className="col-span-2 mt-2.5 border-t border-[#ececee] pt-3.5 text-[12px] font-semibold uppercase tracking-[0.06em] text-[#8a8a92]">
                  Harga
                </div>
                {rows.map((row) => {
                  const price = prices[row.id] || { j: 0, b: 0 };
                  const jual = price.j || 0;
                  const beli = price.b || 0;
                  const laba = jual - beli;
                  return (
                    <React.Fragment key={row.id}>
                      <span className="text-[#8a8a92]">{row.u}</span>
                      <div className="font-medium">
                        <div>Jual {rp(jual)}</div>
                        <div>Beli {rp(beli)}</div>
                        {jual > 0 && beli > 0 && (
                          <div>
                            Laba {rp(laba)} ({Math.round((laba / beli) * 100)}%)
                          </div>
                        )}
                        {row.i > 1 && jual > 0 && (
                          <div>{rp(Math.round(jual / row.i))} per {lowerSu}</div>
                        )}
                      </div>
                    </React.Fragment>
                  );
                })}
              </>
            )}

            <div className="col-span-2 mt-2.5 border-t border-[#ececee] pt-3.5 text-[12px] font-semibold uppercase tracking-[0.06em] text-[#8a8a92]">
              Promo
            </div>
            <span className="text-[#8a8a92]">Jenis</span>
            <div className="font-medium">
              {promo.on ? (promo.t === "paket" ? "Harga paket" : "Beli gratis") : "Tidak ada"}
            </div>
            {promo.on && (
              <>
                <span className="text-[#8a8a92]">Aturan</span>
                <div className="font-medium">{promoAturan}</div>
                <span className="text-[#8a8a92]">Periode</span>
                <div className="font-medium">{promoPeriode}</div>
              </>
            )}

            <div className="col-span-2 mt-2.5 border-t border-[#ececee] pt-3.5 text-[12px] font-semibold uppercase tracking-[0.06em] text-[#8a8a92]">
              Stok
            </div>
            <span className="text-[#8a8a92]">Stok minimum</span>
            <div className="font-medium">
              {fmt(stokMinimum)} {lowerSu}
            </div>
          </div>
        </section>
      </div>

      <div
        className="sticky bottom-0 z-10 border-t border-[#ececee] bg-white px-[18px] py-3"
        style={{ paddingBottom: "calc(12px + env(safe-area-inset-bottom, 0px))" }}
      >
        <div className="mx-auto flex max-w-[560px] items-center justify-between gap-2.5">
          <button
            type="button"
            onClick={onCancel}
            className="rounded-lg bg-transparent px-[18px] py-[11px] text-[14px] font-medium text-[#8a8a92] cursor-pointer"
          >
            Batal
          </button>
          <button
            type="button"
            onClick={submit}
            disabled={submitting}
            className="rounded-lg bg-[#c8102e] px-6 py-[11px] text-[14px] font-medium text-white cursor-pointer disabled:opacity-50"
          >
            {submitting ? "Menyimpan..." : saveLabel}
          </button>
        </div>
      </div>
    </div>
    </>
  );
});

export default ProductCreateForm;
