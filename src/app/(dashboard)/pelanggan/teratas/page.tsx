"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Eye, Trophy } from "lucide-react";
import {
  PageHeader,
  Section,
  ResponsiveTable,
  Badge,
  EmptyState,
  Skeleton,
  Input,
} from "@/components/ui";
import { formatRupiah, formatDayDate } from "@/lib/formatters";

interface TopCustomer {
  id: string;
  kode: string;
  nama: string;
  jumlahTransaksi: number;
  totalBelanja: number;
  rataRata: number;
  transaksiTerakhir: string | null;
}

const PERIODS = [
  { value: "today", label: "Hari Ini" },
  { value: "7d", label: "7 Hari Terakhir" },
  { value: "month", label: "Bulan Ini" },
  { value: "last_month", label: "Bulan Lalu" },
  { value: "year", label: "Tahun Ini" },
  { value: "all", label: "Semua Periode" },
  { value: "custom", label: "Custom Date" },
];

export default function PelangganTeratasPage() {
  const [period, setPeriod] = useState("month");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [topFrequent, setTopFrequent] = useState<TopCustomer[]>([]);
  const [topSpender, setTopSpender] = useState<TopCustomer[]>([]);
  const [loading, setLoading] = useState(true);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({ period });
      if (period === "custom" && startDate && endDate) {
        qs.set("start", startDate);
        qs.set("end", endDate);
      }
      const res = await fetch(`/api/pelanggan/analytics?${qs.toString()}`);
      const data = await res.json();
      if (res.ok) {
        setTopFrequent(data.topFrequent || []);
        setTopSpender(data.topSpender || []);
      }
    } finally {
      setLoading(false);
    }
  }, [period, startDate, endDate]);

  useEffect(() => {
    if (period === "custom" && (!startDate || !endDate)) return;
    loadData();
  }, [period, startDate, endDate, loadData]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Pelanggan Teratas"
        description="Analisis aktivitas pembelian pelanggan berdasarkan frekuensi dan total belanja."
      />

      {/* Filter Periode */}
      <div className="flex flex-wrap items-end gap-3">
        <select
          aria-label="Filter periode"
          value={period}
          onChange={(e) => setPeriod(e.target.value)}
          className="min-h-[44px] h-11 px-3 rounded-lg border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-sm"
        >
          {PERIODS.map((p) => (
            <option key={p.value} value={p.value}>
              {p.label}
            </option>
          ))}
        </select>

        {period === "custom" && (
          <div className="flex items-center gap-2">
            <Input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
            <span className="text-xs text-slate-400">s/d</span>
            <Input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} />
          </div>
        )}
      </div>

      {loading ? (
        <div className="space-y-3">
          <Skeleton className="h-12 w-full" />
          <Skeleton className="h-12 w-full" />
        </div>
      ) : (
        <div className="space-y-8">
          {/* A. Paling Sering Beli */}
          <Section
            title="A. Paling Sering Beli"
            description="Diurutkan berdasarkan jumlah transaksi selesai terbanyak."
          >
            <ResponsiveTable
              data={topFrequent.slice(0, 20)}
              keyExtractor={(r) => r.id}
              emptyState={
                <EmptyState
                  icon={<Trophy className="w-5 h-5" />}
                  title="Belum ada transaksi pelanggan"
                  description="Belum ada transaksi pelanggan terdaftar pada periode ini."
                />
              }
              columns={[
                {
                  key: "rank",
                  header: "Ranking",
                  render: (r) => {
                    const idx = topFrequent.findIndex((x) => x.id === r.id) + 1;
                    return <Badge variant={idx <= 3 ? "primary" : "neutral"}>#{idx}</Badge>;
                  },
                },
                {
                  key: "nama",
                  header: "Pelanggan",
                  render: (r) => (
                    <Link href={`/pelanggan/${r.id}`} className="font-semibold hover:underline">
                      {r.nama}
                    </Link>
                  ),
                },
                {
                  key: "jumlah",
                  header: "Jumlah Transaksi",
                  align: "right",
                  render: (r) => (
                    <span className="font-mono font-semibold tabular-nums">
                      {r.jumlahTransaksi} transaksi
                    </span>
                  ),
                },
                {
                  key: "belanja",
                  header: "Total Belanja",
                  align: "right",
                  render: (r) => (
                    <span className="font-mono tabular-nums">{formatRupiah(r.totalBelanja)}</span>
                  ),
                },
                {
                  key: "terakhir",
                  header: "Transaksi Terakhir",
                  render: (r) => (
                    <span className="text-xs text-slate-500">
                      {r.transaksiTerakhir ? formatDayDate(r.transaksiTerakhir) : "-"}
                    </span>
                  ),
                },
                {
                  key: "aksi",
                  header: "Aksi",
                  align: "center",
                  render: (r) => (
                    <Link
                      href={`/pelanggan/${r.id}`}
                      className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-slate-900"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      Detail
                    </Link>
                  ),
                },
              ]}
            />
          </Section>

          {/* B. Total Belanja Terbesar */}
          <Section
            title="B. Total Belanja Terbesar"
            description="Diurutkan berdasarkan akumulasi nominal pembelian terbesar."
          >
            <ResponsiveTable
              data={topSpender.slice(0, 20)}
              keyExtractor={(r) => r.id}
              emptyState={
                <EmptyState
                  icon={<Trophy className="w-5 h-5" />}
                  title="Belum ada transaksi pelanggan"
                  description="Belum ada transaksi pelanggan terdaftar pada periode ini."
                />
              }
              columns={[
                {
                  key: "rank",
                  header: "Ranking",
                  render: (r) => {
                    const idx = topSpender.findIndex((x) => x.id === r.id) + 1;
                    return <Badge variant={idx <= 3 ? "success" : "neutral"}>#{idx}</Badge>;
                  },
                },
                {
                  key: "nama",
                  header: "Pelanggan",
                  render: (r) => (
                    <Link href={`/pelanggan/${r.id}`} className="font-semibold hover:underline">
                      {r.nama}
                    </Link>
                  ),
                },
                {
                  key: "jumlah",
                  header: "Jumlah Transaksi",
                  align: "right",
                  render: (r) => (
                    <span className="font-mono tabular-nums">{r.jumlahTransaksi} transaksi</span>
                  ),
                },
                {
                  key: "belanja",
                  header: "Total Belanja",
                  align: "right",
                  render: (r) => (
                    <span className="font-mono font-semibold tabular-nums">
                      {formatRupiah(r.totalBelanja)}
                    </span>
                  ),
                },
                {
                  key: "rata",
                  header: "Rata-rata Transaksi",
                  align: "right",
                  render: (r) => (
                    <span className="font-mono text-xs text-slate-500 tabular-nums">
                      {formatRupiah(r.rataRata)}
                    </span>
                  ),
                },
                {
                  key: "aksi",
                  header: "Aksi",
                  align: "center",
                  render: (r) => (
                    <Link
                      href={`/pelanggan/${r.id}`}
                      className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-slate-900"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      Detail
                    </Link>
                  ),
                },
              ]}
            />
          </Section>
        </div>
      )}
    </div>
  );
}
