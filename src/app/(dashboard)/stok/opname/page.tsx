"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import { ScanBarcode } from "lucide-react";
import { useToast } from "@/components/shared/ToastProvider";
import { BarcodeScannerModal } from "@/components/kasir/BarcodeScannerModal";
import { PageWrap, PageHead, SmTabs, SmEmpty, FormSheet, BtnPrimary, BtnSecondary } from "@/components/ui/proto";
import { formatDecimal, formatDateTime } from "@/lib/formatters";

interface ProductItem {
  id: string;
  nama: string;
  satuanDasar: string;
  stokCache: number;
  barcode: string | null;
}

interface OpnameItem {
  id: string;
  stokSistem: number | string;
  stokFisik: number | string;
  selisih: number | string;
  nilaiSelisih: number;
  produk?: { nama: string; satuanDasar: string } | null;
}

interface OpnameRow {
  id: string;
  nomor: string;
  status: "MENUNGGU" | "DISETUJUI" | "DITOLAK";
  catatan?: string | null;
  createdAt: string;
  dibuatOleh?: { nama: string } | null;
  disetujuiOleh?: { nama: string } | null;
  items: OpnameItem[];
}

const GO =
  "grid grid-cols-[minmax(0,1fr)_5rem_6rem] items-center gap-3 sm:grid-cols-[2.5rem_minmax(0,1.6fr)_6rem_5rem_7rem_8rem]";

function selisihLabel(d: number) {
  if (d === 0) return <span className="text-sm text-slate-400">Cocok (0)</span>;
  if (d > 0)
    return (
      <span className="text-sm font-medium text-emerald-700">Lebih (+{formatDecimal(d)})</span>
    );
  return <span className="text-sm font-medium text-red-600">Kurang ({formatDecimal(d)})</span>;
}

export default function StokOpnamePage() {
  const toast = useToast();
  const [role, setRole] = useState<string | null>(null);
  const [tab, setTab] = useState<"hitung" | "riwayat" | "setuju">("hitung");

  const [products, setProducts] = useState<ProductItem[]>([]);
  const [loadingProducts, setLoadingProducts] = useState(true);
  const [draft, setDraft] = useState<Record<string, number>>({});
  const [search, setSearch] = useState("");
  const [scan, setScan] = useState(false);
  const [sending, setSending] = useState(false);

  const [opnames, setOpnames] = useState<OpnameRow[]>([]);
  const [loadingOps, setLoadingOps] = useState(true);
  const [processing, setProcessing] = useState(false);
  const [rejecting, setRejecting] = useState<OpnameRow | null>(null);
  const [alasan, setAlasan] = useState("");

  const canApprove = role === "OWNER" || role === "KEPALA_TOKO";

  const fetchProducts = async () => {
    try {
      setLoadingProducts(true);
      const res = await fetch("/api/products");
      const data = await res.json();
      if (res.ok) setProducts(data.products || []);
    } catch {
      toast.error("Gagal memuat produk.");
    } finally {
      setLoadingProducts(false);
    }
  };

  const fetchOpnames = async () => {
    try {
      setLoadingOps(true);
      const res = await fetch("/api/opname");
      const data = await res.json();
      if (res.ok) setOpnames(data.list || []);
    } catch {
      toast.error("Gagal memuat riwayat opname.");
    } finally {
      setLoadingOps(false);
    }
  };

  useEffect(() => {
    fetch("/api/auth/me")
      .then((r) => r.json())
      .then((d) => setRole(d.user?.role || null))
      .catch(() => {});
    fetchProducts();
    fetchOpnames();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const cur = (p: ProductItem) =>
    draft[p.id] === undefined ? Number(p.stokCache) : draft[p.id];

  const diffs = useMemo(
    () => products.filter((p) => draft[p.id] !== undefined && draft[p.id] !== Number(p.stokCache)),
    [products, draft]
  );

  const filtered = useMemo(() => {
    const k = search.trim().toLowerCase();
    if (!k) return products;
    return products.filter((p) => `${p.nama} ${p.barcode || ""}`.toLowerCase().includes(k));
  }, [products, search]);

  const pend = opnames.filter((o) => o.status === "MENUNGGU");
  const done = opnames.filter((o) => o.status !== "MENUNGGU");

  const kirim = async () => {
    if (!diffs.length || sending) return;
    setSending(true);
    try {
      const res = await fetch("/api/opname", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          catatan: null,
          items: diffs.map((p) => ({ produkId: p.id, stokFisik: draft[p.id] })),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal mengirim stok opname");
      toast.success(`${diffs.length} selisih dikirim ke Pemilik Toko.`);
      setDraft({});
      setTab("setuju");
      fetchOpnames();
    } catch (err: any) {
      toast.error(err?.message || "Gagal mengirim stok opname");
    } finally {
      setSending(false);
    }
  };

  const setujui = async (o: OpnameRow) => {
    if (processing) return;
    setProcessing(true);
    try {
      const res = await fetch(`/api/opname/${o.id}/approve`, { method: "POST" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal menyetujui opname");
      toast.success("Disetujui. Stok diperbarui.");
      fetchOpnames();
      fetchProducts();
    } catch (err: any) {
      toast.error(err?.message || "Gagal menyetujui opname");
    } finally {
      setProcessing(false);
    }
  };

  const tolak = async () => {
    if (!rejecting || processing) return;
    if (alasan.trim().length < 3) {
      toast.error("Alasan penolakan minimal 3 karakter.");
      return;
    }
    setProcessing(true);
    try {
      const res = await fetch(`/api/opname/${rejecting.id}/reject`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ alasan: alasan.trim() }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal menolak opname");
      toast.success("Ditolak. Stok tidak berubah.");
      setRejecting(null);
      setAlasan("");
      fetchOpnames();
    } catch (err: any) {
      toast.error(err?.message || "Gagal menolak opname");
    } finally {
      setProcessing(false);
    }
  };

  const statusBadge = (status: OpnameRow["status"]) => {
    if (status === "DISETUJUI")
      return <span className="text-xs font-medium text-emerald-700">Disetujui</span>;
    if (status === "DITOLAK")
      return <span className="text-xs font-medium text-red-600">Ditolak</span>;
    return <span className="text-xs font-medium text-amber-700">Menunggu persetujuan</span>;
  };

  const card = (o: OpnameRow, act: boolean) => (
    <li key={o.id} className="border-t border-slate-100 py-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-medium">{formatDateTime(o.createdAt)}</p>
          <p className="mt-0.5 text-xs text-slate-400">
            {o.items.length} produk berselisih
            {o.dibuatOleh?.nama ? ` · ${o.dibuatOleh.nama}` : ""}
          </p>
          {o.catatan && (
            <p className="mt-1 truncate text-xs italic text-slate-500">&ldquo;{o.catatan}&rdquo;</p>
          )}
        </div>
        {statusBadge(o.status)}
      </div>

      <ul className="mt-3 space-y-1.5">
        {o.items.map((x) => {
          const sistem = Number(x.stokSistem);
          const fisik = Number(x.stokFisik);
          return (
            <li key={x.id} className="flex items-center justify-between gap-3 text-sm">
              <span className="min-w-0 truncate">{x.produk?.nama || "-"}</span>
              <span className="shrink-0 text-slate-500">
                {formatDecimal(sistem)} &rarr; {formatDecimal(fisik)} {x.produk?.satuanDasar}{" "}
                {selisihLabel(fisik - sistem)}
              </span>
            </li>
          );
        })}
      </ul>

      {act && (
        <div className="mt-4 flex justify-end gap-2">
          <BtnSecondary onClick={() => { setRejecting(o); setAlasan(""); }} disabled={processing}>
            Tolak
          </BtnSecondary>
          <BtnPrimary onClick={() => setujui(o)} disabled={processing}>
            Setujui
          </BtnPrimary>
        </div>
      )}
    </li>
  );

  const tabs: [string, ReactNode][] = [
    ["hitung", "Hitung fisik"],
    ["riwayat", "Riwayat"],
  ];
  if (canApprove) tabs.push(["setuju", pend.length ? `Persetujuan (${pend.length})` : "Persetujuan"]);

  return (
    <PageWrap width="6xl">
      <SmTabs tabs={tabs} value={tab} onChange={(v) => setTab(v as typeof tab)} />

      {tab === "hitung" ? (
        <>
          <div className="mt-5 shrink-0">
            <PageHead
              title="Input Hitungan Fisik Stok Opname"
              sub="Hitung fisik barang di rak/gudang toko, masukkan angka riil. Sistem akan menghitung selisih dan mengirimkannya ke Pemilik Toko untuk ditinjau. Stok belum berubah sampai disetujui."
            />
          </div>

          <div className="mt-4 flex shrink-0 flex-wrap items-center gap-3 border-t border-slate-200 pt-4">
            <p className="min-w-0 flex-1 text-sm text-slate-500">
              Formulir penghitungan fisik ({products.length} produk)
            </p>
            <button
              type="button"
              onClick={() => setScan(true)}
              className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 text-sm font-medium text-white transition-colors hover:bg-slate-700 sm:h-9"
            >
              <ScanBarcode className="h-4 w-4" />
              Scan Barcode
            </button>
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari nama produk..."
              aria-label="Cari nama produk"
              className="h-9 w-full border-0 border-b border-slate-200 bg-transparent px-0 text-sm outline-none placeholder:text-slate-400 focus:border-slate-900 sm:w-64"
            />
          </div>

          <div data-scroll className="mt-2 min-h-0 flex-1 overflow-y-auto">
            <div
              className={`sticky top-0 z-10 border-b border-slate-200 bg-white py-3 text-sm text-slate-500 ${GO}`}
            >
              <span className="hidden sm:block">No</span>
              <span>Nama produk</span>
              <span className="hidden sm:block">Satuan</span>
              <span className="text-right">Stok sistem</span>
              <span className="text-center">Stok fisik nyata</span>
              <span className="hidden text-right sm:block">Selisih Stok</span>
            </div>

            {loadingProducts ? (
              <p className="border-t border-slate-100 py-10 text-center text-sm text-slate-400">
                Memuat produk…
              </p>
            ) : (
              <ul>
                {filtered.map((p, idx) => {
                  const sistem = Number(p.stokCache);
                  const fisik = cur(p);
                  const d = fisik - sistem;
                  return (
                    <li key={p.id} className={`border-t border-slate-100 py-2.5 ${GO}`}>
                      <span className="hidden text-sm text-slate-400 sm:block">{idx + 1}</span>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium">{p.nama}</p>
                        <p className="text-xs text-slate-400 sm:hidden">
                          {p.satuanDasar} · 
                        </p>
                        <p className="sm:hidden">{selisihLabel(d)}</p>
                      </div>
                      <span className="hidden text-sm text-slate-500 sm:block">
                        {p.satuanDasar}
                      </span>
                      <span className="text-right text-sm">{formatDecimal(sistem)}</span>
                      <input
                        type="number"
                        inputMode="numeric"
                        min={0}
                        value={fisik}
                        onFocus={(e) => e.target.select()}
                        onChange={(e) => {
                          const v = e.target.value;
                          setDraft((c) => ({
                            ...c,
                            [p.id]: v === "" ? 0 : Math.max(0, parseInt(v, 10) || 0),
                          }));
                        }}
                        aria-label={`Stok fisik ${p.nama}`}
                        className="h-10 w-full rounded-xl border border-slate-200 text-center text-sm font-medium outline-none focus:border-slate-900"
                      />
                      <span className="hidden text-right sm:block">{selisihLabel(d)}</span>
                    </li>
                  );
                })}
              </ul>
            )}

            {!loadingProducts && !filtered.length && (
              <SmEmpty>Produk tidak ditemukan.</SmEmpty>
            )}
          </div>

          <div className="flex shrink-0 items-center justify-between gap-3 border-t border-slate-200 pt-3">
            <p className="text-sm text-slate-500">
              {diffs.length ? `${diffs.length} produk berselisih` : "Belum ada selisih"}
            </p>
            <button
              type="button"
              disabled={!diffs.length || sending}
              onClick={kirim}
              className="inline-flex h-10 items-center justify-center rounded-lg bg-slate-900 px-4 text-sm font-medium text-white transition-colors hover:bg-slate-700 disabled:bg-slate-200 disabled:text-slate-400 sm:h-9"
            >
              {sending ? "Mengirim…" : "Kirim ke Pemilik Toko"}
            </button>
          </div>
        </>
      ) : (
        <div data-scroll className="mt-2 min-h-0 flex-1 overflow-y-auto">
          {loadingOps ? (
            <p className="border-t border-slate-100 py-10 text-center text-sm text-slate-400">
              Memuat riwayat…
            </p>
          ) : tab === "riwayat" ? (
            <>
              <ul>{done.map((o) => card(o, false))}</ul>
              {!done.length && <SmEmpty>Belum ada riwayat stok opname.</SmEmpty>}
            </>
          ) : (
            <>
              <ul>{pend.map((o) => card(o, true))}</ul>
              {!pend.length && <SmEmpty>Tidak ada hitungan yang menunggu persetujuan.</SmEmpty>}
            </>
          )}
        </div>
      )}

      {scan && (
        <BarcodeScannerModal
          isOpen={scan}
          onClose={() => setScan(false)}
          onScanSuccess={(code) => {
            setScan(false);
            const found = products.find((p) => p.barcode === code);
            if (found) setSearch(found.nama);
            else toast.error(`Kode ${code} tidak ditemukan.`);
          }}
        />
      )}

      {rejecting && (
        <FormSheet
          title="Tolak pengajuan opname?"
          onClose={() => !processing && setRejecting(null)}
          onSave={tolak}
          ok={alasan.trim().length >= 3 && !processing}
          label={processing ? "Menolak…" : "Tolak"}
        >
          <p className="text-sm text-slate-500">
            Pengajuan ini akan ditolak dan stok barang di sistem tidak akan diubah.
          </p>
          <label className="block">
            <span className="mb-0.5 block text-xs text-slate-400">Alasan penolakan *</span>
            <textarea
              rows={3}
              value={alasan}
              onChange={(e) => setAlasan(e.target.value)}
              placeholder="Contoh: Salah rak hitung, lakukan hitung ulang"
              className="w-full rounded-xl border border-slate-200 p-3 text-sm outline-none focus:border-slate-900"
            />
          </label>
        </FormSheet>
      )}
    </PageWrap>
  );
}
