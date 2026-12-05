"use client";

import { useEffect, useState } from "react";
import { AlertTriangle, Printer, RefreshCw, XCircle } from "lucide-react";
import { useToast } from "@/components/shared/ToastProvider";
import { PageWrap, PageHead, SmEmpty } from "@/components/ui/proto";
import { formatDecimal, formatRupiah } from "@/lib/formatters";

interface LowStockItem {
  id: string;
  nama: string;
  kategori: string;
  barcode: string | null;
  satuanDasar: string;
  stokSaatIni: number;
  stokMinimum: number;
  saranBeli: number;
  status: "HABIS" | "MENIPIS";
  warna: "red" | "yellow";
  hargaBeliDefault?: number;
  namaSatuanDefault: string;
}

export default function PerluBelanjaPage() {
  const toast = useToast();
  const [items, setItems] = useState<LowStockItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCost, setShowCost] = useState(false);

  const fetchLowStock = async () => {
    try {
      setLoading(true);
      const res = await fetch("/api/stock/low");
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal memuat daftar belanja");
      setItems(data.items || []);
      if (typeof data.meta?.showCost === "boolean") setShowCost(data.meta.showCost);
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLowStock();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const est = (i: LowStockItem) => (i.hargaBeliDefault || 0) * i.saranBeli;
  const totalEstimasi = items.reduce((sum, i) => sum + est(i), 0);

  const status = (i: LowStockItem) =>
    i.status === "HABIS" ? (
      <span className="inline-flex items-center gap-1.5 text-sm font-medium text-red-600">
        <XCircle className="h-4 w-4" />
        Habis
      </span>
    ) : (
      <span className="inline-flex items-center gap-1.5 text-sm font-medium text-amber-700">
        <AlertTriangle className="h-4 w-4" />
        Menipis
      </span>
    );

  const cetak = () => {
    const w = window.open("", "_blank");
    if (!w) {
      toast.error("Pop-up diblokir. Izinkan pop-up untuk mencetak.");
      return;
    }
    const costHead = showCost ? "<th>Est. harga beli</th>" : "";
    const rows = items
      .map(
        (i) => `<tr><td>${i.nama}</td><td>${formatDecimal(i.stokSaatIni)} ${i.satuanDasar}</td>
        <td>${formatDecimal(i.stokMinimum)} ${i.satuanDasar}</td>
        <td>+${formatDecimal(i.saranBeli)} ${i.namaSatuanDefault}</td>
        ${showCost ? `<td>${formatRupiah(est(i))}</td>` : ""}</tr>`
      )
      .join("");
    const totalRow = showCost
      ? `<tr><td colspan="4" style="text-align:right;font-weight:600">Total estimasi belanja</td><td style="font-weight:700">${formatRupiah(
          totalEstimasi
        )}</td></tr>`
      : "";
    w.document.write(
      `<title>Daftar belanja</title><style>body{font-family:sans-serif;padding:24px}table{border-collapse:collapse;width:100%}td,th{border-bottom:1px solid #ddd;padding:8px;text-align:left;font-size:14px}</style><h2>Daftar Perlu Belanja</h2><table><tr><th>Produk</th><th>Stok</th><th>Min</th><th>Saran belanja</th>${costHead}</tr>${rows}${totalRow}</table>`
    );
    w.document.close();
    w.print();
  };

  const gs = showCost
    ? "lg:grid-cols-[7rem_minmax(0,1.6fr)_minmax(0,1fr)_7rem_7rem_8rem_8rem]"
    : "lg:grid-cols-[7rem_minmax(0,1.6fr)_minmax(0,1fr)_7rem_7rem_8rem]";

  return (
    <PageWrap width="6xl">
      <PageHead
        title="Daftar Perlu Belanja"
        sub="Produk yang stok fisiknya sudah habis atau kurang dari batas stok minimum yang telah ditentukan."
      >
        <button
          type="button"
          aria-label="Muat ulang"
          title="Muat ulang"
          onClick={() => {
            fetchLowStock();
            toast.success("Daftar diperbarui.");
          }}
          className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
        </button>
        <button
          type="button"
          onClick={cetak}
          disabled={!items.length}
          className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 text-sm font-medium text-white transition-colors hover:bg-slate-700 disabled:bg-slate-300 sm:h-9"
        >
          <Printer className="h-4 w-4" />
          <span className="hidden sm:inline">Cetak daftar belanja</span>
          <span className="sm:hidden">Cetak</span>
        </button>
      </PageHead>

      <div data-scroll className="mt-4 min-h-0 flex-1 overflow-y-auto">
        <div
          role="row"
          className={`sticky top-0 z-10 hidden items-center gap-3 border-b border-slate-200 bg-white px-3 py-3 text-sm text-slate-500 lg:grid ${gs}`}
        >
          <span>Status</span>
          <span>Nama produk</span>
          <span>Kategori</span>
          <span className="text-right">Stok saat ini</span>
          <span className="text-right">Stok min</span>
          <span className="text-right">Saran belanja</span>
          {showCost && <span className="text-right">Est. harga beli</span>}
        </div>

        {loading ? (
          <p className="border-t border-slate-100 py-10 text-center text-sm text-slate-400">
            Memuat daftar belanja…
          </p>
        ) : (
          <ul>
            {items.map((i) => {
              const c = i.status === "HABIS" ? "text-red-600" : "text-amber-700";
              return (
                <li key={i.id} className="border-t border-slate-100">
                  <div className={`hidden items-center gap-3 px-3 py-4 lg:grid ${gs}`}>
                    {status(i)}
                    <span className="truncate font-medium">{i.nama}</span>
                    <span className="truncate text-sm text-slate-500">{i.kategori}</span>
                    <span className={`text-right text-sm font-medium ${c}`}>
                      {formatDecimal(i.stokSaatIni)} {i.satuanDasar}
                    </span>
                    <span className="text-right text-sm text-slate-400">
                      {formatDecimal(i.stokMinimum)} {i.satuanDasar}
                    </span>
                    <span className="text-right text-sm font-semibold text-red-600">
                      +{formatDecimal(i.saranBeli)} {i.namaSatuanDefault}
                    </span>
                    {showCost && (
                      <span className="text-right text-sm">{formatRupiah(est(i))}</span>
                    )}
                  </div>

                  <div className="flex items-start justify-between gap-3 py-3.5 lg:hidden">
                    <div className="min-w-0">
                      <p className="text-sm font-medium">{i.nama}</p>
                      <p className="mt-0.5 text-xs text-slate-400">
                        {i.kategori} · min {formatDecimal(i.stokMinimum)} {i.satuanDasar}
                      </p>
                      <div className="mt-1">{status(i)}</div>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className={`text-sm font-medium ${c}`}>
                        Stok {formatDecimal(i.stokSaatIni)} {i.satuanDasar}
                      </p>
                      <p className="text-sm font-semibold text-red-600">
                        Beli +{formatDecimal(i.saranBeli)}
                      </p>
                      {showCost && (
                        <p className="text-xs text-slate-400">{formatRupiah(est(i))}</p>
                      )}
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}

        {!loading && !items.length && (
          <SmEmpty>Semua stok aman. Tidak ada produk yang perlu dibeli.</SmEmpty>
        )}

        {!loading && !!items.length && (
          <div
            className={`flex items-center border-t border-slate-200 py-4 text-sm text-slate-500 ${
              showCost ? "justify-between" : "justify-center"
            }`}
          >
            <span>{items.length} produk perlu dibeli</span>
            {showCost && (
              <span>
                Total estimasi:{" "}
                <span className="font-semibold text-slate-900">{formatRupiah(totalEstimasi)}</span>
              </span>
            )}
          </div>
        )}
      </div>
    </PageWrap>
  );
}
