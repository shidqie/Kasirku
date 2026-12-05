"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Plus, Search, Trash2 } from "lucide-react";
import { useToast } from "@/components/shared/ToastProvider";
import { PageWrap, PageHead, SmTabs, SmEmpty, Select } from "@/components/ui/proto";
import { formatDecimal, formatDateTime, formatRupiah } from "@/lib/formatters";

interface SatuanProduk {
  id: string;
  namaSatuan: string;
  faktorKeDasar: number;
  hargaBeli: number;
  isDefault?: boolean;
  isDefaultBeli?: boolean;
}

interface ProductOption {
  id: string;
  nama: string;
  barcode?: string | null;
  satuanDasar: string;
  stokCache?: number | string;
  satuanProduk: SatuanProduk[];
}

interface ReceiptHistoryItem {
  id: string;
  nomor: string;
  tanggal: string;
  catatan: string | null;
  user?: { nama: string; username: string } | null;
  items: {
    id: string;
    namaSatuan: string;
    qty: string | number;
    qtyDasar: string | number;
    hargaBeliPerSatuan?: number;
    subtotal?: number;
    produk: { nama: string; satuanDasar: string };
  }[];
}

interface Row {
  key: number;
  produkId: string;
  namaSatuan: string;
  faktor: number;
  qty: number;
  harga: number;
}

const pickPurchaseSatuan = (list: SatuanProduk[]) =>
  list.find((s) => s.isDefaultBeli) ||
  list.reduce<SatuanProduk | undefined>(
    (best, cur) =>
      !best || Number(cur.faktorKeDasar) > Number(best.faktorKeDasar) ? cur : best,
    undefined
  ) ||
  list[0];

export default function BarangMasukPage() {
  const toast = useToast();
  const [products, setProducts] = useState<ProductOption[]>([]);
  const [receipts, setReceipts] = useState<ReceiptHistoryItem[]>([]);
  const [showCost, setShowCost] = useState(false);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<"form" | "riwayat">("form");

  const [rows, setRows] = useState<Row[]>([]);
  const [catatan, setCatatan] = useState("");
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (boxRef.current && !boxRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, []);

  const fetchData = async () => {
    try {
      setLoading(true);
      const [pRes, rRes] = await Promise.all([
        fetch("/api/products"),
        fetch("/api/stock/receipts"),
      ]);
      const pData = await pRes.json();
      const rData = await rRes.json();
      if (pRes.ok) setProducts(pData.products || []);
      if (rRes.ok) setReceipts(rData.receipts || []);
      if (typeof pData.meta?.showCost === "boolean") setShowCost(pData.meta.showCost);
      else if (typeof rData.meta?.showCost === "boolean") setShowCost(rData.meta.showCost);
    } catch {
      toast.error("Gagal memuat data barang masuk.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const byId = (id: string) => products.find((p) => p.id === id);

  const hits = useMemo(() => {
    const k = q.trim().toLowerCase();
    if (!k) return [];
    return products
      .filter((p) => `${p.nama} ${p.barcode || ""}`.toLowerCase().includes(k))
      .slice(0, 6);
  }, [q, products]);

  const addProduct = (id: string) => {
    if (!id) {
      setRows((prev) => [
        ...prev,
        { key: Date.now() + Math.random(), produkId: "", namaSatuan: "", faktor: 1, qty: 1, harga: 0 },
      ]);
      return;
    }
    const existing = rows.find((r) => r.produkId === id);
    if (existing) {
      setRows((prev) =>
        prev.map((r) => (r.produkId === id ? { ...r, qty: r.qty + 1 } : r))
      );
    } else {
      const p = byId(id);
      if (!p) return;
      const s = pickPurchaseSatuan(p.satuanProduk);
      setRows((prev) => [
        ...prev,
        {
          key: Date.now() + Math.random(),
          produkId: p.id,
          namaSatuan: s?.namaSatuan || p.satuanDasar,
          faktor: Number(s?.faktorKeDasar) || 1,
          qty: 1,
          harga: Number(s?.hargaBeli) || 0,
        },
      ]);
    }
    setQ("");
    setOpen(false);
  };

  const setRowProduct = (key: number, id: string) => {
    const p = byId(id);
    if (!p) return;
    const s = pickPurchaseSatuan(p.satuanProduk);
    setRows((prev) =>
      prev.map((r) =>
        r.key === key
          ? {
              ...r,
              produkId: p.id,
              namaSatuan: s?.namaSatuan || p.satuanDasar,
              faktor: Number(s?.faktorKeDasar) || 1,
              harga: Number(s?.hargaBeli) || 0,
            }
          : r
      )
    );
  };

  const setRowUnit = (key: number, namaSatuan: string) => {
    setRows((prev) =>
      prev.map((r) => {
        if (r.key !== key) return r;
        const p = byId(r.produkId);
        const s = p?.satuanProduk.find((x) => x.namaSatuan === namaSatuan);
        return s
          ? { ...r, namaSatuan: s.namaSatuan, faktor: Number(s.faktorKeDasar) || 1, harga: Number(s.hargaBeli) || 0 }
          : r;
      })
    );
  };

  const valid = rows.filter((r) => r.produkId && r.qty > 0);
  const grandTotal = valid.reduce((sum, r) => sum + r.qty * r.harga, 0);

  const save = async () => {
    if (!valid.length || submitting) return;
    setSubmitting(true);
    try {
      const res = await fetch("/api/stock/receipts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          catatan: catatan.trim() || null,
          items: valid.map((r) => ({
            produkId: r.produkId,
            namaSatuan: r.namaSatuan,
            faktorKeDasar: r.faktor,
            qty: r.qty,
            hargaBeliPerSatuan: showCost ? r.harga : 0,
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal mencatat barang masuk");
      toast.success(`${valid.length} barang masuk dicatat, stok bertambah.`);
      setRows([]);
      setCatatan("");
      fetchData();
    } catch (err: any) {
      toast.error(err?.message || "Gagal mencatat barang masuk");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <PageWrap width="6xl">
      <div className="shrink-0">
        <PageHead
          title="Penerimaan Barang Masuk"
          sub="Catat stok barang yang baru tiba dari belanja/suplier. Sistem akan mengonversi otomatis ke satuan dasar dan menambah stok ledger."
        />
      </div>

      <SmTabs
        tabs={[
          ["form", "Form barang masuk"],
          ["riwayat", `Riwayat barang masuk (${receipts.length})`],
        ]}
        value={tab}
        onChange={(v) => setTab(v as typeof tab)}
      />

      <div
        data-scroll
        className="min-h-0 flex-1 overflow-y-auto pb-24 pt-5 lg:pb-6"
      >
        {tab === "form" ? (
          <div className="flex flex-col gap-5 lg:grid lg:grid-cols-[minmax(0,1fr)_18rem] lg:items-start lg:gap-x-10 lg:gap-y-6">
            <div ref={boxRef} className="relative lg:col-start-1 lg:row-start-1">
              <label className="flex h-11 items-center gap-2 rounded-xl bg-slate-50 px-3.5 focus-within:bg-white focus-within:ring-1 focus-within:ring-slate-300">
                <Search className="h-4 w-4 shrink-0 text-slate-400" />
                <input
                  value={q}
                  onChange={(e) => {
                    setQ(e.target.value);
                    setOpen(true);
                  }}
                  onFocus={() => setOpen(true)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && hits[0]) {
                      e.preventDefault();
                      addProduct(hits[0].id);
                    }
                  }}
                  placeholder="Cari produk (nama atau barcode)"
                  aria-label="Cari produk"
                  className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-slate-400"
                />
              </label>

              {!!q.trim() && open && (
                <ul className="absolute inset-x-0 top-full z-20 mt-1.5 max-h-64 overflow-auto rounded-xl border border-slate-200 bg-white p-1 shadow-lg">
                  {hits.map((p) => (
                    <li key={p.id}>
                      <button
                        type="button"
                        onClick={() => addProduct(p.id)}
                        className="flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2.5 text-left text-sm hover:bg-slate-100"
                      >
                        <span className="min-w-0 truncate">{p.nama}</span>
                        <span className="shrink-0 text-xs text-slate-400">
                          Stok {formatDecimal(p.stokCache ?? 0)} {p.satuanDasar}
                        </span>
                      </button>
                    </li>
                  ))}
                  {!hits.length && (
                    <li className="px-3 py-3 text-sm text-slate-400">Produk tidak ditemukan</li>
                  )}
                </ul>
              )}
            </div>

            <label className="block lg:col-start-2 lg:row-start-1">
              <span className="sr-only">Catatan penerimaan</span>
              <input
                value={catatan}
                onChange={(e) => setCatatan(e.target.value)}
                placeholder="Catatan / No. faktur (opsional)"
                className="h-11 w-full rounded-xl bg-slate-50 px-3.5 text-sm outline-none placeholder:text-slate-400 focus:bg-white focus:ring-1 focus:ring-slate-300"
              />
            </label>

            <div className="lg:col-start-1 lg:row-start-2">
              <div className="flex items-baseline justify-between gap-3">
                <h2 className="text-sm font-semibold">Daftar barang ({rows.length})</h2>
                <p className="hidden text-xs text-slate-400 sm:block">
                  Isi qty dan satuan yang diterima
                </p>
              </div>

              <div className="mt-2">
                {!!rows.length && (
                  <div className="hidden grid-cols-[minmax(0,1fr)_6rem_9rem_2rem] gap-3 border-b border-slate-100 pb-2 text-xs text-slate-400 sm:grid">
                    <span>Barang</span>
                    <span>Qty</span>
                    <span>Satuan</span>
                    <span />
                  </div>
                )}

                {!rows.length && (
                  <p className="py-10 text-center text-sm text-slate-400">
                    Belum ada barang. Cari produk di atas atau tambah baris.
                  </p>
                )}

                {rows.map((r) => {
                  const p = byId(r.produkId);
                  const m = r.faktor;
                  return (
                    <div key={r.key} className="border-b border-slate-100 py-3">
                      <div className="grid grid-cols-[4.5rem_minmax(0,1fr)_2rem] items-center gap-2 sm:grid-cols-[minmax(0,1fr)_6rem_9rem_2rem] sm:gap-3">
                        {p ? (
                          <div className="col-span-3 min-w-0 sm:col-span-1">
                            <p className="min-w-0 truncate text-sm font-medium">{p.nama}</p>
                            {showCost && (
                              <div className="mt-1 flex items-center gap-1 text-xs text-slate-400">
                                <span>Rp</span>
                                <input
                                  type="text"
                                  inputMode="numeric"
                                  value={r.harga ? r.harga.toLocaleString("id-ID") : ""}
                                  onChange={(e) => {
                                    const digits = e.target.value.replace(/\D/g, "");
                                    const val = digits ? parseInt(digits, 10) : 0;
                                    setRows((prev) =>
                                      prev.map((x) => (x.key === r.key ? { ...x, harga: val } : x))
                                    );
                                  }}
                                  placeholder="0"
                                  aria-label="Harga beli per satuan"
                                  className="w-24 border-0 border-b border-slate-200 bg-transparent text-right text-xs outline-none focus:border-slate-900"
                                />
                              </div>
                            )}
                          </div>
                        ) : (
                          <div className="col-span-3 min-w-0 sm:col-span-1">
                            <Select
                              value={r.produkId}
                              onChange={(v) => setRowProduct(r.key, v)}
                              ariaLabel="Pilih barang"
                              placeholder="Pilih barang"
                              options={products.map((x) => ({ value: x.id, label: x.nama }))}
                            />
                          </div>
                        )}

                        <input
                          type="number"
                          inputMode="numeric"
                          min={1}
                          value={r.qty}
                          onChange={(e) => {
                            const val = Math.max(0, parseInt(e.target.value, 10) || 0);
                            setRows((prev) =>
                              prev.map((x) => (x.key === r.key ? { ...x, qty: val } : x))
                            );
                          }}
                          aria-label="Qty"
                          className="h-10 w-full rounded-lg bg-slate-50 text-center text-sm outline-none focus:bg-white focus:ring-1 focus:ring-slate-300 sm:h-9"
                        />

                        <Select
                          value={r.namaSatuan}
                          onChange={(v) => setRowUnit(r.key, v)}
                          disabled={!p}
                          ariaLabel="Satuan"
                          className="min-w-0"
                          options={p ? p.satuanProduk.map((u) => u.namaSatuan) : []}
                        />

                        <button
                          type="button"
                          aria-label="Hapus baris"
                          onClick={() => setRows((prev) => prev.filter((x) => x.key !== r.key))}
                          className="flex h-8 w-8 items-center justify-center rounded-md text-slate-400 hover:bg-slate-100 hover:text-red-600"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                      {p && m > 1 && (
                        <p className="mt-1.5 text-xs text-slate-400">
                          = {r.qty * m} {p.satuanDasar} ditambahkan ke stok
                        </p>
                      )}
                    </div>
                  );
                })}

                <button
                  type="button"
                  onClick={() => addProduct("")}
                  className="flex h-11 w-full items-center gap-2 text-sm font-medium text-blue-600 hover:text-blue-700"
                >
                  <Plus className="h-4 w-4" />
                  Tambah baris
                </button>
              </div>
            </div>

            <div className="lg:col-start-2 lg:row-start-2">
              {showCost && valid.length > 0 && (
                <div className="mb-2 flex items-baseline justify-between text-sm">
                  <span className="text-slate-500">Total belanja</span>
                  <span className="font-semibold">{formatRupiah(grandTotal)}</span>
                </div>
              )}
              <button
                type="button"
                disabled={!valid.length || submitting}
                onClick={save}
                className="inline-flex h-11 w-full items-center justify-center rounded-lg bg-slate-900 text-sm font-medium text-white transition-colors hover:bg-slate-700 disabled:bg-slate-200 disabled:text-slate-400"
              >
                {submitting ? "Menyimpan…" : "Simpan penerimaan"}
              </button>
            </div>
          </div>
        ) : (
          <>
            {loading ? (
              <p className="border-t border-slate-100 py-10 text-center text-sm text-slate-400">
                Memuat riwayat…
              </p>
            ) : (
              <ul>
                {receipts.map((r) => (
                  <li key={r.id} className="border-t border-slate-100 py-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-sm font-medium">{r.catatan || "Tanpa catatan"}</p>
                        <p className="mt-0.5 truncate text-xs text-slate-400">
                          {r.nomor}
                          {r.user?.nama ? ` · ${r.user.nama}` : ""}
                        </p>
                      </div>
                      <span className="shrink-0 text-xs text-slate-400">
                        {formatDateTime(r.tanggal)}
                      </span>
                    </div>
                    <ul className="mt-2 space-y-1">
                      {r.items.map((x) => (
                        <li
                          key={x.id}
                          className="flex items-center justify-between gap-3 text-sm"
                        >
                          <span className="min-w-0 truncate">{x.produk.nama}</span>
                          <span className="shrink-0 text-slate-500">
                            {formatDecimal(x.qty)} {x.namaSatuan}
                            {Number(x.qtyDasar) !== Number(x.qty)
                              ? ` (+${formatDecimal(x.qtyDasar)} ${x.produk.satuanDasar})`
                              : ""}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </li>
                ))}
              </ul>
            )}
            {!loading && !receipts.length && <SmEmpty>Belum ada riwayat barang masuk.</SmEmpty>}
          </>
        )}
      </div>
    </PageWrap>
  );
}
