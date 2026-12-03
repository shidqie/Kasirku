"use client";

import { useCallback, useEffect, useState } from "react";
import { AlertTriangle, RefreshCw, Smartphone } from "lucide-react";
import { formatDateTime } from "@/lib/formatters";
import {
  DataTable,
  DataTableBody,
  DataTableContainer,
  DataTableEmpty,
  DataTableHead,
  DataTableHeader,
} from "@/components/shared/DataTable";
import { TableSkeletonRows } from "@/components/shared/Skeleton";

interface DeviceItem {
  id: string;
  nama: string;
  paketDiizinkan: string[];
  aktif: boolean;
  terakhirAktif: string | null;
  dibuatPada: string;
  online: boolean;
}

export default function QrisDevicesPage() {
  const [devices, setDevices] = useState<DeviceItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchDevices = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await fetch("/api/qris/devices", { cache: "no-store" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal memuat perangkat");
      setDevices(data.devices || []);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal memuat perangkat");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchDevices();
  }, [fetchDevices]);

  return (
    <div className="w-full flex flex-col lg:flex-1 lg:min-h-0 lg:overflow-hidden select-none">
      <div className="shrink-0">
        <div className="pb-6 border-b border-slate-200 dark:border-zinc-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-display font-bold text-slate-900 dark:text-zinc-100 tracking-tight">
              Perangkat Notifikasi
            </h2>
            <p className="text-caption text-slate-500 dark:text-zinc-400 mt-1">
              HP merchant yang mengirim notifikasi pembayaran QRIS. Secret tidak pernah ditampilkan di web.
            </p>
          </div>
          <button
            type="button"
            onClick={fetchDevices}
            title="Muat ulang"
            aria-label="Muat ulang"
            className="h-8 w-8 rounded-lg text-slate-500 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-zinc-800 flex items-center justify-center transition-colors active:scale-95 shrink-0 self-start sm:self-auto cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
          </button>
        </div>

        <div className="py-3 border-b border-slate-200 dark:border-zinc-800 flex items-center justify-between gap-3">
          <span className="text-caption font-medium text-slate-500 dark:text-zinc-400">
            {devices.length} perangkat terdaftar
          </span>
          <span className="text-caption text-slate-400 dark:text-zinc-500">
            Buat / rotasi / nonaktifkan lewat script `qris-device.ts`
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
              <DataTableHead>Nama Perangkat</DataTableHead>
              <DataTableHead>Status</DataTableHead>
              <DataTableHead>Terakhir Aktif</DataTableHead>
              <DataTableHead>Paket Aplikasi Diizinkan</DataTableHead>
              <DataTableHead>Dibuat</DataTableHead>
            </tr>
          </DataTableHeader>
          <DataTableBody className="text-caption">
            {loading ? (
              <TableSkeletonRows rows={4} cols={5} />
            ) : devices.length === 0 ? (
              <DataTableEmpty colSpan={5} className="py-12">
                <span className="inline-flex flex-col items-center gap-2">
                  <Smartphone className="w-6 h-6 text-slate-300 dark:text-zinc-600" />
                  Belum ada perangkat terdaftar.
                </span>
              </DataTableEmpty>
            ) : (
              devices.map((device) => (
                <tr
                  key={device.id}
                  className="hover:bg-slate-50/60 dark:hover:bg-zinc-800/40 transition-colors"
                >
                  <td className="py-3.5 pr-4">
                    <p className="font-semibold text-slate-900 dark:text-zinc-100">{device.nama}</p>
                    <p className="text-micro text-slate-400 font-mono">{device.id}</p>
                  </td>
                  <td className="py-3.5 px-4 whitespace-nowrap">
                    <span
                      className={`px-2 py-0.5 rounded-full border text-micro font-semibold ${
                        device.online
                          ? "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800/60"
                          : device.aktif
                          ? "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800/60"
                          : "bg-slate-100 text-slate-600 border-slate-200 dark:bg-zinc-800 dark:text-zinc-400 dark:border-zinc-700"
                      }`}
                    >
                      {device.online ? "Online" : device.aktif ? "Offline" : "Nonaktif"}
                    </span>
                  </td>
                  <td className="py-3.5 px-4 text-slate-500 dark:text-zinc-400 whitespace-nowrap">
                    {device.terakhirAktif ? formatDateTime(device.terakhirAktif) : "Belum pernah"}
                  </td>
                  <td className="py-3.5 px-4">
                    <div className="flex flex-wrap gap-1.5">
                      {device.paketDiizinkan.map((paket) => (
                        <span
                          key={paket}
                          className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-zinc-800 text-slate-700 dark:text-zinc-300 text-micro font-mono"
                        >
                          {paket}
                        </span>
                      ))}
                    </div>
                  </td>
                  <td className="py-3.5 pl-4 text-slate-500 dark:text-zinc-400 whitespace-nowrap">
                    {formatDateTime(device.dibuatPada)}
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
