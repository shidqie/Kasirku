"use client";

import { useEffect, useMemo, useState } from "react";
import { Plus, RefreshCw, Search, Tag } from "lucide-react";
import { useToast } from "@/components/shared/ToastProvider";
import { PageWrap, FormSheet, UF, Select } from "@/components/ui/proto";
import { PromoRuleDTO, TipePromo } from "@/lib/promo";
import { formatRupiah } from "@/lib/formatters";

interface ProductOption {
  id: string;
  nama: string;
  barcode?: string | null;
  satuanDasar: string;
}

interface CategoryOption {
  id: string;
  nama: string;
}

const JENIS: { value: TipePromo; label: string }[] = [
  { value: "BELI_X_GRATIS_Y", label: "Beli 1 Gratis 1" },
  { value: "HARGA_PAKET", label: "Harga Paket" },
  { value: "DISKON_PERSEN", label: "Diskon Persen" },
  { value: "DISKON_NOMINAL", label: "Potongan Nominal" },
];

const GP =
  "lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_minmax(0,1.2fr)_minmax(0,1.2fr)_6rem_8rem]";

const LNK = "text-sm text-slate-700 underline underline-offset-4 hover:text-slate-900";

const num = (v: string) => Number(v) > 0;

interface FormState {
  id: string | null;
  nama: string;
  tipe: TipePromo;
  target: string;
  minQty: string;
  bonusQty: string;
  bonusProdukId: string;
  diskonPersen: string;
  diskonNominal: string;
  hargaPaket: string;
  berlakuKelipatan: boolean;
  mulaiPada: string;
  berakhirPada: string;
  aktif: boolean;
}

const EMPTY: FormState = {
  id: null,
  nama: "",
  tipe: "BELI_X_GRATIS_Y",
  target: "",
  minQty: "1",
  bonusQty: "1",
  bonusProdukId: "",
  diskonPersen: "",
  diskonNominal: "",
  hargaPaket: "",
  berlakuKelipatan: true,
  mulaiPada: "",
  berakhirPada: "",
  aktif: true,
};

function toDateInput(d: string | Date | null | undefined): string {
  if (!d) return "";
  const dt = new Date(d);
  if (Number.isNaN(dt.getTime())) return "";
  return dt.toISOString().slice(0, 10);
}

function targetLabel(p: PromoRuleDTO): string {
  if (p.produk) return p.produk.nama;
  if (p.kategori) return `Kategori: ${p.kategori.nama}`;
  return "Semua produk";
}

function aturanLabel(p: PromoRuleDTO): string {
  switch (p.tipe) {
    case "BELI_X_GRATIS_Y":
      return `Beli ${p.minQty} Gratis ${p.bonusQty}`;
    case "HARGA_PAKET":
      return `${p.minQty} item = ${formatRupiah(p.hargaPaket)}`;
    case "DISKON_PERSEN":
      return `Diskon ${p.diskonPersen}%`;
    case "DISKON_NOMINAL":
      return `Potongan ${formatRupiah(p.diskonNominal)}`;
    default:
      return p.nama;
  }
}

function FormField({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <span className="mb-0.5 block text-xs text-slate-400">{label}</span>
      {children}
    </div>
  );
}

export default function PromoPage() {
  const toast = useToast();
  const [promos, setPromos] = useState<PromoRuleDTO[]>([]);
  const [products, setProducts] = useState<ProductOption[]>([]);
  const [categories, setCategories] = useState<CategoryOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<"semua" | "aktif" | "nonaktif">("semua");
  const [form, setForm] = useState<FormState | null>(null);
  const [deleting, setDeleting] = useState<PromoRuleDTO | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const fetchData = async () => {
    try {
      setLoading(true);
      const [pRes, prodRes, catRes] = await Promise.all([
        fetch("/api/promos"),
        fetch("/api/products"),
        fetch("/api/categories"),
      ]);
      const [pData, prodData, catData] = await Promise.all([
        pRes.json(),
        prodRes.json(),
        catRes.json(),
      ]);
      setPromos(pData.promos || []);
      setProducts(prodData.products || []);
      setCategories(catData.categories || []);
    } catch {
      toast.error("Gagal memuat data aturan promo.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const targetOptions = useMemo(
    () => [
      { value: "", label: "Semua produk" },
      ...categories.map((c) => ({ value: `cat:${c.id}`, label: `Kategori: ${c.nama}` })),
      ...products.map((p) => ({ value: `prod:${p.id}`, label: p.nama })),
    ],
    [categories, products]
  );

  const bonusOptions = useMemo(
    () => [
      { value: "", label: "Sama dengan produk yang dibeli" },
      ...products.map((p) => ({ value: p.id, label: p.nama })),
    ],
    [products]
  );

  const rows = useMemo(() => {
    const k = search.trim().toLowerCase();
    return promos.filter((p) => {
      if (filter === "aktif" && !p.aktif) return false;
      if (filter === "nonaktif" && p.aktif) return false;
      if (!k) return true;
      return `${p.nama} ${targetLabel(p)}`.toLowerCase().includes(k);
    });
  }, [promos, filter, search]);

  const countAktif = promos.filter((p) => p.aktif).length;
  const countNonaktif = promos.length - countAktif;

  const openAdd = () => setForm({ ...EMPTY });
  const openEdit = (p: PromoRuleDTO) =>
    setForm({
      id: p.id,
      nama: p.nama,
      tipe: p.tipe,
      target: p.produkId ? `prod:${p.produkId}` : p.kategoriId ? `cat:${p.kategoriId}` : "",
      minQty: String(p.minQty ?? 1),
      bonusQty: String(p.bonusQty ?? 1),
      bonusProdukId: p.bonusProdukId || "",
      diskonPersen: p.diskonPersen ? String(p.diskonPersen) : "",
      diskonNominal: p.diskonNominal ? String(p.diskonNominal) : "",
      hargaPaket: p.hargaPaket ? String(p.hargaPaket) : "",
      berlakuKelipatan: p.berlakuKelipatan,
      mulaiPada: toDateInput(p.mulaiPada),
      berakhirPada: toDateInput(p.berakhirPada),
      aktif: p.aktif,
    });

  const set = (key: keyof FormState, value: string | boolean) =>
    setForm((f) => (f ? { ...f, [key]: value } : f));

  const canSave = (() => {
    if (!form || !form.nama.trim()) return false;
    if (form.tipe === "BELI_X_GRATIS_Y") return num(form.minQty) && num(form.bonusQty);
    if (form.tipe === "HARGA_PAKET") return num(form.minQty) && num(form.hargaPaket);
    if (form.tipe === "DISKON_PERSEN")
      return num(form.diskonPersen) && Number(form.diskonPersen) <= 100;
    return num(form.diskonNominal);
  })();

  const save = async () => {
    if (!form || !canSave || submitting) return;
    setSubmitting(true);
    try {
      const payload = {
        nama: form.nama.trim(),
        tipe: form.tipe,
        produkId: form.target.startsWith("prod:") ? form.target.slice(5) : null,
        kategoriId: form.target.startsWith("cat:") ? form.target.slice(4) : null,
        minQty: Number(form.minQty) || 1,
        bonusQty: form.tipe === "BELI_X_GRATIS_Y" ? Number(form.bonusQty) || 0 : 0,
        bonusProdukId:
          form.tipe === "BELI_X_GRATIS_Y" && form.bonusProdukId ? form.bonusProdukId : null,
        diskonPersen: form.tipe === "DISKON_PERSEN" ? Number(form.diskonPersen) || 0 : 0,
        diskonNominal: form.tipe === "DISKON_NOMINAL" ? Number(form.diskonNominal) || 0 : 0,
        hargaPaket: form.tipe === "HARGA_PAKET" ? Number(form.hargaPaket) || 0 : 0,
        berlakuKelipatan: form.berlakuKelipatan,
        mulaiPada: form.mulaiPada || null,
        berakhirPada: form.berakhirPada || null,
        aktif: form.aktif,
      };
      const res = await fetch(form.id ? `/api/promos/${form.id}` : "/api/promos", {
        method: form.id ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error || "Gagal menyimpan aturan promo");
      toast.success(
        form.id ? "Aturan diperbarui." : `Aturan ${form.nama.trim()} ditambahkan.`
      );
      setForm(null);
      fetchData();
    } catch (err: any) {
      toast.error(err?.message || "Gagal menyimpan aturan promo");
    } finally {
      setSubmitting(false);
    }
  };

  const toggle = async (p: PromoRuleDTO) => {
    try {
      const res = await fetch(`/api/promos/${p.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ aktif: !p.aktif }),
      });
      if (!res.ok) throw new Error("Gagal mengubah status promo");
      setPromos((prev) => prev.map((x) => (x.id === p.id ? { ...x, aktif: !x.aktif } : x)));
      toast.success(`${p.nama} ${p.aktif ? "dinonaktifkan." : "diaktifkan."}`);
    } catch (err: any) {
      toast.error(err?.message || "Gagal mengubah status promo");
    }
  };

  const confirmDelete = async () => {
    if (!deleting || submitting) return;
    setSubmitting(true);
    try {
      const res = await fetch(`/api/promos/${deleting.id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Gagal menghapus aturan promo");
      toast.success(`${deleting.nama} dihapus.`);
      setDeleting(null);
      fetchData();
    } catch (err: any) {
      toast.error(err?.message || "Gagal menghapus aturan promo");
    } finally {
      setSubmitting(false);
    }
  };

  const chip = (
    id: typeof filter,
    label: string,
    n: number,
    on: string,
    off: string
  ) => (
    <button
      key={id}
      type="button"
      onClick={() => setFilter(id)}
      aria-pressed={filter === id}
      className={`flex h-10 items-center gap-2 rounded-full border px-4 text-sm transition-colors ${
        filter === id ? on : off
      }`}
    >
      {label}
      <span className="opacity-70">{n}</span>
    </button>
  );

  const sw = (p: PromoRuleDTO) => (
    <button
      type="button"
      role="switch"
      aria-checked={p.aktif}
      aria-label={`Status ${p.nama}`}
      onClick={() => toggle(p)}
      className="flex items-center gap-2 text-xs"
    >
      <span
        className={`flex h-5 w-9 items-center rounded-full p-0.5 transition-colors ${
          p.aktif ? "bg-slate-900" : "bg-slate-300"
        }`}
      >
        <span
          className={`h-4 w-4 rounded-full bg-white transition-transform ${
            p.aktif ? "translate-x-4" : ""
          }`}
        />
      </span>
      <span className={p.aktif ? "text-emerald-700" : "text-slate-400"}>
        {p.aktif ? "Aktif" : "Nonaktif"}
      </span>
    </button>
  );

  const acts = (p: PromoRuleDTO) => (
    <div className="flex items-center gap-3">
      <button type="button" onClick={() => openEdit(p)} className={LNK}>
        Edit
      </button>
      <button
        type="button"
        onClick={() => setDeleting(p)}
        className="text-xs text-rose-500 hover:underline"
      >
        Hapus
      </button>
    </div>
  );

  return (
    <PageWrap width="6xl">
      <header className="flex shrink-0 items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">
              Aturan Promo &amp; Diskon
            </h1>
            <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-600">
              {promos.length} aturan
            </span>
          </div>
          <p className="mt-0.5 text-sm text-slate-400">
            Buat promo Beli 1 Gratis 1, Harga Paket, Diskon Persen, atau Potongan Nominal
            otomatis di kasir.
          </p>
        </div>
        <button
          type="button"
          onClick={openAdd}
          className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 text-sm font-medium text-white transition-colors hover:bg-slate-700 sm:h-9"
        >
          <Plus className="h-4 w-4" />
          <span className="hidden sm:inline">Tambah aturan</span>
          <span className="sm:hidden">Tambah</span>
        </button>
      </header>

      <div className="mt-5 flex shrink-0 items-center justify-between gap-3">
        <label className="flex h-10 w-full max-w-xs items-center gap-2 border-b border-slate-200 focus-within:border-slate-900 sm:max-w-md">
          <Search className="h-4 w-4 shrink-0 text-slate-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nama promo atau produk..."
            aria-label="Cari promo"
            className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-slate-400"
          />
        </label>
        <button
          type="button"
          aria-label="Muat ulang"
          title="Muat ulang"
          onClick={() => fetchData()}
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
        </button>
      </div>

      <div className="mt-4 flex shrink-0 flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {chip("semua", "Semua", promos.length, "border-slate-900 bg-slate-900 text-white", "border-slate-200 text-slate-700")}
          {chip("aktif", "Aktif", countAktif, "border-blue-600 bg-blue-600 text-white", "border-blue-200 bg-blue-50 text-blue-700")}
          {chip("nonaktif", "Nonaktif", countNonaktif, "border-slate-900 bg-slate-900 text-white", "border-slate-200 text-slate-700")}
        </div>
        <p className="text-sm text-slate-400">
          {rows.length} dari {promos.length} aturan
        </p>
      </div>

      <div data-scroll className="mt-3 min-h-0 flex-1 overflow-y-auto">
        <div
          role="row"
          className={`sticky top-0 z-10 hidden items-center gap-3 border-b border-slate-200 bg-white px-1 py-3 text-sm text-slate-500 lg:grid ${GP}`}
        >
          <span>Nama Promo</span>
          <span>Jenis</span>
          <span>Target</span>
          <span>Aturan</span>
          <span>Status</span>
          <span>Aksi</span>
        </div>

        {loading ? (
          <p className="border-t border-slate-100 py-10 text-center text-sm text-slate-400">
            Memuat aturan promo…
          </p>
        ) : (
          <ul>
            {rows.map((p) => (
              <li key={p.id} className="border-t border-slate-100">
                <div className={`hidden items-center gap-3 px-1 py-4 lg:grid ${GP}`}>
                  <span className="truncate font-medium">{p.nama}</span>
                  <span className="text-sm text-slate-600">
                    {JENIS.find((j) => j.value === p.tipe)?.label || p.tipe}
                  </span>
                  <span className="truncate text-sm text-slate-600">{targetLabel(p)}</span>
                  <span className="text-sm font-medium">{aturanLabel(p)}</span>
                  {sw(p)}
                  {acts(p)}
                </div>

                <div className="py-3.5 lg:hidden">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-medium">{p.nama}</p>
                      <p className="mt-0.5 text-xs text-slate-400">
                        {JENIS.find((j) => j.value === p.tipe)?.label || p.tipe} ·{" "}
                        {targetLabel(p)}
                      </p>
                    </div>
                    {sw(p)}
                  </div>
                  <div className="mt-2 flex items-center justify-between gap-3">
                    <span className="text-sm font-medium">{aturanLabel(p)}</span>
                    {acts(p)}
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}

        {!loading && !rows.length && (
          <div className="flex flex-col items-center border-t border-slate-100 px-4 py-14 text-center">
            <Tag className="h-8 w-8 text-slate-300" />
            <p className="mt-4 text-sm text-slate-400">
              {promos.length
                ? "Tidak ada aturan yang cocok. Ubah kata kunci atau filter."
                : "Belum ada aturan promo. Klik \u201cTambah aturan\u201d untuk membuat promo baru."}
            </p>
          </div>
        )}
      </div>

      {form && (
        <FormSheet
          title={form.id ? "Edit Aturan Promo" : "Tambah Aturan Promo"}
          onClose={() => !submitting && setForm(null)}
          onSave={save}
          ok={canSave && !submitting}
          label={submitting ? "Menyimpan…" : "Simpan"}
        >
          <UF
            label="Nama promo *"
            value={form.nama}
            onChange={(v) => set("nama", v)}
            ph="Contoh: Promo Kopi Akhir Pekan"
          />

          <FormField label="Jenis promo">
            <Select
              value={form.tipe}
              onChange={(v) => set("tipe", v as TipePromo)}
              options={JENIS}
              ariaLabel="Jenis promo"
            />
          </FormField>

          <FormField label="Target produk">
            <Select
              value={form.target}
              onChange={(v) => set("target", v)}
              options={targetOptions}
              ariaLabel="Target produk"
            />
          </FormField>

          {form.tipe === "BELI_X_GRATIS_Y" && (
            <>
              <div className="grid grid-cols-2 gap-4">
                <UF
                  label="Beli (qty) *"
                  type="number"
                  inputMode="numeric"
                  value={form.minQty}
                  onChange={(v) => set("minQty", v)}
                />
                <UF
                  label="Gratis (qty) *"
                  type="number"
                  inputMode="numeric"
                  value={form.bonusQty}
                  onChange={(v) => set("bonusQty", v)}
                />
              </div>
              <FormField label="Produk gratis (opsional)">
                <Select
                  value={form.bonusProdukId}
                  onChange={(v) => set("bonusProdukId", v)}
                  options={bonusOptions}
                  ariaLabel="Produk gratis"
                />
              </FormField>
            </>
          )}

          {form.tipe === "HARGA_PAKET" && (
            <div className="grid grid-cols-2 gap-4">
              <UF
                label="Jumlah per paket *"
                type="number"
                inputMode="numeric"
                value={form.minQty}
                onChange={(v) => set("minQty", v)}
              />
              <UF
                label="Harga paket (Rp) *"
                type="number"
                inputMode="numeric"
                value={form.hargaPaket}
                onChange={(v) => set("hargaPaket", v)}
                ph="0"
              />
            </div>
          )}

          {form.tipe === "DISKON_PERSEN" && (
            <div className="grid grid-cols-2 gap-4">
              <UF
                label="Diskon (%) *"
                type="number"
                inputMode="numeric"
                value={form.diskonPersen}
                onChange={(v) => set("diskonPersen", v)}
                ph="1–100"
              />
              <UF
                label="Min. qty"
                type="number"
                inputMode="numeric"
                value={form.minQty}
                onChange={(v) => set("minQty", v)}
              />
            </div>
          )}

          {form.tipe === "DISKON_NOMINAL" && (
            <div className="grid grid-cols-2 gap-4">
              <UF
                label="Potongan (Rp) *"
                type="number"
                inputMode="numeric"
                value={form.diskonNominal}
                onChange={(v) => set("diskonNominal", v)}
                ph="0"
              />
              <UF
                label="Min. qty"
                type="number"
                inputMode="numeric"
                value={form.minQty}
                onChange={(v) => set("minQty", v)}
              />
            </div>
          )}

          <div className="border-t border-slate-100 pt-4">
            <p className="text-xs font-medium text-slate-400">Opsi lanjutan</p>
            <div className="mt-3 grid grid-cols-2 gap-4">
              <label className="block">
                <span className="mb-0.5 block text-xs text-slate-400">
                  Mulai (opsional)
                </span>
                <input
                  type="date"
                  value={form.mulaiPada}
                  onChange={(e) => set("mulaiPada", e.target.value)}
                  className="h-10 w-full border-0 border-b border-slate-200 bg-transparent text-sm outline-none focus:border-slate-900"
                />
              </label>
              <label className="block">
                <span className="mb-0.5 block text-xs text-slate-400">
                  Berakhir (opsional)
                </span>
                <input
                  type="date"
                  value={form.berakhirPada}
                  onChange={(e) => set("berakhirPada", e.target.value)}
                  className="h-10 w-full border-0 border-b border-slate-200 bg-transparent text-sm outline-none focus:border-slate-900"
                />
              </label>
            </div>
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
              <label className="flex items-center gap-2 text-sm text-slate-600">
                <input
                  type="checkbox"
                  checked={form.berlakuKelipatan}
                  onChange={(e) => set("berlakuKelipatan", e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300"
                />
                Berlaku kelipatan
              </label>
              <label className="flex items-center gap-2 text-sm text-slate-600">
                <input
                  type="checkbox"
                  checked={form.aktif}
                  onChange={(e) => set("aktif", e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300"
                />
                Aktif
              </label>
            </div>
          </div>
        </FormSheet>
      )}

      {deleting && (
        <FormSheet
          title="Hapus aturan?"
          onClose={() => !submitting && setDeleting(null)}
          onSave={confirmDelete}
          ok={!submitting}
          label={submitting ? "Menghapus…" : "Hapus"}
        >
          <p className="text-sm text-slate-500">
            {deleting.nama} akan dihapus dan tidak lagi berlaku di kasir.
          </p>
        </FormSheet>
      )}
    </PageWrap>
  );
}
