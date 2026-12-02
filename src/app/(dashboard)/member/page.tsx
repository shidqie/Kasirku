"use client";

import { useEffect, useState, useMemo, useRef } from "react";
import { TableSkeletonRows } from "@/components/shared/Skeleton";
import Link from "next/link";
import {
  Users,
  Receipt,
  UserPlus,
  AlertCircle,
  CheckCircle,
  Pencil,
  Trash2,
  X,
  FileText,
  Phone,
  Check,
  Plus,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  MoreVertical,
  Eye,
} from "lucide-react";
import { formatRupiah } from "@/lib/formatters";
import { Button, Card } from "@/components/ui";
import { formatMemberCode } from "@/lib/codification";
import { generateAllMembersPDF } from "@/lib/pdf-bon-member";
import { Pagination } from "@/components/shared/Pagination";
import { TambahKasbonDrawer } from "@/components/member/TambahKasbonDrawer";
import { DataTable, DataTableHeader, DataTableHead, DataTableBody, DataTableEmpty } from "@/components/shared/DataTable";
import { TableSearchRow, TableFilterPills } from "@/components/shared/TableToolbar";

interface MemberItem {
  id: string;
  nama: string;
  telepon: string | null;
  alamat: string | null;
  subMembers?: string[];
  batasKasbon: number;
  saldoUtangCache: number;
  sisaLimit: number;
  hasOldDebt: boolean;
  aktif: boolean;
}

type DebtFilter = "ALL" | "DEBT" | "CLEARED";

export default function MemberListPage() {
  const [members, setMembers] = useState<MemberItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [filterDebt, setFilterDebt] = useState<DebtFilter>("ALL");
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [downloadingAllPdf, setDownloadingAllPdf] = useState(false);

  // Pagination & Selection PDF
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [isPdfSelectMode, setIsPdfSelectMode] = useState(false);
  const [selectedMemberIds, setSelectedMemberIds] = useState<string[]>([]);

  // Modal Tambah Member (CREATE)
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [newNama, setNewNama] = useState("");
  const [newTelepon, setNewTelepon] = useState("");
  const [newAlamat, setNewAlamat] = useState("");
  const [newSubMembers, setNewSubMembers] = useState<string[]>([]);
  const [newSubInput, setNewSubInput] = useState("");
  const [newSaldoAwal, setNewSaldoAwal] = useState<number>(0);
  const [submittingAdd, setSubmittingAdd] = useState(false);

  // Modal Edit Member (UPDATE)
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [editingMember, setEditingMember] = useState<MemberItem | null>(null);
  const [editNama, setEditNama] = useState("");
  const [editTelepon, setEditTelepon] = useState("");
  const [editAlamat, setEditAlamat] = useState("");
  const [editSubMembers, setEditSubMembers] = useState<string[]>([]);
  const [editSubInput, setEditSubInput] = useState("");
  const [submittingEdit, setSubmittingEdit] = useState(false);

  // Modal Hapus Member (DELETE)
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const [deletingMember, setDeletingMember] = useState<MemberItem | null>(null);
  const [submittingDelete, setSubmittingDelete] = useState(false);

  // Dropdown PDF & Slide Drawer Tambah Kasbon
  const [isPdfMenuOpen, setIsPdfMenuOpen] = useState(false);
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const pdfMenuRef = useRef<HTMLDivElement>(null);
  const [isKasbonOpen, setIsKasbonOpen] = useState(false);

  useEffect(() => {
    if (!isPdfMenuOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (pdfMenuRef.current && !pdfMenuRef.current.contains(e.target as Node)) {
        setIsPdfMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, [isPdfMenuOpen]);

  const fetchMembers = async () => {
    try {
      setLoading(true);
      const res = await fetch(`/api/members?search=${encodeURIComponent(search)}`);
      const data = await res.json();
      if (res.ok) {
        const piutangMembers = (data.members || []).filter(
          (m: any) =>
            m.saldoUtangCache > 0 ||
            (m._count?.kasbonMutasi ?? 0) > 0 ||
            (m._count?.kasbonPembayaran ?? 0) > 0
        );
        setMembers(piutangMembers);
      }
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchMembers();
  }, [search]);

  // Auto-dismiss Toast Notifications
  useEffect(() => {
    if (success) {
      const timer = setTimeout(() => setSuccess(null), 4000);
      return () => clearTimeout(timer);
    }
  }, [success]);

  useEffect(() => {
    if (error) {
      const timer = setTimeout(() => setError(null), 5000);
      return () => clearTimeout(timer);
    }
  }, [error]);

  // Statistik Ringkasan Piutang
  const totalPelanggan = members.length;
  const totalPiutang = members.reduce((acc, m) => acc + (m.saldoUtangCache || 0), 0);
  const memberBerutang = members.filter((m) => (m.saldoUtangCache || 0) > 0).length;
  const memberLunas = totalPelanggan - memberBerutang;

  // Filter Data Berdasarkan Status Utang
  const filteredMembers = useMemo(() => {
    return members.filter((m) => {
      const debt = m.saldoUtangCache || 0;
      if (filterDebt === "DEBT") return debt > 0;
      if (filterDebt === "CLEARED") return debt <= 0;
      return true;
    });
  }, [members, filterDebt]);

  // 1. CREATE: Tambah Member Baru
  const handleCreateMember = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newNama.trim()) {
      setError("Nama pelanggan wajib diisi");
      return;
    }

    setSubmittingAdd(true);
    setError(null);
    setSuccess(null);

    try {
      const res = await fetch("/api/members", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nama: newNama.trim(),
          telepon: newTelepon.trim() || null,
          alamat: newAlamat.trim() || null,
          subMembers: newSubMembers,
          batasKasbon: 1000000,
          saldoAwal: Number(newSaldoAwal),
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal mendaftarkan pelanggan piutang");

      setSuccess(`Pelanggan "${newNama}" berhasil ditambahkan!`);
      setIsAddOpen(false);
      setNewNama("");
      setNewTelepon("");
      setNewAlamat("");
      setNewSubMembers([]);
      setNewSubInput("");
      setNewSaldoAwal(0);
      fetchMembers();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setSubmittingAdd(false);
    }
  };

  // 2. UPDATE: Edit Member
  const handleOpenEdit = (m: MemberItem) => {
    setEditingMember(m);
    setEditNama(m.nama);
    setEditTelepon(m.telepon || "");
    setEditAlamat(m.alamat || "");
    setEditSubMembers(Array.isArray(m.subMembers) ? m.subMembers : []);
    setEditSubInput("");
    setError(null);
    setIsEditOpen(true);
  };

  const handleUpdateMember = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingMember) return;
    if (!editNama.trim()) {
      setError("Nama pelanggan tidak boleh kosong");
      return;
    }

    setSubmittingEdit(true);
    setError(null);
    setSuccess(null);

    try {
      const res = await fetch(`/api/members/${editingMember.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nama: editNama.trim(),
          telepon: editTelepon.trim() || null,
          alamat: editAlamat.trim() || null,
          subMembers: editSubMembers,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal memperbarui data pelanggan");

      setSuccess(`Data "${editNama}" berhasil diperbarui!`);
      setIsEditOpen(false);
      setEditingMember(null);
      fetchMembers();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setSubmittingEdit(false);
    }
  };

  // 3. DELETE: Hapus / Nonaktifkan Member
  const handleOpenDelete = (m: MemberItem) => {
    setDeletingMember(m);
    setError(null);
    setIsDeleteOpen(true);
  };

  const handleDeleteMember = async () => {
    if (!deletingMember) return;
    setSubmittingDelete(true);
    setError(null);
    setSuccess(null);

    try {
      const res = await fetch(`/api/members/${deletingMember.id}`, {
        method: "DELETE",
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal menghapus pelanggan");

      setSuccess(data.message || `Data "${deletingMember.nama}" berhasil dihapus.`);
      setIsDeleteOpen(false);
      setDeletingMember(null);
      fetchMembers();
    } catch (err: any) {
      setError(err.message);
      setIsDeleteOpen(false);
    } finally {
      setSubmittingDelete(false);
    }
  };

  const memberCodeMap = useMemo(() => {
    const sorted = [...members].sort((a: any, b: any) => {
      const ta = a.createdAt ? new Date(a.createdAt).getTime() : 0;
      const tb = b.createdAt ? new Date(b.createdAt).getTime() : 0;
      return ta - tb;
    });
    const map: Record<string, string> = {};
    sorted.forEach((m: any, idx: number) => {
      map[m.id] = formatMemberCode(idx + 1);
    });
    return map;
  }, [members]);

  const toggleSelectMember = (id: string) => {
    setSelectedMemberIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const allFilteredSelected =
    filteredMembers.length > 0 &&
    filteredMembers.every((m) => selectedMemberIds.includes(m.id));

  const toggleSelectAllFiltered = () => {
    if (allFilteredSelected) {
      const filteredSet = new Set(filteredMembers.map((m) => m.id));
      setSelectedMemberIds((prev) => prev.filter((id) => !filteredSet.has(id)));
    } else {
      const merged = new Set([...selectedMemberIds, ...filteredMembers.map((m) => m.id)]);
      setSelectedMemberIds(Array.from(merged));
    }
  };

  const handleDownloadAllPDF = async () => {
    const targetMembers =
      selectedMemberIds.length > 0
        ? filteredMembers.filter((m) => selectedMemberIds.includes(m.id))
        : filteredMembers;

    if (targetMembers.length === 0) return;
    setDownloadingAllPdf(true);
    try {
      let storeInfo = { namaToko: "Toko Sembako" } as any;
      try {
        const sRes = await fetch("/api/settings");
        if (sRes.ok) {
          const sData = await sRes.json();
          if (sData?.settings) storeInfo = sData.settings;
        }
      } catch {}

      const filterLabel =
        selectedMemberIds.length > 0
          ? `${targetMembers.length} Pelanggan Terpilih`
          : filterDebt === "DEBT"
          ? "Punya Utang"
          : filterDebt === "CLEARED"
          ? "Lunas"
          : "Semua Pelanggan";

      const detailList = await Promise.all(
        targetMembers.map(async (m) => {
          try {
            const res = await fetch(`/api/members/${m.id}`);
            if (res.ok) {
              const d = await res.json();
              return d?.member || undefined;
            }
          } catch {}
          return undefined;
        })
      );

      await generateAllMembersPDF(
        targetMembers.map((m, i) => ({
          kode: memberCodeMap[m.id] || "MBR-0001",
          nama: m.nama,
          telepon: m.telepon,
          alamat: m.alamat,
          batasKasbon: m.batasKasbon,
          saldoUtangCache: m.saldoUtangCache,
          detail: detailList[i],
        })),
        storeInfo,
        filterLabel
      );

      if (isPdfSelectMode) {
        setIsPdfSelectMode(false);
        setSelectedMemberIds([]);
      }
    } catch (err: any) {
      setError(err?.message || "Gagal membuat PDF rekap pelanggan");
    } finally {
      setDownloadingAllPdf(false);
    }
  };

  const paginatedMembers = filteredMembers.slice(
    (currentPage - 1) * pageSize,
    currentPage * pageSize
  );

  return (
    <div
      onClick={() => setOpenMenuId(null)}
      className="flex-1 min-h-0 w-full flex flex-col overflow-hidden select-none"
    >
      <div className="shrink-0 space-y-2">
      {/* Header Utama Minimalis (Sesuai Prototipe Produk & Harga) */}
      <div className="pb-2 flex items-center justify-between gap-4">
        <div className="min-w-0">
          <h2 className="text-display font-bold text-[#0F172A] dark:text-zinc-100 tracking-tight">
            Piutang &amp; Kasbon
          </h2>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => setIsAddOpen(true)}
            className="h-9 px-2 text-[#64748B] dark:text-zinc-400 hover:text-[#0F172A] dark:hover:text-zinc-100 font-medium transition-colors inline-flex items-center gap-1.5 text-sm cursor-pointer"
          >
            <span>Pelanggan</span>
          </button>

          {!isPdfSelectMode ? (
            <div ref={pdfMenuRef} className="relative">
              <button
                type="button"
                disabled={downloadingAllPdf || filteredMembers.length === 0}
                onClick={() => setIsPdfMenuOpen((prev) => !prev)}
                className="h-9 px-2 text-[#64748B] dark:text-zinc-400 hover:text-[#0F172A] dark:hover:text-zinc-100 disabled:opacity-40 font-medium transition-colors inline-flex items-center gap-1 text-sm cursor-pointer"
                title="Opsi unduh laporan PDF"
              >
                <span>{downloadingAllPdf ? "PDF..." : "PDF"}</span>
                <ChevronDown className="w-3.5 h-3.5" />
              </button>

              {isPdfMenuOpen && (
                <div className="absolute right-0 top-full mt-1.5 w-44 rounded-xl bg-white dark:bg-zinc-900 border border-[#e3e6ea] dark:border-zinc-700 shadow-lg z-30 py-1 overflow-hidden">
                  <button
                    type="button"
                    onClick={() => {
                      setIsPdfMenuOpen(false);
                      handleDownloadAllPDF();
                    }}
                    className="w-full px-3 py-2 text-left text-xs font-medium text-[#1d2127] dark:text-zinc-200 hover:bg-[#f6f7f8] dark:hover:bg-zinc-800 flex items-center gap-2 cursor-pointer"
                  >
                    <FileText className="w-3.5 h-3.5 text-blue-500" />
                    <span>Unduh Semua</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setIsPdfMenuOpen(false);
                      setSelectedMemberIds([]);
                      setIsPdfSelectMode(true);
                    }}
                    className="w-full px-3 py-2 text-left text-xs font-medium text-[#1d2127] dark:text-zinc-200 hover:bg-[#f6f7f8] dark:hover:bg-zinc-800 flex items-center gap-2 cursor-pointer"
                  >
                    <Check className="w-3.5 h-3.5 text-slate-500" />
                    <span>Pilih Pelanggan</span>
                  </button>
                </div>
              )}
            </div>
          ) : (
            <>
              <button
                type="button"
                onClick={() => {
                  setIsPdfSelectMode(false);
                  setSelectedMemberIds([]);
                }}
                className="h-9 px-3 text-[#64748B] hover:text-[#0F172A] font-medium text-sm cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={downloadingAllPdf || selectedMemberIds.length === 0}
                onClick={handleDownloadAllPDF}
                className="h-9 px-4 bg-blue-600 hover:bg-blue-700 text-white disabled:opacity-40 font-medium rounded-full text-sm inline-flex items-center gap-1.5 cursor-pointer"
              >
                <span>{downloadingAllPdf ? "Membuat..." : `Unduh (${selectedMemberIds.length})`}</span>
              </button>
            </>
          )}

          <button
            type="button"
            onClick={() => setIsKasbonOpen(true)}
            className="h-9 px-4 sm:px-5 bg-[#111827] hover:bg-slate-800 dark:bg-white dark:hover:bg-zinc-200 active:scale-95 text-white dark:text-zinc-900 font-medium rounded-full transition-all inline-flex items-center gap-1.5 text-sm cursor-pointer"
          >
            <span>Tambah kasbon</span>
          </button>
        </div>
      </div>

      {/* Ringkasan 3 Kolom Flat Hairline */}
      <div className="grid grid-cols-3 divide-x divide-[#eef0f3] dark:divide-zinc-800 border-y border-[#eef0f3] dark:border-zinc-800 py-2.5">
        <div className="pr-4">
          <span className="text-xs text-[#64748B] dark:text-zinc-400 block">Total pelanggan</span>
          <p className="text-base sm:text-lg font-semibold text-[#0F172A] dark:text-zinc-100 tabular-nums mt-0.5">
            {totalPelanggan} <span className="text-xs font-normal text-[#64748B]">orang</span>
          </p>
        </div>
        <div className="px-4">
          <span className="text-xs text-[#64748B] dark:text-zinc-400 block">Total saldo piutang</span>
          <p className="text-base sm:text-lg font-semibold text-[#BE123C] dark:text-rose-400 font-mono tabular-nums mt-0.5">
            {formatRupiah(totalPiutang)}
          </p>
        </div>
        <div className="pl-4">
          <span className="text-xs text-[#64748B] dark:text-zinc-400 block">Pelanggan berutang</span>
          <p className="text-base sm:text-lg font-semibold text-[#955700] dark:text-amber-400 tabular-nums mt-0.5">
            {memberBerutang} <span className="text-xs font-normal text-[#64748B]">dari {totalPelanggan} orang</span>
          </p>
        </div>
      </div>

      {/* Filter Tab Garis Bawah & Pencarian Minimalis */}
      <TableSearchRow
        value={search}
        onChange={(val) => {
          setSearch(val);
          setCurrentPage(1);
        }}
        placeholder="Cari nama atau no. HP pelanggan"
        onRefresh={fetchMembers}
        loading={loading}
      />

      <div className="flex items-center justify-between gap-4 border-b border-slate-200 dark:border-zinc-800 pb-2">
        <TableFilterPills
          value={filterDebt}
          onChange={(val) => {
            setFilterDebt(val);
            setCurrentPage(1);
          }}
          items={[
            { value: "ALL", label: "Semua", count: members.length },
            { value: "DEBT", label: "Punya utang", count: memberBerutang, accent: "amber" },
            { value: "CLEARED", label: "Lunas", count: memberLunas },
          ]}
        />
        {!loading && (
          <span className="text-slate-400 dark:text-zinc-500 text-caption tabular-nums shrink-0 pt-2">
            {Math.min(currentPage * pageSize, filteredMembers.length)} dari {filteredMembers.length} pelanggan
          </span>
        )}
      </div>

      {/* Toast Notification Popup di Pojok Kanan Atas */}
      <div className="fixed top-5 right-5 z-[9999] max-w-sm w-full space-y-2.5 pointer-events-none">
        {success && (
          <div className="pointer-events-auto p-4 bg-white/95 backdrop-blur-md border border-emerald-200/90 rounded-2xl shadow-xl flex items-start gap-3 animate-in fade-in slide-in-from-top-3 duration-200">
            <div className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0 mt-0.5 border border-emerald-100">
              <CheckCircle className="w-4 h-4" />
            </div>
            <div className="flex-1 text-caption">
              <p className="font-bold text-slate-900 mb-0.5">Berhasil!</p>
              <p className="text-slate-600 leading-relaxed font-medium">{success}</p>
            </div>
            <button
              onClick={() => setSuccess(null)}
              className="p-1 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100 transition-colors shrink-0"
              title="Tutup"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {error && (
          <div className="pointer-events-auto p-4 bg-white/95 backdrop-blur-md border border-rose-200/90 rounded-2xl shadow-xl flex items-start gap-3 animate-in fade-in slide-in-from-top-3 duration-200">
            <div className="w-8 h-8 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center shrink-0 mt-0.5 border border-rose-100">
              <AlertCircle className="w-4 h-4" />
            </div>
            <div className="flex-1 text-caption">
              <p className="font-bold text-slate-900 mb-0.5">Terjadi Kendala</p>
              <p className="text-slate-600 leading-relaxed font-medium">{error}</p>
            </div>
            <button
              onClick={() => setError(null)}
              className="p-1 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100 transition-colors shrink-0"
              title="Tutup"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>
      </div>

      {/* Tabel Daftar Member Minimalist (Header Tetap + Body Scrollable) */}
      <div className="mt-3 flex-1 min-h-0 flex flex-col overflow-hidden">
        {/* Mobile Card List (< md) */}
        <div className="md:hidden flex-1 overflow-y-auto divide-y divide-[#eef0f3] dark:divide-zinc-800">
          {loading ? (
            <div className="py-8 text-center text-caption text-slate-400">Memuat data pelanggan...</div>
          ) : filteredMembers.length === 0 ? (
            <div className="py-10 text-center text-caption text-slate-400">
              {search
                ? "Tidak ada pelanggan yang cocok dengan pencarian."
                : filterDebt === "DEBT"
                ? "Tidak ada pelanggan yang memiliki utang aktif saat ini."
                : "Belum ada data pelanggan piutang."}
            </div>
          ) : (
            paginatedMembers.map((m) => {
              const hasDebt = (m.saldoUtangCache || 0) > 0;
              return (
                <div key={m.id} className="py-3.5 space-y-2.5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-2.5 min-w-0">
                      {isPdfSelectMode && (
                        <input
                          type="checkbox"
                          checked={selectedMemberIds.includes(m.id)}
                          onChange={() => toggleSelectMember(m.id)}
                          aria-label={`Pilih ${m.nama} untuk PDF`}
                          className="mt-1 w-4 h-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500 shrink-0 cursor-pointer"
                        />
                      )}
                      <div className="min-w-0">
                        <Link
                          href={`/member/${m.id}`}
                          className="font-semibold text-body text-slate-900 dark:text-zinc-100 flex items-center gap-2 truncate"
                        >
                          <span className="text-micro font-mono font-semibold text-slate-400 shrink-0">
                            {memberCodeMap[m.id]}
                          </span>
                          <span className="truncate">{m.nama}</span>
                        </Link>
                        <p className="text-caption text-slate-500 dark:text-zinc-400 mt-0.5">
                          {m.telepon || "Tanpa No. HP"} {m.alamat ? `· ${m.alamat}` : ""}
                        </p>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <span className="text-micro text-slate-400 block">Total utang</span>
                      <span
                        className={`text-body font-bold tabular-nums ${
                          hasDebt ? "text-rose-600" : "text-slate-400"
                        }`}
                      >
                        {formatRupiah(m.saldoUtangCache || 0)}
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Link
                      href={`/member/${m.id}`}
                      className="flex-1 h-10 rounded-xl bg-slate-100 dark:bg-zinc-800 text-blue-600 dark:text-blue-400 text-caption font-semibold flex items-center justify-center gap-1.5"
                    >
                      <FileText className="w-3.5 h-3.5" />
                      <span>Detail Bon</span>
                    </Link>
                    <button
                      type="button"
                      onClick={() => handleOpenEdit(m)}
                      className="h-10 px-3.5 rounded-xl bg-slate-100 dark:bg-zinc-800 text-amber-600 text-caption font-semibold flex items-center gap-1"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                      <span>Edit</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleOpenDelete(m)}
                      className="h-10 px-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/30 text-rose-600 text-caption font-semibold flex items-center gap-1"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Desktop Fixed Header + Scrollable Body (Sesuai Prototipe Produk & Harga) */}
        <div className="hidden md:flex flex-1 min-h-0 flex-col overflow-hidden">
          <div
            style={{ scrollbarGutter: "stable" }}
            className="shrink-0 overflow-y-auto border-t border-b border-[#eef0f3] dark:border-zinc-800 bg-white dark:bg-[#141417]"
          >
            <table className="w-full table-fixed text-sm text-left">
              <colgroup>
                {isPdfSelectMode && <col className="w-10" />}
                <col className="w-[110px]" />
                <col />
                <col className="w-[155px]" />
                <col className="w-[180px]" />
                <col className="w-[145px]" />
                <col className="w-[52px]" />
              </colgroup>
              <thead className="bg-white dark:bg-[#141417] text-xs font-medium text-[#64748B] dark:text-zinc-400">
                <tr>
                  {isPdfSelectMode && (
                    <th className="py-3 pl-2 pr-2">
                      <input
                        type="checkbox"
                        checked={allFilteredSelected}
                        onChange={toggleSelectAllFiltered}
                        aria-label="Pilih semua pelanggan untuk PDF"
                        title="Pilih semua pelanggan"
                        className="w-4 h-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500 cursor-pointer"
                      />
                    </th>
                  )}
                  <th className="py-3 px-4 !text-left">Kode</th>
                  <th className="py-3 px-4 !text-left">Nama pelanggan</th>
                  <th className="py-3 px-4 !text-left">No. HP / WA</th>
                  <th className="py-3 px-4 !text-left">Alamat</th>
                  <th className="py-3 px-4 !text-right">Total utang</th>
                  <th className="py-3 px-3 !text-center">Aksi</th>
                </tr>
              </thead>
            </table>
          </div>

          <div
            style={{ scrollbarGutter: "stable" }}
            className="flex-1 min-h-0 overflow-y-auto bg-white dark:bg-[#141417]"
          >
            <table className="w-full table-fixed text-sm text-left">
              <colgroup>
                {isPdfSelectMode && <col className="w-10" />}
                <col className="w-[110px]" />
                <col />
                <col className="w-[155px]" />
                <col className="w-[180px]" />
                <col className="w-[145px]" />
                <col className="w-[52px]" />
              </colgroup>
              <tbody className="divide-y divide-[#eef0f3] dark:divide-zinc-800/70">
                {loading ? (
                  <TableSkeletonRows rows={6} cols={isPdfSelectMode ? 7 : 6} />
                ) : filteredMembers.length === 0 ? (
                  <DataTableEmpty colSpan={isPdfSelectMode ? 7 : 6} className="py-12">
                    <Users className="w-8 h-8 mx-auto mb-2 text-slate-300 stroke-[1.5]" />
                    {search
                      ? "Tidak ada pelanggan yang cocok dengan pencarian."
                      : filterDebt === "DEBT"
                      ? "Tidak ada pelanggan yang memiliki utang aktif saat ini."
                      : "Belum ada data pelanggan piutang."}
                  </DataTableEmpty>
                ) : (
                  paginatedMembers.map((m) => {
                    const hasDebt = (m.saldoUtangCache || 0) > 0;

                    return (
                      <tr
                        key={m.id}
                        className={`hover:bg-[#F8FAFC] dark:hover:bg-zinc-800/40 transition-colors duration-150 ${
                          selectedMemberIds.includes(m.id) ? "bg-blue-50/50 dark:bg-blue-950/20" : ""
                        }`}
                      >
                        {isPdfSelectMode && (
                          <td className="py-3.5 pl-2 pr-2">
                            <input
                              type="checkbox"
                              checked={selectedMemberIds.includes(m.id)}
                              onChange={() => toggleSelectMember(m.id)}
                              aria-label={`Pilih ${m.nama} untuk PDF`}
                              className="w-4 h-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500 cursor-pointer"
                            />
                          </td>
                        )}

                        {/* Kode */}
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <span className="text-xs font-mono text-[#64748B] dark:text-zinc-400">
                            {memberCodeMap[m.id]}
                          </span>
                        </td>

                        {/* Nama Pelanggan */}
                        <td className="py-3.5 px-4">
                          <Link
                            href={`/member/${m.id}`}
                            className="font-semibold text-sm text-[#0F172A] dark:text-zinc-100 hover:underline block truncate"
                            title={`Lihat detail ${m.nama}`}
                          >
                            {m.nama}
                          </Link>
                        </td>

                        {/* No HP */}
                        <td className="py-3.5 px-4 text-xs text-[#475569] dark:text-zinc-400 font-mono truncate">
                          {m.telepon || <span className="italic text-[#94A3B8]">-</span>}
                        </td>

                        {/* Alamat */}
                        <td className="py-3.5 px-4 text-xs text-[#475569] dark:text-zinc-400 truncate" title={m.alamat || ""}>
                          {m.alamat || <span className="italic text-[#94A3B8]">-</span>}
                        </td>

                        {/* Total Utang */}
                        <td className="py-3.5 px-4 text-right tabular-nums whitespace-nowrap">
                          {hasDebt ? (
                            <span className="font-semibold text-sm text-[#BE123C] dark:text-rose-400">
                              {formatRupiah(m.saldoUtangCache)}
                            </span>
                          ) : (
                            <span className="text-xs text-[#94A3B8]">Rp 0</span>
                          )}
                        </td>

                        {/* Aksi (Menu ⋮ Minimalis) */}
                        <td className="py-3.5 px-3 text-center whitespace-nowrap relative">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setOpenMenuId((prev) => (prev === m.id ? null : m.id));
                            }}
                            aria-label={`Aksi ${m.nama}`}
                            className="w-8 h-8 rounded-lg inline-flex items-center justify-center text-[#64748B] hover:text-[#0F172A] hover:bg-[#f6f7f8] dark:hover:bg-zinc-800 transition-colors cursor-pointer"
                          >
                            <MoreVertical className="w-4 h-4" />
                          </button>

                          {openMenuId === m.id && (
                            <div
                              onClick={(e) => e.stopPropagation()}
                              className="absolute right-3 top-11 z-40 w-40 rounded-xl border border-[#e3e6ea] dark:border-zinc-700 bg-white dark:bg-zinc-900 shadow-lg p-1.5 text-left"
                            >
                              <Link
                                href={`/member/${m.id}`}
                                className="w-full px-3 py-2 rounded-lg text-sm font-medium text-[#1d2127] dark:text-zinc-200 hover:bg-[#f6f7f8] dark:hover:bg-zinc-800 flex items-center gap-2.5 transition-colors"
                              >
                                <Eye className="w-4 h-4 text-[#68707c]" />
                                <span>Detail Bon</span>
                              </Link>
                              <button
                                type="button"
                                onClick={() => {
                                  setOpenMenuId(null);
                                  handleOpenEdit(m);
                                }}
                                className="w-full px-3 py-2 rounded-lg text-left text-sm font-medium text-[#1d2127] dark:text-zinc-200 hover:bg-[#f6f7f8] dark:hover:bg-zinc-800 flex items-center gap-2.5 transition-colors cursor-pointer"
                              >
                                <Pencil className="w-4 h-4 text-[#68707c]" />
                                <span>Edit</span>
                              </button>
                              <div className="my-1 border-t border-[#e3e6ea] dark:border-zinc-800" />
                              <button
                                type="button"
                                onClick={() => {
                                  setOpenMenuId(null);
                                  handleOpenDelete(m);
                                }}
                                className="w-full px-3 py-2 rounded-lg text-left text-sm font-medium text-[#c4201a] dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 flex items-center gap-2.5 transition-colors cursor-pointer"
                              >
                                <Trash2 className="w-4 h-4" />
                                <span>Hapus</span>
                              </button>
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {filteredMembers.length > 0 && (() => {
        const totalPages = Math.max(1, Math.ceil(filteredMembers.length / pageSize));
        const startItem = (currentPage - 1) * pageSize + 1;
        const endItem = Math.min(currentPage * pageSize, filteredMembers.length);
        return (
          <div className="shrink-0 py-2.5 px-1 flex items-center justify-between gap-3 border-t border-[#eef0f3] dark:border-zinc-800 bg-white dark:bg-[#141417] text-xs text-[#64748B] dark:text-zinc-400 tabular-nums">
            <span>
              Menampilkan {startItem}–{endItem} dari {filteredMembers.length.toLocaleString("id-ID")} pelanggan · {pageSize} / halaman
            </span>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                disabled={currentPage <= 1}
                onClick={() => setCurrentPage(currentPage - 1)}
                aria-label="Halaman sebelumnya"
                className="w-7 h-7 rounded-md inline-flex items-center justify-center text-[#475569] hover:bg-[#f6f7f8] dark:hover:bg-zinc-800 disabled:opacity-35 disabled:pointer-events-none cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="text-[#64748B] dark:text-zinc-400">Halaman</span>
              <input
                type="text"
                inputMode="numeric"
                aria-label="Nomor halaman"
                value={currentPage}
                onChange={(e) => {
                  const n = parseInt(e.target.value.replace(/\D/g, ""), 10);
                  if (!Number.isNaN(n) && n >= 1 && n <= totalPages) {
                    setCurrentPage(n);
                  }
                }}
                className="w-10 h-7 text-center font-semibold text-[#0F172A] dark:text-zinc-100 bg-transparent !border-0 !border-b !border-[#e3e6ea] dark:!border-zinc-700 !rounded-none !shadow-none focus:!outline-none focus:!ring-0 focus:!border-[#0F172A]"
              />
              <span className="text-[#64748B] dark:text-zinc-400">/ {totalPages}</span>
              <button
                type="button"
                disabled={currentPage >= totalPages}
                onClick={() => setCurrentPage(currentPage + 1)}
                aria-label="Halaman berikutnya"
                className="w-7 h-7 rounded-md inline-flex items-center justify-center text-[#475569] hover:bg-[#f6f7f8] dark:hover:bg-zinc-800 disabled:opacity-35 disabled:pointer-events-none cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        );
      })()}

      {/* SLIDE DRAWER TAMBAH DATA PIUTANG (CREATE) */}
      {isAddOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex justify-end drawer-backdrop"
          onClick={() => setIsAddOpen(false)}
        >
          <div
            className="bg-white dark:bg-zinc-900 h-full w-full max-w-md shadow-2xl border-l border-slate-200 dark:border-zinc-800 flex flex-col font-sans drawer-panel"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-zinc-800 shrink-0">
              <h3 className="font-bold text-body-lg text-slate-900 dark:text-zinc-100 flex items-center gap-2">
                <UserPlus className="w-4 h-4 text-slate-700 dark:text-zinc-300" />
                Tambah Pelanggan Baru
              </h3>
              <button
                type="button"
                onClick={() => setIsAddOpen(false)}
                className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100 dark:hover:bg-zinc-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateMember} className="flex-1 flex flex-col min-h-0">
              <div className="flex-1 overflow-y-auto px-6 py-5 space-y-4">
                <div>
                  <label className="field-label">
                    Nama Pelanggan <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={newNama}
                    onChange={(e) => setNewNama(e.target.value)}
                    placeholder="Contoh: Pak Slamet / Warung Berkah"
                    className="ctl"
                  />
                </div>

                <div>
                  <label className="field-label">
                    No. Telepon / WhatsApp
                  </label>
                  <input
                    type="text"
                    value={newTelepon}
                    onChange={(e) => setNewTelepon(e.target.value)}
                    placeholder="Contoh: 081234567890"
                    className="ctl"
                  />
                </div>

                <div>
                  <label className="field-label">
                    Alamat Lengkap
                  </label>
                  <textarea
                    rows={3}
                    value={newAlamat}
                    onChange={(e) => setNewAlamat(e.target.value)}
                    placeholder="Alamat domisili atau toko pelanggan"
                    className="ctl-ta"
                  />
                </div>

                <div>
                  <label className="field-label">
                    Saldo Awal Catatan Lama (Rp)
                  </label>
                  <div className="relative">
                    <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-caption font-bold text-slate-400 pointer-events-none select-none">
                      Rp
                    </span>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={newSaldoAwal ? newSaldoAwal.toLocaleString("id-ID") : ""}
                      onChange={(e) => {
                        const digits = e.target.value.replace(/\D/g, "");
                        setNewSaldoAwal(digits ? parseInt(digits, 10) : 0);
                      }}
                      placeholder="0"
                      className="ctl pl-10 font-semibold text-right"
                    />
                  </div>
                  <span className="text-caption text-slate-400 mt-1 block">
                    Kosongkan atau isi 0 jika tidak ada piutang buku fisik lama
                  </span>
                </div>

                <div>
                  <label className="field-label">
                    Anggota Pengambil (Opsional)
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={newSubInput}
                      onChange={(e) => setNewSubInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          const val = newSubInput.trim();
                          if (val && !newSubMembers.includes(val)) {
                            setNewSubMembers([...newSubMembers, val]);
                          }
                          setNewSubInput("");
                        }
                      }}
                      placeholder="Contoh: Istri / Pak Joko"
                      className="ctl flex-1"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const val = newSubInput.trim();
                        if (val && !newSubMembers.includes(val)) {
                          setNewSubMembers([...newSubMembers, val]);
                        }
                        setNewSubInput("");
                      }}
                      className="px-3.5 h-10 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-zinc-800 text-slate-700 dark:text-zinc-200 text-caption font-semibold transition-colors cursor-pointer shrink-0"
                    >
                      Tambah
                    </button>
                  </div>
                  {newSubMembers.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 mt-2">
                      {newSubMembers.map((sub, idx) => (
                        <span
                          key={idx}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-zinc-800 text-slate-700 dark:text-zinc-200 text-caption font-medium"
                        >
                          <span>{sub}</span>
                          <button
                            type="button"
                            onClick={() => setNewSubMembers(newSubMembers.filter((_, i) => i !== idx))}
                            className="text-slate-400 hover:text-rose-600 cursor-pointer"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <div className="px-6 py-4 border-t border-slate-200 dark:border-zinc-800 flex gap-2.5 shrink-0 bg-slate-50/50 dark:bg-zinc-900">
                <button
                  type="button"
                  onClick={() => setIsAddOpen(false)}
                  className="w-1/2 h-11 bg-white dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 hover:bg-slate-50 text-slate-700 dark:text-zinc-200 font-semibold rounded-[14px] text-caption transition-colors cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={submittingAdd}
                  className="w-1/2 h-11 bg-slate-900 hover:bg-slate-800 dark:bg-white dark:text-zinc-900 active:scale-95 disabled:opacity-50 text-white font-semibold rounded-[14px] text-caption shadow-2xs transition-all duration-150 cursor-pointer"
                >
                  {submittingAdd ? "Menyimpan..." : "Simpan Pelanggan"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* SLIDE DRAWER EDIT DATA PIUTANG (UPDATE) */}
      {isEditOpen && editingMember && (
        <div
          className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex justify-end drawer-backdrop"
          onClick={() => {
            setIsEditOpen(false);
            setEditingMember(null);
          }}
        >
          <div
            className="bg-white dark:bg-zinc-900 h-full w-full max-w-md shadow-2xl border-l border-slate-200 dark:border-zinc-800 flex flex-col font-sans drawer-panel"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-zinc-800 shrink-0">
              <h3 className="font-bold text-body-lg text-slate-900 dark:text-zinc-100 flex items-center gap-2">
                <Pencil className="w-4 h-4 text-slate-700 dark:text-zinc-300" />
                Ubah Data Pelanggan
              </h3>
              <button
                type="button"
                onClick={() => {
                  setIsEditOpen(false);
                  setEditingMember(null);
                }}
                className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100 dark:hover:bg-zinc-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleUpdateMember} className="flex-1 flex flex-col min-h-0">
              <div className="flex-1 overflow-y-auto px-6 py-5 space-y-4">
                <div>
                  <label className="field-label">
                    Nama Pelanggan <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={editNama}
                    onChange={(e) => setEditNama(e.target.value)}
                    className="ctl"
                  />
                </div>

                <div>
                  <label className="field-label">
                    No. Telepon / WhatsApp
                  </label>
                  <input
                    type="text"
                    value={editTelepon}
                    onChange={(e) => setEditTelepon(e.target.value)}
                    placeholder="Contoh: 081234567890"
                    className="ctl"
                  />
                </div>

                <div>
                  <label className="field-label">
                    Alamat Lengkap
                  </label>
                  <textarea
                    rows={3}
                    value={editAlamat}
                    onChange={(e) => setEditAlamat(e.target.value)}
                    placeholder="Alamat domisili atau toko pelanggan"
                    className="ctl-ta"
                  />
                </div>

                <div>
                  <label className="field-label">
                    Anggota Pengambil (Opsional)
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={editSubInput}
                      onChange={(e) => setEditSubInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          const val = editSubInput.trim();
                          if (val && !editSubMembers.includes(val)) {
                            setEditSubMembers([...editSubMembers, val]);
                          }
                          setEditSubInput("");
                        }
                      }}
                      placeholder="Contoh: Istri / Pak Joko"
                      className="ctl flex-1"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const val = editSubInput.trim();
                        if (val && !editSubMembers.includes(val)) {
                          setEditSubMembers([...editSubMembers, val]);
                        }
                        setEditSubInput("");
                      }}
                      className="px-3.5 h-10 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-zinc-800 text-slate-700 dark:text-zinc-200 text-caption font-semibold transition-colors cursor-pointer shrink-0"
                    >
                      Tambah
                    </button>
                  </div>
                  {editSubMembers.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 mt-2">
                      {editSubMembers.map((sub, idx) => (
                        <span
                          key={idx}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-zinc-800 text-slate-700 dark:text-zinc-200 text-caption font-medium"
                        >
                          <span>{sub}</span>
                          <button
                            type="button"
                            onClick={() => setEditSubMembers(editSubMembers.filter((_, i) => i !== idx))}
                            className="text-slate-400 hover:text-rose-600 cursor-pointer"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <div className="px-6 py-4 border-t border-slate-200 dark:border-zinc-800 flex gap-2.5 shrink-0 bg-slate-50/50 dark:bg-zinc-900">
                <button
                  type="button"
                  onClick={() => {
                    setIsEditOpen(false);
                    setEditingMember(null);
                  }}
                  className="w-1/2 h-11 bg-white dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 hover:bg-slate-50 text-slate-700 dark:text-zinc-200 font-semibold rounded-[14px] text-caption transition-colors cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={submittingEdit}
                  className="w-1/2 h-11 bg-slate-900 hover:bg-slate-800 dark:bg-white dark:text-zinc-900 active:scale-95 disabled:opacity-50 text-white font-semibold rounded-[14px] text-caption shadow-2xs transition-all duration-150 cursor-pointer"
                >
                  {submittingEdit ? "Menyimpan..." : "Simpan Perubahan"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* SLIDE DRAWER TAMBAH KASBON */}
      <TambahKasbonDrawer
        isOpen={isKasbonOpen}
        onClose={() => setIsKasbonOpen(false)}
        members={members}
        memberCodeMap={memberCodeMap}
        onSuccess={(msg) => {
          setSuccess(msg);
          fetchMembers();
        }}
        onError={(msg) => setError(msg)}
      />

      {/* MODAL KONFIRMASI HAPUS (DELETE) */}
      {isDeleteOpen && deletingMember && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-sm w-full p-5 sm:p-6 shadow-xl border border-slate-200/80 animate-in fade-in zoom-in-95 space-y-4 font-sans">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center shrink-0">
                <Trash2 className="w-4 h-4" />
              </div>
              <div>
                <h3 className="font-bold text-body text-slate-900">Konfirmasi Hapus Data</h3>
                <p className="text-caption text-slate-500">{deletingMember.nama}</p>
              </div>
            </div>

            {deletingMember.saldoUtangCache > 0 ? (
              <div className="p-3 bg-rose-50 border border-rose-200/80 rounded-xl space-y-1">
                <div className="flex items-center gap-1.5 text-caption font-semibold text-rose-700">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                  <span>Pelanggan Memiliki Utang Aktif</span>
                </div>
                <p className="text-caption text-rose-600 leading-relaxed">
                  Member ini masih memiliki saldo utang sebesar{" "}
                  <strong>{formatRupiah(deletingMember.saldoUtangCache)}</strong>. Pelanggan tidak dapat
                  dihapus sebelum utang dilunasi atau disesuaikan ke Rp 0.
                </p>
              </div>
            ) : (
              <p className="text-caption text-slate-600 leading-relaxed">
                Apakah Anda yakin ingin menghapus data pelanggan <strong>{deletingMember.nama}</strong>? Jika
                memiliki riwayat mutasi lama, akun akan dinonaktifkan secara aman.
              </p>
            )}

            <div className="flex gap-2 pt-2">
              <button
                type="button"
                onClick={() => {
                  setIsDeleteOpen(false);
                  setDeletingMember(null);
                }}
                className="w-1/2 h-9 bg-slate-100 hover:bg-slate-200/90 text-slate-700 hover:text-slate-900 font-medium rounded-xl text-caption transition-colors cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={submittingDelete || deletingMember.saldoUtangCache > 0}
                onClick={handleDeleteMember}
                className="w-1/2 h-9 bg-rose-600 hover:bg-rose-700 active:scale-95 disabled:opacity-40 text-white font-medium rounded-xl text-caption shadow-2xs hover:shadow-xs transition-all duration-150 cursor-pointer"
              >
                {submittingDelete ? "Menyimpan..." : "Ya, Hapus Data"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
