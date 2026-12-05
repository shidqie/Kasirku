"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Ban,
  FileText,
  Lock,
  MoreVertical,
  Printer,
  RefreshCw,
  Search,
  X,
} from "lucide-react";
import { formatRupiah } from "@/lib/formatters";
import { StrukModal } from "@/components/kasir/StrukModal";
import {
  TransactionDetailDrawer,
  formatHariTanggal,
} from "@/components/kasir/TransactionDetailDrawer";
import { useToast } from "@/components/shared/ToastProvider";
import { Popover, MenuItem, MenuDivider, PageWrap } from "@/components/ui/proto";

interface TransactionRow {
  id: string;
  nomorStruk: string;
  total: number;
  subtotal: number;
  diskon: number;
  pembulatan: number;
  status: "SELESAI" | "BATAL";
  alasanBatal: string | null;
  dibuatPada: string;
  dibatalkanPada: string | null;
  kasir: { nama: string; username: string };
  dibatalkanOleh: { nama: string } | null;
  member: { nama: string; telepon: string | null } | null;
  pembayaran: { metode: string; jumlah: number; uangDiterima?: number; kembalian?: number }[];
  items: any[];
  buktiKey?: string | null;
}

const GRID =
  "grid-cols-[9.5rem_10.5rem_minmax(0,1.4fr)_6.5rem_minmax(0,1fr)_7rem_2.5rem] items-center gap-3 px-3";

const METODE_LABEL: Record<string, string> = {
  TUNAI: "Tunai",
  QRIS: "QRIS",
  TRANSFER: "QRIS",
  KASBON: "Kasbon",
};

function jenisKonsumen(t: TransactionRow) {
  if (!t.member) return "Umum";
  if (t.pembayaran?.some((p) => p.metode === "KASBON")) return "Piutang";
  return "Pelanggan";
}

function RowMenu({
  trx,
  onDetail,
  onPrint,
  onVoid,
}: {
  trx: TransactionRow;
  onDetail: () => void;
  onPrint: () => void;
  onVoid: () => void;
}) {
  const [open, setOpen] = useState(false);
  return (
    <div className="relative" onClick={(e) => e.stopPropagation()}>
      <button
        type="button"
        aria-label={`Aksi untuk ${trx.nomorStruk}`}
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100"
      >
        <MoreVertical className="h-4 w-4" />
      </button>
      <Popover open={open} onClose={() => setOpen(false)} width="w-52">
        <MenuItem icon={FileText} onClick={() => { setOpen(false); onDetail(); }}>
          Detail
        </MenuItem>
        <MenuItem icon={Printer} onClick={() => { setOpen(false); onPrint(); }}>
          Cetak Struk
        </MenuItem>
        {trx.status !== "BATAL" && (
          <MenuItem icon={Ban} danger onClick={() => { setOpen(false); onVoid(); }}>
            Batalkan (Void)
          </MenuItem>
        )}
        <MenuDivider />
      </Popover>
    </div>
  );
}

export default function RiwayatTransaksiPage() {
  const toast = useToast();
  const [transactions, setTransactions] = useState<TransactionRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"" | "SELESAI" | "BATAL">("");
  const [page, setPage] = useState(1);
  const pageSize = 10;

  const [selectedTrx, setSelectedTrx] = useState<TransactionRow | null>(null);
  const [isStrukOpen, setIsStrukOpen] = useState(false);
  const [detailTrx, setDetailTrx] = useState<TransactionRow | null>(null);
  const [storeInfo, setStoreInfo] = useState<any>({ namaToko: "Toko Gagan" });

  const [voidTrx, setVoidTrx] = useState<TransactionRow | null>(null);
  const [voidAlasan, setVoidAlasan] = useState("");
  const [voidPin, setVoidPin] = useState("");
  const [submittingVoid, setSubmittingVoid] = useState(false);
  const [canVoidWithoutPin, setCanVoidWithoutPin] = useState(false);

  const fetchData = useCallback(async () => {
    try {
      setLoading(true);
      const [tRes, sRes, uRes] = await Promise.all([
        fetch("/api/transactions", { cache: "no-store" }),
        fetch("/api/settings", { cache: "no-store" }),
        fetch("/api/auth/me", { cache: "no-store" }),
      ]);
      const tData = await tRes.json();
      const sData = await sRes.json();
      const uData = await uRes.json();
      if (tRes.ok) setTransactions(tData.transactions || []);
      if (sRes.ok) setStoreInfo(sData.settings || {});
      if (uRes.ok) {
        const u = uData.user;
        const perms: string[] = Array.isArray(u?.permissions) ? u.permissions : [];
        setCanVoidWithoutPin(u?.role === "OWNER" || perms.includes("kasir:void"));
      }
    } catch (err: any) {
      toast.error(err?.message || "Gagal memuat transaksi");
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    fetchData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    setPage(1);
  }, [search, statusFilter]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return transactions.filter((t) => {
      if (statusFilter && t.status !== statusFilter) return false;
      if (!q) return true;
      const jenis = jenisKonsumen(t);
      const nama = t.member?.nama || "konsumen umum";
      const metode = METODE_LABEL[t.pembayaran?.[0]?.metode || "TUNAI"] || "Tunai";
      return `${t.nomorStruk} ${nama} ${jenis} ${t.kasir?.nama || ""} ${metode}`
        .toLowerCase()
        .includes(q);
    });
  }, [transactions, search, statusFilter]);

  const counts = useMemo(
    () => ({
      semua: transactions.length,
      selesai: transactions.filter((t) => t.status === "SELESAI").length,
      batal: transactions.filter((t) => t.status === "BATAL").length,
    }),
    [transactions]
  );

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const current = Math.min(page, totalPages);
  const rows = filtered.slice((current - 1) * pageSize, current * pageSize);
  const first = filtered.length ? (current - 1) * pageSize + 1 : 0;
  const last = Math.min(current * pageSize, filtered.length);

  const handleOpenStruk = (trx: TransactionRow) => {
    setSelectedTrx(trx);
    setIsStrukOpen(true);
  };

  const openVoid = (trx: TransactionRow) => {
    setVoidTrx(trx);
    setVoidAlasan("");
    setVoidPin("");
  };

  const confirmVoid = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!voidTrx) return;
    setSubmittingVoid(true);
    try {
      const res = await fetch(`/api/transactions/${voidTrx.id}/void`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          alasan: voidAlasan,
          pinOwner: !canVoidWithoutPin ? voidPin : undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal membatalkan transaksi");
      toast.success(`Transaksi ${voidTrx.nomorStruk} dibatalkan.`, "transactionCancelled");
      setVoidTrx(null);
      fetchData();
    } catch (err: any) {
      toast.error(err?.message || "Gagal membatalkan transaksi");
    } finally {
      setSubmittingVoid(false);
    }
  };

  const tabs: [string, string, number][] = [
    ["semua", "Semua Status", counts.semua],
    ["SELESAI", "Selesai", counts.selesai],
    ["BATAL", "Batal (Void)", counts.batal],
  ];

  return (
    <PageWrap width="6xl">
      <header className="flex items-center justify-between gap-3">
        <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">Riwayat Penjualan</h1>
      </header>

      <div className="shrink-0 pt-2">
        <div className="flex items-center gap-2">
          <label className="flex h-10 min-w-0 flex-1 items-center gap-2 rounded-lg border border-slate-200 pl-3 pr-2 focus-within:border-slate-400 sm:h-9">
            <Search className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              aria-label="Cari no. transaksi atau pelanggan"
              placeholder="Cari no. transaksi atau pelanggan"
              className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-slate-400"
            />
          </label>
          <button
            type="button"
            aria-label="Muat ulang"
            title="Muat ulang"
            onClick={() => {
              setSearch("");
              setStatusFilter("");
              setPage(1);
              fetchData();
            }}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 sm:h-9 sm:w-9"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
          </button>
        </div>

        <nav
          className="-mx-4 mt-3 flex gap-5 overflow-x-auto border-b border-slate-200 px-4 [scrollbar-width:none] sm:mx-0 sm:gap-6 sm:px-0 [&::-webkit-scrollbar]:hidden"
          role="tablist"
        >
          {tabs.map(([id, label, n]) => {
            const active = statusFilter === id || (id === "semua" && statusFilter === "");
            return (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setStatusFilter(id === "semua" ? "" : (id as "SELESAI" | "BATAL"))}
                className={`-mb-px shrink-0 whitespace-nowrap border-b-2 py-3 text-sm transition-colors duration-200 sm:py-2.5 ${
                  active
                    ? "border-slate-900 font-medium text-slate-900"
                    : "border-transparent text-slate-500 hover:text-slate-900"
                }`}
              >
                {label} <span className="text-slate-400">{n}</span>
              </button>
            );
          })}
        </nav>
      </div>

      <div data-scroll className="min-h-0 flex-1 overflow-y-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        <div
          role="row"
          className={`sticky top-0 z-10 hidden border-b border-slate-200 bg-white py-3 text-xs font-medium text-slate-400 lg:grid ${GRID}`}
        >
          <span>No Transaksi</span>
          <span>Hari, Tanggal</span>
          <span>Konsumen</span>
          <span>Metode</span>
          <span>Kasir</span>
          <span className="text-right">Nominal</span>
          <span className="sr-only">Aksi</span>
        </div>
        <div className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-slate-200 bg-white px-1 py-2.5 text-xs font-medium text-slate-400 lg:hidden">
          <span className="min-w-0 truncate">Transaksi · {filtered.length}</span>
          <span className="shrink-0 pr-12">Nominal</span>
        </div>

        {loading ? (
          <p className="border-t border-slate-100 py-10 text-center text-sm text-slate-400">
            Memuat transaksi…
          </p>
        ) : (
          <ul>
            {rows.map((t) => {
              const isBatal = t.status === "BATAL";
              const jenis = jenisKonsumen(t);
              const nama = t.member?.nama || "Konsumen Umum";
              const metode = METODE_LABEL[t.pembayaran?.[0]?.metode || "TUNAI"] || "Tunai";
              return (
                <li
                  key={t.id}
                  className={`border-b border-slate-100 ${isBatal ? "bg-rose-50/40" : ""}`}
                >
                  <div
                    role="button"
                    tabIndex={0}
                    onClick={() => setDetailTrx(t)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        setDetailTrx(t);
                      }
                    }}
                    className={`hidden cursor-pointer py-3.5 hover:bg-slate-50 lg:grid ${GRID}`}
                  >
                    <span className="truncate text-sm font-semibold">{t.nomorStruk}</span>
                    <span className="truncate text-sm text-slate-500">
                      {formatHariTanggal(t.dibuatPada)}
                    </span>
                    <span className="flex min-w-0 items-center text-sm">
                      <span className="truncate">{nama}</span>
                      {jenis !== "Umum" && (
                        <span
                          className={`ml-2 rounded-full px-2 py-0.5 text-[11px] font-medium ${
                            jenis === "Piutang"
                              ? "bg-amber-50 text-amber-700"
                              : "bg-slate-100 text-slate-500"
                          }`}
                        >
                          {jenis}
                        </span>
                      )}
                      {t.buktiKey && (
                        <span className="ml-2 rounded-md bg-slate-100 px-1.5 py-0.5 text-[11px] font-medium text-slate-600">
                          Bukti ✓
                        </span>
                      )}
                    </span>
                    <span className="truncate text-sm text-slate-500">{metode}</span>
                    <span className="truncate text-sm text-slate-500">{t.kasir?.nama || "Kasir"}</span>
                    <span
                      className={`text-right text-sm font-semibold ${
                        isBatal ? "text-slate-400 line-through" : "text-slate-900"
                      }`}
                    >
                      {formatRupiah(t.total)}
                    </span>
                    <div className="flex justify-center">
                      <RowMenu
                        trx={t}
                        onDetail={() => setDetailTrx(t)}
                        onPrint={() => handleOpenStruk(t)}
                        onVoid={() => openVoid(t)}
                      />
                    </div>
                  </div>

                  <div
                    role="button"
                    tabIndex={0}
                    onClick={() => setDetailTrx(t)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        setDetailTrx(t);
                      }
                    }}
                    className="flex cursor-pointer items-center gap-3 px-1 py-3 lg:hidden"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold">
                        {t.nomorStruk}
                        {isBatal && (
                          <span className="ml-2 text-xs font-medium text-rose-500">Batal</span>
                        )}
                      </p>
                      <p className="mt-0.5 flex min-w-0 items-center text-sm text-slate-600">
                        <span className="truncate">{nama}</span>
                        {jenis !== "Umum" && (
                          <span
                            className={`ml-2 shrink-0 rounded-full px-2 py-0.5 text-[11px] font-medium ${
                              jenis === "Piutang"
                                ? "bg-amber-50 text-amber-700"
                                : "bg-slate-100 text-slate-500"
                            }`}
                          >
                            {jenis}
                          </span>
                        )}
                      </p>
                      <p className="mt-0.5 truncate text-xs text-slate-400">
                        {formatHariTanggal(t.dibuatPada)} · {metode} · {t.kasir?.nama || "Kasir"}
                      </p>
                    </div>
                    <span
                      className={`shrink-0 text-sm font-semibold ${
                        isBatal ? "text-slate-400 line-through" : "text-slate-900"
                      }`}
                    >
                      {formatRupiah(t.total)}
                    </span>
                    <RowMenu
                      trx={t}
                      onDetail={() => setDetailTrx(t)}
                      onPrint={() => handleOpenStruk(t)}
                      onVoid={() => openVoid(t)}
                    />
                  </div>
                </li>
              );
            })}
          </ul>
        )}

        {!loading && rows.length === 0 && (
          <p className="border-t border-slate-100 py-10 text-center text-sm text-slate-500">
            Tidak ada transaksi yang cocok. Ubah kata kunci atau filter.
          </p>
        )}
      </div>

      <footer
        className="flex shrink-0 items-center justify-between gap-3 border-t border-slate-200 pt-3 text-sm text-slate-500"
        aria-live="polite"
      >
        <p className="min-w-0 truncate text-sm">
          <span className="sm:hidden">
            {first}–{last} dari {filtered.length}
          </span>
          <span className="hidden sm:inline">
            Menampilkan {first}–{last} dari {filtered.length} transaksi · {pageSize} / halaman
          </span>
        </p>
        <div className="flex shrink-0 items-center gap-2 sm:gap-3">
          <button
            type="button"
            aria-label="Halaman sebelumnya"
            disabled={current <= 1}
            onClick={() => setPage(Math.max(1, current - 1))}
            className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-900 disabled:opacity-30 disabled:hover:bg-transparent disabled:hover:text-slate-400"
          >
            <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m15 18-6-6 6-6" /></svg>
          </button>
          <label htmlFor="riwayat-halaman" className="hidden text-slate-500 min-[400px]:inline">
            Halaman
          </label>
          <input
            id="riwayat-halaman"
            type="number"
            aria-label="Halaman"
            min={1}
            max={totalPages}
            value={current}
            onChange={(e) => {
              const v = parseInt(e.target.value, 10);
              setPage(Math.min(totalPages, Math.max(1, v || 1)));
            }}
            className="h-8 w-10 rounded-none border-0 border-b border-slate-300 bg-transparent p-0 text-center text-sm text-slate-900 [appearance:textfield] hover:border-slate-500 focus:border-slate-900 focus:outline-none [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
          />
          <span className="text-slate-500">/ {totalPages}</span>
          <button
            type="button"
            aria-label="Halaman berikutnya"
            disabled={current >= totalPages}
            onClick={() => setPage(Math.min(totalPages, current + 1))}
            className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-900 disabled:opacity-30 disabled:hover:bg-transparent disabled:hover:text-slate-400"
          >
            <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m9 18 6-6-6-6" /></svg>
          </button>
        </div>
      </footer>

      {voidTrx && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
          <div className="w-full max-w-md space-y-4 rounded-3xl border border-slate-100 bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="flex items-center gap-2 text-base font-semibold text-rose-600">
                <Ban className="h-5 w-5" />
                Batalkan Transaksi (Void)
              </h3>
              <button
                type="button"
                onClick={() => setVoidTrx(null)}
                aria-label="Tutup"
                className="p-1 text-slate-400 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <p className="text-sm leading-relaxed text-slate-500">
              Anda akan membatalkan transaksi <strong>{voidTrx.nomorStruk}</strong> (
              {formatRupiah(voidTrx.total)}). Stok barang akan otomatis dikembalikan ke gudang.
            </p>
            <form onSubmit={confirmVoid} className="space-y-4">
              <div>
                <label className="text-xs font-semibold uppercase tracking-wider text-slate-700">
                  Alasan Pembatalan (Wajib)
                </label>
                <textarea
                  rows={2}
                  required
                  value={voidAlasan}
                  onChange={(e) => setVoidAlasan(e.target.value)}
                  placeholder="Contoh: Pembeli keliru memilih varian barang / salah hitung"
                  className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm outline-none focus:border-slate-400"
                />
              </div>
              {!canVoidWithoutPin && (
                <div>
                  <label className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-700">
                    <Lock className="h-3.5 w-3.5" />
                    PIN Pemilik Toko (Diperlukan)
                  </label>
                  <input
                    type="password"
                    required
                    maxLength={6}
                    value={voidPin}
                    onChange={(e) => setVoidPin(e.target.value)}
                    placeholder="Masukkan 6 angka PIN Owner"
                    className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm tracking-widest outline-none focus:border-slate-400"
                  />
                </div>
              )}
              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setVoidTrx(null)}
                  className="h-11 w-1/2 rounded-xl bg-slate-100 font-medium text-slate-700 hover:bg-slate-200"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={
                    submittingVoid ||
                    !voidAlasan.trim() ||
                    (!canVoidWithoutPin && voidPin.length !== 6)
                  }
                  className="h-11 w-1/2 rounded-xl bg-rose-600 font-semibold text-white hover:bg-rose-700 disabled:opacity-50"
                >
                  {submittingVoid ? "Memproses..." : "Konfirmasi Void"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <TransactionDetailDrawer
        trx={detailTrx}
        onClose={() => setDetailTrx(null)}
        onPrintStruk={(trx) => {
          setDetailTrx(null);
          handleOpenStruk(trx);
        }}
        onVoid={(trx) => {
          setDetailTrx(null);
          openVoid(trx);
        }}
        onBuktiUploaded={(trxId, key) => {
          setTransactions((prev) =>
            prev.map((item) => (item.id === trxId ? { ...item, buktiKey: key } : item))
          );
          setDetailTrx((prev) => (prev && prev.id === trxId ? { ...prev, buktiKey: key } : prev));
        }}
      />

      <StrukModal
        isOpen={isStrukOpen}
        onClose={() => setIsStrukOpen(false)}
        transaksi={selectedTrx}
        storeInfo={storeInfo}
      />
    </PageWrap>
  );
}
