"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, Eye } from "lucide-react";
import {
  PageHeader,
  Card,
  CardContent,
  Badge,
  ResponsiveTable,
  EmptyState,
  Skeleton,
  Button,
} from "@/components/ui";
import { formatRupiah, formatDateTime, formatDayDate } from "@/lib/formatters";

export default function PelangganDetailPage() {
  const params = useParams();
  const id = params.id as string;
  const [customer, setCustomer] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/pelanggan/analytics?period=all")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        const found = (data?.customers || []).find((c: any) => c.id === id) || null;
        setCustomer(found);
      })
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-10 w-1/3" />
        <Skeleton className="h-32 w-full" />
        <Skeleton className="h-48 w-full" />
      </div>
    );
  }

  if (!customer) {
    return (
      <EmptyState
        title="Pelanggan tidak ditemukan"
        action={
          <Link href="/pelanggan">
            <Button variant="secondary">Kembali</Button>
          </Link>
        }
      />
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={customer.nama}
        description={`${customer.kode} · Terdaftar ${formatDayDate(customer.dibuatPada)}`}
        actions={
          <Link href="/pelanggan">
            <Button variant="secondary" leftIcon={<ArrowLeft className="w-4 h-4" />}>
              Kembali
            </Button>
          </Link>
        }
      />

      {/* Informasi Pelanggan */}
      <Card>
        <CardContent className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-sm">
          <div>
            <p className="text-xs text-slate-500">Kode Pelanggan</p>
            <p className="font-mono font-medium mt-0.5">{customer.kode}</p>
          </div>
          <div>
            <p className="text-xs text-slate-500">Nomor WhatsApp</p>
            <p className="font-mono mt-0.5">{customer.telepon || "-"}</p>
          </div>
          <div>
            <p className="text-xs text-slate-500">Alamat</p>
            <p className="mt-0.5">{customer.alamat || "-"}</p>
          </div>
          <div>
            <p className="text-xs text-slate-500">Status</p>
            <div className="mt-0.5">
              <Badge variant={customer.aktif ? "success" : "neutral"}>
                {customer.aktif ? "Aktif" : "Nonaktif"}
              </Badge>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Ringkasan Pembelian */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <Card className="p-4">
          <p className="text-xs text-slate-500">Total Transaksi</p>
          <p className="text-xl font-semibold tabular-nums mt-1">{customer.jumlahTransaksi}</p>
        </Card>
        <Card className="p-4">
          <p className="text-xs text-slate-500">Total Belanja</p>
          <p className="text-xl font-semibold font-mono tabular-nums mt-1">
            {formatRupiah(customer.totalBelanja)}
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-xs text-slate-500">Rata-rata Transaksi</p>
          <p className="text-xl font-semibold font-mono tabular-nums mt-1">
            {formatRupiah(customer.rataRata)}
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-xs text-slate-500">Transaksi Terakhir</p>
          <p className="text-sm font-medium mt-1.5">
            {customer.transaksiTerakhir ? formatDayDate(customer.transaksiTerakhir) : "-"}
          </p>
        </Card>
      </div>

      {/* Riwayat Transaksi */}
      <ResponsiveTable
        data={customer.transaksi || []}
        keyExtractor={(t: any) => t.id}
        emptyState={
          <EmptyState
            title="Belum ada riwayat pembelian"
            description="Transaksi yang terhubung dengan pelanggan ini akan tampil di sini."
          />
        }
        columns={[
          {
            key: "tanggal",
            header: "Tanggal",
            render: (t: any) => <span className="text-xs">{formatDateTime(t.dibuatPada)}</span>,
          },
          {
            key: "nomor",
            header: "No. Transaksi",
            render: (t: any) => <span className="font-mono text-xs">{t.nomorTransaksi}</span>,
          },
          {
            key: "total",
            header: "Total",
            align: "right",
            render: (t: any) => (
              <span className="font-mono font-semibold tabular-nums">
                {formatRupiah(t.total)}
              </span>
            ),
          },
          {
            key: "metode",
            header: "Metode Pembayaran",
            render: (t: any) => <Badge variant="neutral">{t.metodePembayaran}</Badge>,
          },
          {
            key: "status",
            header: "Status",
            render: (t: any) => (
              <Badge variant={t.status === "LUNAS" ? "success" : "warning"}>{t.status}</Badge>
            ),
          },
          {
            key: "aksi",
            header: "Aksi",
            align: "center",
            render: (t: any) => (
              <Link
                href={`/transaksi?q=${encodeURIComponent(t.nomorTransaksi)}`}
                className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-slate-900"
              >
                <Eye className="w-3.5 h-3.5" />
                Detail
              </Link>
            ),
          },
        ]}
      />
    </div>
  );
}
