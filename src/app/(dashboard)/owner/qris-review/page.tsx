"use client";

import { useCallback, useEffect, useState } from "react";
import { AlertTriangle, Check, RefreshCw } from "lucide-react";
import { formatDateTime, formatRupiah } from "@/lib/formatters";
import {
  DataTable,
  DataTableBody,
  DataTableContainer,
  DataTableEmpty,
  DataTableHead,
  DataTableHeader,
} from "@/components/shared/DataTable";
import { TableSkeletonRows } from "@/components/shared/Skeleton";

interface ReviewItem {
  kind: "notif" | "intent";
  id: string;
  amount: number | null;
  status: "UNMATCHED" | "LATE" | "UNPARSED" | "PAID";
  text: string;
  at: string;
  receivedAt: string;
}

const STATUS_STYLE: Record<ReviewItem["status"], string> = {
  UNMATCHED: "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800/60",
  LATE: "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800/60",
  UNPARSED: "bg-slate-100 text-slate-700 border-slate-200 dark:bg-zinc-800 dark:text-zinc-300 dark:border-zinc-700",
  PAID: "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800/60",
};

export default function QrisReviewPage() {
  const [items, setItems] = useState<ReviewItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [markingId, setMarkingId] = useState<string | null>(null);

  const fetchItems = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await fetch("/api/qris/review", { cache: "no-store" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal memuat data review");
      setItems(data.items || []);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal memuat data review");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchItems();
  }, [fetchItems]);

  const markReviewed = async (item: ReviewItem) => {
    setMarkingId(item.id);
    try {
      const res = await fetch(`/api/qris/review?id=${encodeURIComponent(item.id)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind: item.kind }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) throw new Error(data?.error || "Gagal menandai sudah ditinjau");
      setItems((prev) => prev.filter((it) => !(it.kind === item.kind && it.id === item.id)));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal menandai sudah ditinjau");
    } finally {
      setMarkingId(null);
    }
  };

  return (
    <div className="w-full flex flex-col lg:flex-1 lg:min-h-0 lg:overflow-hidden select-none">
      <div className="shrink-0">
        <div className="pb-6 border-b border-slate-200 dark:border-zinc-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-display font-bold text-slate-900 dark:text-zinc-100 tracking-tight">
              Review Pembayaran QRIS
            </h2>
            <p className="text-caption text-slate-500 dark:text-zinc-400 mt-1">
              Notifikasi yang tidak bisa dicocokkan otomatis dan intent lunas tanpa transaksi.
              Periksa di aplikasi merchant sebelum menindaklanjuti.
            </p>
          </div>
          <button
            type="button"
            onClick={fetchItems}
            title="Muat ulang"
            aria-label="Muat ulang"
            className="h-8 w-8 rounded-lg text-slate-500 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-zinc-800 flex items-center justify-center transition-colors active:scale-95 shrink-0 self-start sm:self-auto cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
          </button>
        </div>

        <div className="py-3 border-b border-slate-200 dark:border-zinc-800 flex items-center justify-between gap-3">
          <span className="text-caption font-medium text-slate-500 dark:text-zinc-400">
            {items.length} entri perlu ditinjau
          </span>
          <span className="text-caption text-slate-400 dark:text-zinc-500">
            Nominal tidak dapat diubah dari halaman ini
          </span>
        </div>

        {error && (
          <div className="mt-3 p-3 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/50 text-rose-700 dark:text-rose-300 text-caption flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}
      </div>

      <DataTableContainer>
        <DataTable>
          <DataTableHeader>
            <tr>
              <DataTableHead>Waktu</DataTableHead>
              <DataTableHead align="right">Nominal</DataTableHead>
              <DataTableHead>Status</DataTableHead>
              <DataTableHead>Teks Notifikasi</DataTableHead>
              <DataTableHead align="center">Aksi</DataTableHead>
            </tr>
          </DataTableHeader>
          <DataTableBody className="text-caption">
            {loading ? (
              <TableSkeletonRows rows={5} cols={5} />
            ) : items.length === 0 ? (
              <DataTableEmpty colSpan={5} className="py-12">
                Tidak ada pembayaran yang perlu ditinjau.
              </DataTableEmpty>
            ) : (
              items.map((item) => (
                <tr
                  key={`${item.kind}-${item.id}`}
                  className="hover:bg-slate-50/60 dark:hover:bg-zinc-800/40 transition-colors"
                >
                  <td className="py-3.5 pr-4 text-slate-500 dark:text-zinc-400 whitespace-nowrap">
                    {formatDateTime(item.at)}
                  </td>
                  <td className="py-3.5 px-4 text-right font-semibold text-slate-800 dark:text-zinc-200 whitespace-nowrap tabular-nums">
                    {item.amount === null ? "-" : formatRupiah(item.amount)}
                  </td>
                  <td className="py-3.5 px-4 whitespace-nowrap">
                    <span
                      className={`px-2 py-0.5 rounded-full border text-micro font-semibold ${STATUS_STYLE[item.status]}`}
                    >
                      {item.status}
                    </span>
                  </td>
                  <td className="py-3.5 px-4 text-slate-600 dark:text-zinc-300 max-w-[28rem]">
                    <p className="line-clamp-3 break-words">{item.text}</p>
                  </td>
                  <td className="py-3.5 pl-4 text-center whitespace-nowrap">
                    <button
                      type="button"
                      disabled={markingId === item.id}
                      onClick={() => markReviewed(item)}
                      className="h-8 px-3 rounded-lg border border-slate-200 dark:border-zinc-700 text-caption font-semibold text-slate-700 dark:text-zinc-200 hover:bg-slate-100 dark:hover:bg-zinc-800 disabled:opacity-40 inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <Check className="w-3.5 h-3.5" />
                      {markingId === item.id ? "Menyimpan..." : "Sudah ditinjau"}
                    </button>
                  </td>
                </tr>
              ))
            )}
          </DataTableBody>
        </DataTable>
      </DataTableContainer>
    </div>
  );
}
