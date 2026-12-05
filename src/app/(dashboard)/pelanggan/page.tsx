"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useToast } from "@/components/shared/ToastProvider";
import { PageHead, SearchField, Select, FormSheet, UF } from "@/components/ui/proto";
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

const GP =
  "lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)_4.5rem_6.5rem_9rem_4.5rem_11rem]";

const LNK = "text-sm text-slate-700 underline underline-offset-4 hover:text-slate-900";

export default function PelangganPage() {
  const toast = useToast();
  const [customers, setCustomers] = useState<CustomerRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"ALL" | "ACTIVE" | "INACTIVE">("ALL");
  const [sortBy, setSortBy] = useState<"nama" | "transaksi" | "belanja">("nama");
  const [page, setPage] = useState(1);
  const pageSize = 10;

  const [editing, setEditing] = useState<CustomerRow | null>(null);
  const [nama, setNama] = useState("");
  const [telepon, setTelepon] = useState("");
  const [alamat, setAlamat] = useState("");
  const [saving, setSaving] = useState(false);
  const [formOpen, setFormOpen] = useState(false);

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

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const current = Math.min(page, totalPages);
  const paginated = filtered.slice((current - 1) * pageSize, current * pageSize);

  const openCreate = () => {
    setEditing(null);
    setNama("");
    setTelepon("");
    setAlamat("");
    setFormOpen(true);
  };

  const openEdit = (c: CustomerRow) => {
    setEditing(c);
    setNama(c.nama);
    setTelepon(c.telepon || "");
    setAlamat(c.alamat || "");
    setFormOpen(true);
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
      toast.success(editing ? "Pelanggan diperbarui." : `Pelanggan ${nama.trim()} ditambahkan.`);
      setFormOpen(false);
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
      toast.success(c.nama + (c.aktif ? " dinonaktifkan." : " diaktifkan."));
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

  const pill = (c: CustomerRow) => (
    <span className={`text-xs ${c.aktif ? "text-emerald-700" : "text-slate-400"}`}>
      {c.aktif ? "Aktif" : "Nonaktif"}
    </span>
  );

  const acts = (c: CustomerRow, stacked?: boolean) => (
    <div className={stacked ? "flex shrink-0 flex-col items-end gap-3" : "flex items-center gap-3"}>
      <button type="button" onClick={() => openEdit(c)} className={LNK}>
        Edit
      </button>
      <button type="button" onClick={() => toggleActive(c)} className={LNK}>
        {c.aktif ? "Nonaktifkan" : "Aktifkan"}
      </button>
      <button
        type="button"
        onClick={() => setDeleteTarget(c)}
        className="text-xs text-rose-500 hover:underline"
      >
        Hapus
      </button>
    </div>
  );

  return (
    <section className="mx-auto flex h-full min-h-0 w-full max-w-6xl flex-col overflow-hidden bg-white p-4 text-slate-900 sm:p-6">
      <PageHead
        title="Daftar Pelanggan"
        sub="Kelola data pelanggan terdaftar dan pantau aktivitas pembelian."
      >
        <Link
          href="/pelanggan/teratas"
          className="hidden h-10 items-center justify-center rounded-lg border border-slate-200 px-3 text-sm text-slate-600 transition-colors hover:bg-slate-50 sm:inline-flex sm:h-9"
        >
          Pelanggan Teratas
        </Link>
        <button
          type="button"
          onClick={openCreate}
          className="h-10 rounded-lg bg-slate-900 px-4 text-sm font-medium text-white transition-colors hover:bg-slate-700 sm:h-9"
        >
          + Tambah
        </button>
      </PageHead>

      <div className="mt-4 grid shrink-0 grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center">
        <SearchField
          value={search}
          onChange={(v) => {
            setSearch(v);
            setPage(1);
          }}
          placeholder="Cari nama atau WhatsApp..."
          className="col-span-2 sm:basis-48"
        />
        <Select
          value={statusFilter}
          onChange={(v) => {
            setStatusFilter(v as typeof statusFilter);
            setPage(1);
          }}
          ariaLabel="Status"
          className="min-w-0 sm:w-44"
          options={[
            { value: "ALL", label: "Semua Status" },
            { value: "ACTIVE", label: "Aktif" },
            { value: "INACTIVE", label: "Nonaktif" },
          ]}
        />
        <Select
          value={sortBy}
          onChange={(v) => setSortBy(v as typeof sortBy)}
          ariaLabel="Urutkan"
          className="min-w-0 sm:w-48"
          options={[
            { value: "nama", label: "Nama (A-Z)" },
            { value: "transaksi", label: "Transaksi terbanyak" },
            { value: "belanja", label: "Total belanja" },
          ]}
        />
      </div>

      <div
        data-scroll
        className="mt-3 min-h-0 flex-1 overflow-y-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        <div
          className={`hidden border-b border-slate-200 py-2.5 text-xs text-slate-400 lg:grid lg:items-center lg:gap-3 lg:px-2 ${GP}`}
        >
          <span>Nama</span>
          <span>WhatsApp</span>
          <span className="text-right">Transaksi</span>
          <span className="text-right">Total belanja</span>
          <span>Terakhir</span>
          <span>Status</span>
          <span />
        </div>

        {loading ? (
          <p className="py-16 text-center text-sm text-slate-400">Memuat pelanggan…</p>
        ) : paginated.length ? (
          paginated.map((c) => (
            <div key={c.id} className="border-b border-slate-100">
              <div className={`hidden items-center gap-3 px-2 py-3.5 text-sm lg:grid ${GP}`}>
                <span className="min-w-0 truncate font-medium">
                  <Link href={`/pelanggan/${c.id}`} className="hover:underline">
                    {c.nama}
                  </Link>
                </span>
                <span className={c.telepon ? "text-slate-500" : "text-slate-300"}>
                  {c.telepon || "-"}
                </span>
                <span className="text-right text-slate-500">{c.jumlahTransaksi}</span>
                <span className="text-right font-medium">{formatRupiah(c.totalBelanja)}</span>
                <span className={c.transaksiTerakhir ? "text-slate-500" : "text-slate-300"}>
                  {c.transaksiTerakhir ? formatDayDate(c.transaksiTerakhir) : "-"}
                </span>
                {pill(c)}
                {acts(c)}
              </div>

              <div className="flex items-start justify-between gap-3 py-3.5 lg:hidden">
                <div className="min-w-0">
                  <Link href={`/pelanggan/${c.id}`} className="truncate text-sm font-medium hover:underline">
                    {c.nama}
                  </Link>
                  {c.telepon && <p className="text-xs text-slate-400">{c.telepon}</p>}
                  <p className="mt-2 text-sm font-medium">{formatRupiah(c.totalBelanja)}</p>
                  <p className="text-xs text-slate-400">
                    {c.jumlahTransaksi} transaksi · {pill(c)}
                  </p>
                </div>
                {acts(c, true)}
              </div>
            </div>
          ))
        ) : (
          <p className="py-16 text-center text-sm text-slate-400">Pelanggan tidak ditemukan</p>
        )}
      </div>

      <div className="flex shrink-0 items-center justify-between gap-3 pt-3 text-xs text-slate-400">
        <span className="min-w-0">
          {filtered.length
            ? `Menampilkan ${(current - 1) * pageSize + 1}–${Math.min(
                current * pageSize,
                filtered.length
              )} dari ${filtered.length} pelanggan`
            : "0 pelanggan"}
        </span>
        <div className="flex shrink-0 items-center gap-1 whitespace-nowrap">
          <button
            type="button"
            disabled={current <= 1}
            onClick={() => setPage(current - 1)}
            className="h-8 rounded-lg px-3 hover:bg-slate-50 disabled:text-slate-300"
          >
            Sebelumnya
          </button>
          <span>
            {current} / {totalPages}
          </span>
          <button
            type="button"
            disabled={current >= totalPages}
            onClick={() => setPage(current + 1)}
            className="h-8 rounded-lg px-3 hover:bg-slate-50 disabled:text-slate-300"
          >
            Berikutnya
          </button>
        </div>
      </div>

      {formOpen && (
        <FormSheet
          title={editing ? "Edit Pelanggan" : "Tambah Pelanggan"}
          onClose={() => !saving && setFormOpen(false)}
          onSave={handleSave}
          ok={nama.trim().length > 0 && !saving}
          label={saving ? "Menyimpan…" : "Simpan"}
        >
          <UF
            label="Nama pelanggan *"
            value={nama}
            onChange={setNama}
            ph="Contoh: Pak Joko"
          />
          <UF
            label="No. WhatsApp (opsional)"
            value={telepon}
            onChange={(v) => setTelepon(v.replace(/[^0-9+]/g, ""))}
            ph="08xxxxxxxxxx"
            inputMode="tel"
          />
          <UF
            label="Alamat (opsional)"
            value={alamat}
            onChange={setAlamat}
            ph="Alamat domisili atau toko"
          />
        </FormSheet>
      )}

      {deleteTarget && (
        <FormSheet
          title="Hapus pelanggan?"
          onClose={() => !deleting && setDeleteTarget(null)}
          onSave={handleDelete}
          label={deleting ? "Menghapus…" : "Hapus"}
          ok={!deleting}
        >
          <p className="text-sm text-slate-500">
            {deleteTarget.nama} ({deleteTarget.kode}) akan dihapus dari daftar pelanggan. Jika
            memiliki riwayat transaksi, akun akan dinonaktifkan secara aman.
          </p>
        </FormSheet>
      )}
    </section>
  );
}
