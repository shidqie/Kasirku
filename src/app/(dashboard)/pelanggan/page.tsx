"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Plus, Search, Users, Eye, Pencil, Power, Trash2 } from "lucide-react";
import {
  PageHeader,
  Button,
  Input,
  Badge,
  ResponsiveTable,
  Modal,
  EmptyState,
  Skeleton,
  useToast,
} from "@/components/ui";
import { formatRupiah, formatDayDate } from "@/lib/formatters";

interface CustomerRow {
  id: string;
  kode: string;
  nama: string;
  telepon: string | null;
  alamat: string | null;
  aktif: boolean;
  dibuatPada: string;
  jumlahTransaksi: number;
  totalBelanja: number;
  rataRata: number;
  transaksiTerakhir: string | null;
}

export default function PelangganPage() {
  const toast = useToast();
  const [customers, setCustomers] = useState<CustomerRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"ALL" | "ACTIVE" | "INACTIVE">("ALL");
  const [sortBy, setSortBy] = useState<"nama" | "transaksi" | "belanja">("nama");
  const [page, setPage] = useState(1);
  const pageSize = 20;

  // Modal Tambah / Edit
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<CustomerRow | null>(null);
  const [nama, setNama] = useState("");
  const [telepon, setTelepon] = useState("");
  const [alamat, setAlamat] = useState("");
  const [saving, setSaving] = useState(false);

  // Modal Hapus
  const [deleteTarget, setDeleteTarget] = useState<CustomerRow | null>(null);
  const [deleting, setDeleting] = useState(false);

  const fetchCustomers = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/pelanggan/analytics?period=all");
      const data = await res.json();
      if (res.ok) setCustomers(data.customers || []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchCustomers();
  }, [fetchCustomers]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return customers
      .filter((c) => {
        if (statusFilter === "ACTIVE" && !c.aktif) return false;
        if (statusFilter === "INACTIVE" && c.aktif) return false;
        if (!q) return true;
        return (
          c.nama.toLowerCase().includes(q) ||
          c.kode.toLowerCase().includes(q) ||
          (c.telepon || "").toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        if (sortBy === "transaksi") return b.jumlahTransaksi - a.jumlahTransaksi;
        if (sortBy === "belanja") return b.totalBelanja - a.totalBelanja;
        return a.nama.localeCompare(b.nama, "id");
      });
  }, [customers, search, statusFilter, sortBy]);

  const paginated = filtered.slice((page - 1) * pageSize, page * pageSize);
  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));

  const openCreate = () => {
    setEditing(null);
    setNama("");
    setTelepon("");
    setAlamat("");
    setModalOpen(true);
  };

  const openEdit = (c: CustomerRow) => {
    setEditing(c);
    setNama(c.nama);
    setTelepon(c.telepon || "");
    setAlamat(c.alamat || "");
    setModalOpen(true);
  };

  const handleSave = async () => {
    if (!nama.trim() || saving) return;
    setSaving(true);
    try {
      const url = editing ? `/api/members/${editing.id}` : "/api/members";
      const method = editing ? "PATCH" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nama: nama.trim(),
          telepon: telepon.trim() || null,
          alamat: alamat.trim() || null,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error || "Gagal menyimpan pelanggan");
      toast.success(editing ? "Data pelanggan diperbarui." : "Pelanggan berhasil ditambahkan.");
      setModalOpen(false);
      fetchCustomers();
    } catch (err: any) {
      toast.error(err?.message || "Gagal menyimpan pelanggan");
    } finally {
      setSaving(false);
    }
  };

  const toggleActive = async (c: CustomerRow) => {
    try {
      const res = await fetch(`/api/members/${c.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ aktif: !c.aktif }),
      });
      if (!res.ok) throw new Error("Gagal mengubah status pelanggan");
      toast.success(`Pelanggan ${!c.aktif ? "diaktifkan" : "dinonaktifkan"}.`);
      fetchCustomers();
    } catch (err: any) {
      toast.error(err?.message || "Gagal mengubah status");
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget || deleting) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/members/${deleteTarget.id}`, { method: "DELETE" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error || "Gagal menghapus pelanggan");
      const msg =
        data?.result?.mode === "DEACTIVATED"
          ? `Pelanggan "${deleteTarget.nama}" dinonaktifkan karena sudah memiliki riwayat transaksi.`
          : `Pelanggan "${deleteTarget.nama}" berhasil dihapus.`;
      toast.success(msg);
      setDeleteTarget(null);
      fetchCustomers();
    } catch (err: any) {
      toast.error(err?.message || "Gagal menghapus pelanggan");
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Daftar Pelanggan"
        description="Kelola data pelanggan terdaftar dan pantau aktivitas pembelian."
        actions={
          <div className="flex items-center gap-2">
            <Link href="/pelanggan/teratas">
              <Button variant="secondary">Pelanggan Teratas</Button>
            </Link>
            <Button onClick={openCreate} leftIcon={<Plus className="w-4 h-4" />}>
              Tambah Pelanggan
            </Button>
          </div>
        }
      />

      {/* Filter & Search */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="w-full sm:max-w-xs">
          <Input
            placeholder="Cari kode, nama, atau WhatsApp..."
            leftIcon={<Search className="w-4 h-4" />}
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
          />
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <select
            aria-label="Filter status"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value as any);
              setPage(1);
            }}
            className="min-h-[44px] h-11 px-3 rounded-lg border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-sm"
          >
            <option value="ALL">Semua Status</option>
            <option value="ACTIVE">Aktif</option>
            <option value="INACTIVE">Nonaktif</option>
          </select>
          <select
            aria-label="Urutkan"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as any)}
            className="min-h-[44px] h-11 px-3 rounded-lg border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-sm"
          >
            <option value="nama">Urut: Nama (A-Z)</option>
            <option value="transaksi">Urut: Transaksi Terbanyak</option>
            <option value="belanja">Urut: Total Belanja Terbesar</option>
          </select>
        </div>
      </div>

      {loading ? (
        <div className="space-y-3">
          <Skeleton className="h-12 w-full" />
          <Skeleton className="h-12 w-full" />
          <Skeleton className="h-12 w-full" />
        </div>
      ) : (
        <ResponsiveTable
          data={paginated}
          keyExtractor={(r) => r.id}
          emptyState={
            <EmptyState
              icon={<Users className="w-5 h-5" />}
              title="Belum ada pelanggan"
              description="Tambahkan pelanggan pertama untuk melacak riwayat pembelian."
              action={<Button onClick={openCreate}>Tambah Pelanggan</Button>}
            />
          }
          columns={[
            {
              key: "kode",
              header: "Kode Pelanggan",
              render: (r) => <span className="font-mono text-xs text-slate-500">{r.kode}</span>,
            },
            {
              key: "nama",
              header: "Nama Pelanggan",
              render: (r) => (
                <Link
                  href={`/pelanggan/${r.id}`}
                  className="font-semibold text-slate-900 dark:text-zinc-100 hover:underline"
                >
                  {r.nama}
                </Link>
              ),
            },
            {
              key: "telepon",
              header: "No. WhatsApp",
              render: (r) => <span className="font-mono text-xs">{r.telepon || "-"}</span>,
            },
            {
              key: "jumlah",
              header: "Jumlah Transaksi",
              align: "right",
              render: (r) => <span className="font-mono tabular-nums">{r.jumlahTransaksi}</span>,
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
              key: "terakhir",
              header: "Transaksi Terakhir",
              render: (r) => (
                <span className="text-xs text-slate-500">
                  {r.transaksiTerakhir ? formatDayDate(r.transaksiTerakhir) : "-"}
                </span>
              ),
            },
            {
              key: "status",
              header: "Status",
              render: (r) => (
                <Badge variant={r.aktif ? "success" : "neutral"}>
                  {r.aktif ? "Aktif" : "Nonaktif"}
                </Badge>
              ),
            },
            {
              key: "aksi",
              header: "Aksi",
              align: "center",
              render: (r) => (
                <div className="inline-flex items-center gap-1">
                  <Link
                    href={`/pelanggan/${r.id}`}
                    className="p-2 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 dark:hover:bg-zinc-800"
                    title="Detail & Riwayat Pembelian"
                  >
                    <Eye className="w-4 h-4" />
                  </Link>
                  <button
                    type="button"
                    onClick={() => openEdit(r)}
                    className="p-2 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 dark:hover:bg-zinc-800 cursor-pointer"
                    title="Edit"
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleActive(r)}
                    className="p-2 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 dark:hover:bg-zinc-800 cursor-pointer"
                    title={r.aktif ? "Nonaktifkan" : "Aktifkan"}
                  >
                    <Power className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(r)}
                    className="p-2 rounded-lg text-rose-500 hover:text-rose-700 hover:bg-rose-50 dark:hover:bg-rose-950/30 cursor-pointer"
                    title="Hapus Pelanggan"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ),
            },
          ]}
        />
      )}

      {filtered.length > 0 && (
        <div className="flex items-center justify-between text-xs text-slate-500">
          <span>
            Menampilkan {(page - 1) * pageSize + 1}–{Math.min(page * pageSize, filtered.length)} dari{" "}
            {filtered.length} pelanggan
          </span>
          <div className="flex items-center gap-2">
            <Button size="sm" variant="secondary" disabled={page <= 1} onClick={() => setPage(page - 1)}>
              Sebelumnya
            </Button>
            <span>
              {page} / {totalPages}
            </span>
            <Button
              size="sm"
              variant="secondary"
              disabled={page >= totalPages}
              onClick={() => setPage(page + 1)}
            >
              Berikutnya
            </Button>
          </div>
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => !saving && setModalOpen(false)}
        title={editing ? "Edit Pelanggan" : "Tambah Pelanggan"}
        footer={
          <>
            <Button variant="secondary" disabled={saving} onClick={() => setModalOpen(false)}>
              Batal
            </Button>
            <Button loading={saving} disabled={!nama.trim() || saving} onClick={handleSave}>
              Simpan
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <Input
            label="Nama Pelanggan *"
            value={nama}
            onChange={(e) => setNama(e.target.value)}
            placeholder="Contoh: Budi Santoso"
          />
          <Input
            label="Nomor WhatsApp"
            value={telepon}
            onChange={(e) => setTelepon(e.target.value)}
            placeholder="0812xxxxxxxx"
            inputMode="tel"
          />
          <Input
            label="Alamat"
            value={alamat}
            onChange={(e) => setAlamat(e.target.value)}
            placeholder="Alamat lengkap (opsional)"
          />
        </div>
      </Modal>

      <Modal
        open={Boolean(deleteTarget)}
        onClose={() => !deleting && setDeleteTarget(null)}
        title="Hapus Pelanggan"
        description={
          deleteTarget
            ? `Yakin ingin menghapus pelanggan "${deleteTarget.nama}"?`
            : undefined
        }
        footer={
          <>
            <Button variant="secondary" disabled={deleting} onClick={() => setDeleteTarget(null)}>
              Batal
            </Button>
            <Button variant="danger" loading={deleting} disabled={deleting} onClick={handleDelete}>
              Hapus
            </Button>
          </>
        }
      >
        <p className="text-sm text-slate-600 dark:text-zinc-300">
          Data pelanggan akan dihapus permanen. Pastikan tidak ada transaksi/piutang aktif yang masih bergantung pada pelanggan ini.
        </p>
      </Modal>
    </div>
  );
}
