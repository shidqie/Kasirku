"use client";

import { useEffect, useState, useMemo } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  UserPlus,
  AlertCircle,
  CheckCircle,
  Pencil,
  Trash2,
  X,
  FileText,
  Check,
  MoreVertical,
  MoreHorizontal,
  Eye,
  RefreshCw,
  ChevronLeft,
  ChevronRight,
  Plus,
} from "lucide-react";
import { formatRupiah } from "@/lib/formatters";
import { formatMemberCode } from "@/lib/codification";
import { generateAllMembersPDF } from "@/lib/pdf-bon-member";
import { TambahKasbonDrawer } from "@/components/member/TambahKasbonDrawer";
import { Popover, MenuItem, Sheet, SheetClose, UF } from "@/components/ui/proto";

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
type MenuSlot = "desktop" | "mobile";

export default function MemberListPage() {
  const router = useRouter();
  const [members, setMembers] = useState<MemberItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [filterDebt, setFilterDebt] = useState<DebtFilter>("ALL");
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [downloadingAllPdf, setDownloadingAllPdf] = useState(false);

  // Pagination & Selection PDF
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize] = useState(10);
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

  // Menu aksi & drawer Tambah Kasbon
  const [isPdfMenuOpen, setIsPdfMenuOpen] = useState(false);
  // Format: `${memberId}:${slot}`. Slot dibedakan karena tiap baris dirender
  // dua kali (desktop & mobile); satu kunci bersama membuat Popover yang
  // tersembunyi menutup menu yang terlihat sebelum klik sempat diproses.
  const [openMenuKey, setOpenMenuKey] = useState<string | null>(null);
  const [isKasbonOpen, setIsKasbonOpen] = useState(false);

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
    // eslint-disable-next-line react-hooks/exhaustive-deps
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

  const totalPages = Math.max(1, Math.ceil(filteredMembers.length / pageSize));
  const current = Math.min(currentPage, totalPages);
  const paginatedMembers = filteredMembers.slice(
    (current - 1) * pageSize,
    current * pageSize
  );
  const firstItem = filteredMembers.length ? (current - 1) * pageSize + 1 : 0;
  const lastItem = Math.min(current * pageSize, filteredMembers.length);

  const GRID =
    "grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)_8rem_3rem] items-center gap-3 px-3";

  // Tab filter + jumlah di tiap tab
  const tabs: [DebtFilter, string, number][] = [
    ["ALL", "Semua", totalPelanggan],
    ["DEBT", "Punya utang", memberBerutang],
    ["CLEARED", "Lunas", memberLunas],
  ];

  const rowMenu = (m: MemberItem, slot: MenuSlot) => {
    const menuKey = `${m.id}:${slot}`;
    const isOpen = openMenuKey === menuKey;
    // Tutup hanya jika yang tertutup memang menu ini
    const closeThis = () => setOpenMenuKey((prev) => (prev === menuKey ? null : prev));

    return (
      <div className="relative shrink-0">
        <button
          type="button"
          aria-label={`Aksi untuk ${m.nama}`}
          aria-haspopup="menu"
          aria-expanded={isOpen}
          onClick={() => setOpenMenuKey((prev) => (prev === menuKey ? null : menuKey))}
          className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100"
        >
          <MoreVertical className="h-4 w-4" />
        </button>
        <Popover open={isOpen} onClose={closeThis} width="w-52">
          <MenuItem
            icon={Eye}
            onClick={() => {
              setOpenMenuKey(null);
              router.push(`/member/${m.id}`);
            }}
          >
            Detail Bon
          </MenuItem>
          <MenuItem
            icon={Pencil}
            onClick={() => {
              setOpenMenuKey(null);
              handleOpenEdit(m);
            }}
          >
            Edit
          </MenuItem>
          <div className="my-1.5 border-t border-slate-200" />
          <MenuItem
            icon={Trash2}
            danger
            onClick={() => {
              setOpenMenuKey(null);
              handleOpenDelete(m);
            }}
          >
            Hapus
          </MenuItem>
        </Popover>
      </div>
    );
  };

  const selectCheckbox = (m: MemberItem) => (
    <input
      type="checkbox"
      checked={selectedMemberIds.includes(m.id)}
      onChange={() => toggleSelectMember(m.id)}
      aria-label={`Pilih ${m.nama} untuk PDF`}
      className="h-4 w-4 shrink-0 cursor-pointer rounded border-slate-300 text-slate-900 focus:ring-slate-400"
    />
  );

  return (
    <section className="mx-auto flex h-full min-h-0 w-full max-w-6xl flex-col overflow-hidden bg-white p-4 text-slate-900 sm:p-6">
      <header className="flex min-h-12 shrink-0 items-center justify-between gap-3 border-b border-slate-100 bg-white pb-3">
        <h1 className="min-w-0 truncate whitespace-nowrap text-xl font-semibold tracking-tight sm:text-2xl">
          Piutang &amp; Kasbon
        </h1>
        <div className="flex shrink-0 items-center gap-2">
          <div className="relative">
            <button
              type="button"
              aria-label="Aksi piutang"
              aria-expanded={isPdfMenuOpen}
              aria-haspopup="menu"
              onClick={() => setIsPdfMenuOpen((v) => !v)}
              className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 sm:h-9 sm:w-9"
            >
              <MoreHorizontal className="h-5 w-5" />
            </button>
            <Popover
              open={isPdfMenuOpen}
              onClose={() => setIsPdfMenuOpen(false)}
              width="w-56"
            >
              <MenuItem
                icon={UserPlus}
                onClick={() => {
                  setIsPdfMenuOpen(false);
                  setIsAddOpen(true);
                }}
              >
                Pelanggan
              </MenuItem>
              <div className="my-1.5 border-t border-slate-100" />
              <MenuItem
                icon={FileText}
                disabled={downloadingAllPdf || filteredMembers.length === 0}
                onClick={() => {
                  setIsPdfMenuOpen(false);
                  handleDownloadAllPDF();
                }}
              >
                {downloadingAllPdf ? "Membuat PDF…" : "Unduh PDF"}
              </MenuItem>
              <MenuItem
                icon={Check}
                disabled={filteredMembers.length === 0}
                onClick={() => {
                  setIsPdfMenuOpen(false);
                  setSelectedMemberIds([]);
                  setIsPdfSelectMode(true);
                }}
              >
                Pilih pelanggan
              </MenuItem>
            </Popover>
          </div>
          <button
            type="button"
            onClick={() => setIsKasbonOpen(true)}
            className="inline-flex h-10 shrink-0 items-center justify-center whitespace-nowrap rounded-lg bg-slate-900 px-4 text-sm font-medium text-white transition-colors hover:bg-slate-700 sm:h-9 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900"
          >
            Tambah kasbon
          </button>
        </div>
      </header>

      {/* Ringkasan: 3 kolom rata di mobile, sejajar tabel di desktop */}
      <div className="grid shrink-0 grid-cols-3 border-b border-slate-200 py-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)_8rem_3rem]">
        <div className="min-w-0 pr-3 lg:px-3 lg:pl-0">
          <p className="truncate text-xs text-slate-500 sm:text-sm">Total pelanggan</p>
          <p className="mt-1 truncate whitespace-nowrap">
            <span className="text-lg font-semibold sm:text-2xl">{totalPelanggan}</span>{" "}
            <span className="text-xs text-slate-500 sm:text-base">orang</span>
          </p>
        </div>
        <div className="min-w-0 border-l border-slate-200 px-3">
          <p className="truncate text-xs text-slate-500 sm:text-sm">Total saldo piutang</p>
          <p className="mt-1 truncate whitespace-nowrap text-lg font-semibold text-rose-700 sm:text-2xl">
            {formatRupiah(totalPiutang)}
          </p>
        </div>
        <div className="min-w-0 border-l border-slate-200 pl-3 lg:px-3">
          <p className="truncate text-xs text-slate-500 sm:text-sm">Pelanggan berutang</p>
          <p className="mt-1 truncate whitespace-nowrap">
            <span className="text-lg font-semibold text-amber-800 sm:text-2xl">
              {memberBerutang}
            </span>{" "}
            <span className="text-xs text-slate-500 sm:text-base">
              dari {totalPelanggan} orang
            </span>
          </p>
        </div>
      </div>

      <div className="shrink-0 pt-3">
        <div className="flex items-center gap-2">
          <label className="flex h-10 min-w-0 flex-1 items-center gap-2 rounded-lg border border-slate-200 pl-3 pr-2 transition-colors focus-within:border-slate-400 sm:h-9">
            <svg
              className="h-4 w-4 shrink-0 text-slate-400"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <circle cx="11" cy="11" r="8" />
              <path d="m21 21-4.3-4.3" />
            </svg>
            <input
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setCurrentPage(1);
              }}
              aria-label="Cari nama atau no. HP pelanggan"
              placeholder="Cari nama atau no. HP pelanggan"
              className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-slate-400"
            />
          </label>
          <button
            type="button"
            aria-label="Muat ulang"
            title="Muat ulang"
            onClick={() => {
              setSearch("");
              setFilterDebt("ALL");
              setCurrentPage(1);
              fetchMembers();
            }}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 sm:h-9 sm:w-9"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
          </button>
        </div>

        {/* Tab filter bergaris bawah + jumlah */}
        <div
          role="tablist"
          aria-label="Filter status utang"
          className="mt-3 flex gap-5 overflow-x-auto border-b border-slate-200 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {tabs.map(([id, label, count]) => {
            const active = filterDebt === id;
            return (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  setFilterDebt(id);
                  setCurrentPage(1);
                }}
                className={`-mb-px shrink-0 whitespace-nowrap border-b-2 pb-2.5 text-sm transition-colors ${
                  active
                    ? "border-slate-900 font-medium text-slate-900"
                    : "border-transparent text-slate-500 hover:text-slate-900"
                }`}
              >
                {label}
                <span className="ml-1.5 text-slate-400">{count}</span>
              </button>
            );
          })}
        </div>
      </div>

      {isPdfSelectMode && (
        <div className="mt-3 flex shrink-0 items-center justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm">
          <label className="flex items-center gap-2 text-slate-600">
            <input
              type="checkbox"
              checked={allFilteredSelected}
              onChange={toggleSelectAllFiltered}
              aria-label="Pilih semua pelanggan untuk PDF"
              className="h-4 w-4 cursor-pointer rounded border-slate-300 text-slate-900 focus:ring-slate-400"
            />
            Pilih semua ({selectedMemberIds.length})
          </label>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setIsPdfSelectMode(false);
                setSelectedMemberIds([]);
              }}
              className="h-9 rounded-lg px-3 text-sm text-slate-500 hover:bg-white"
            >
              Batal
            </button>
            <button
              type="button"
              disabled={downloadingAllPdf || selectedMemberIds.length === 0}
              onClick={handleDownloadAllPDF}
              className="h-9 rounded-lg bg-slate-900 px-4 text-sm font-medium text-white hover:bg-slate-700 disabled:bg-slate-200 disabled:text-slate-400"
            >
              {downloadingAllPdf ? "Membuat…" : `Unduh (${selectedMemberIds.length})`}
            </button>
          </div>
        </div>
      )}

      <div
        data-scroll
        className="min-h-0 flex-1 overflow-y-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        <div
          role="row"
          className={`sticky top-0 z-10 hidden border-b border-slate-200 bg-white py-3 text-sm font-semibold text-slate-500 lg:grid ${GRID}`}
        >
          <span>Nama pelanggan</span>
          <span>No. HP / WA</span>
          <span>Alamat</span>
          <span className="text-right">Total utang</span>
          <span className="text-center">Aksi</span>
        </div>
        <div className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-slate-200 bg-white px-1 py-2.5 text-sm font-semibold text-slate-500 lg:hidden">
          <span className="min-w-0 truncate">Nama Pelanggan · {filteredMembers.length}</span>
          <span className="shrink-0 pr-12">Total Utang</span>
        </div>

        {loading ? (
          <p className="border-t border-slate-100 py-10 text-center text-sm text-slate-400">
            Memuat pelanggan…
          </p>
        ) : (
          <ul>
            {paginatedMembers.map((m) => {
              const hasDebt = (m.saldoUtangCache || 0) > 0;
              return (
                <li key={m.id} className="border-b border-slate-100">
                  {/* Desktop */}
                  <div className={`hidden py-5 lg:grid ${GRID}`}>
                    <span className="flex min-w-0 items-center gap-2 text-base font-semibold">
                      {isPdfSelectMode && selectCheckbox(m)}
                      <Link
                        href={`/member/${m.id}`}
                        className="min-w-0 truncate hover:underline"
                      >
                        {m.nama}
                      </Link>
                    </span>
                    <span
                      className={`min-w-0 truncate text-sm ${
                        m.telepon ? "text-slate-500" : "text-slate-300"
                      }`}
                    >
                      {m.telepon || "-"}
                    </span>
                    <span
                      className={`min-w-0 truncate text-sm ${
                        m.alamat ? "text-slate-500" : "text-slate-300"
                      }`}
                    >
                      {m.alamat || "-"}
                    </span>
                    <span
                      className={`text-right text-base ${
                        hasDebt ? "font-semibold text-rose-700" : "text-slate-400"
                      }`}
                    >
                      {formatRupiah(m.saldoUtangCache || 0)}
                    </span>
                    <div className="flex justify-center">{rowMenu(m, "desktop")}</div>
                  </div>

                  {/* Mobile */}
                  <div className="flex items-center gap-3 px-1 py-3.5 lg:hidden">
                    {isPdfSelectMode && selectCheckbox(m)}
                    <div className="min-w-0 flex-1">
                      <Link
                        href={`/member/${m.id}`}
                        className="block truncate text-base font-semibold hover:underline"
                      >
                        {m.nama}
                      </Link>
                      {m.telepon && (
                        <p className="mt-0.5 truncate text-xs text-slate-400">{m.telepon}</p>
                      )}
                    </div>
                    <span
                      className={`shrink-0 whitespace-nowrap text-base ${
                        hasDebt ? "font-semibold text-rose-700" : "text-slate-400"
                      }`}
                    >
                      {formatRupiah(m.saldoUtangCache || 0)}
                    </span>
                    {rowMenu(m, "mobile")}
                  </div>
                </li>
              );
            })}
          </ul>
        )}

        {!loading && paginatedMembers.length === 0 && (
          <p className="border-t border-slate-100 py-10 text-center text-sm text-slate-500">
            Tidak ada pelanggan yang cocok. Ubah kata kunci atau filter.
          </p>
        )}
      </div>

      <footer
        className="flex shrink-0 items-center justify-between gap-3 border-t border-slate-200 pt-3 text-sm text-slate-500"
        aria-live="polite"
      >
        <p className="min-w-0 truncate text-sm">
          <span className="sm:hidden">
            {firstItem}–{lastItem} dari {filteredMembers.length}
          </span>
          <span className="hidden sm:inline">
            Menampilkan {firstItem}–{lastItem} dari {filteredMembers.length} pelanggan ·{" "}
            {pageSize} / halaman
          </span>
        </p>
        <div className="flex shrink-0 items-center gap-2 sm:gap-3">
          <button
            type="button"
            aria-label="Halaman sebelumnya"
            disabled={current <= 1}
            onClick={() => setCurrentPage(Math.max(1, current - 1))}
            className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-900 disabled:opacity-30 disabled:hover:bg-transparent disabled:hover:text-slate-400"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <label
            htmlFor="piutang-halaman"
            className="hidden text-slate-500 min-[400px]:inline"
          >
            Halaman
          </label>
          <input
            id="piutang-halaman"
            type="number"
            aria-label="Halaman"
            min={1}
            max={totalPages}
            value={current}
            onChange={(e) => {
              const v = parseInt(e.target.value, 10);
              setCurrentPage(Math.min(totalPages, Math.max(1, v || 1)));
            }}
            className="h-8 w-10 rounded-none border-0 border-b border-slate-300 bg-transparent p-0 text-center text-sm text-slate-900 [appearance:textfield] hover:border-slate-500 focus:border-slate-900 focus:outline-none [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
          />
          <span className="text-slate-500">/ {totalPages}</span>
          <button
            type="button"
            aria-label="Halaman berikutnya"
            disabled={current >= totalPages}
            onClick={() => setCurrentPage(Math.min(totalPages, current + 1))}
            className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-900 disabled:opacity-30 disabled:hover:bg-transparent disabled:hover:text-slate-400"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </footer>

      {(success || error) && (
        <div
          role="status"
          className="toast-in fixed inset-x-4 bottom-[calc(6rem+env(safe-area-inset-bottom,0px))] z-[60] mx-auto w-fit max-w-full rounded-xl bg-slate-900 px-4 py-2.5 text-sm text-white shadow-lg"
        >
          <span className="flex items-center gap-2">
            {success ? (
              <CheckCircle className="h-4 w-4 shrink-0 text-emerald-400" />
            ) : (
              <AlertCircle className="h-4 w-4 shrink-0 text-rose-400" />
            )}
            <span className="min-w-0">{success || error}</span>
          </span>
        </div>
      )}

      {isAddOpen && (
        <Sheet
          variant="drawer"
          onClose={() => setIsAddOpen(false)}
          label="Tambah Pelanggan Baru"
        >
          <div className="flex shrink-0 items-center justify-between border-b border-slate-100 px-5 py-4">
            <h2 className="text-base font-semibold">Tambah Pelanggan Baru</h2>
            <SheetClose onClose={() => setIsAddOpen(false)} />
          </div>
          <form onSubmit={handleCreateMember} className="flex min-h-0 flex-1 flex-col">
            <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-5 py-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              <UF
                label="Nama pelanggan *"
                value={newNama}
                onChange={setNewNama}
                ph="Contoh: Pak Slamet / Warung Berkah"
              />
              <UF
                label="No. telepon / WhatsApp"
                value={newTelepon}
                onChange={setNewTelepon}
                ph="Contoh: 081234567890"
                inputMode="tel"
              />
              <UF
                label="Alamat lengkap"
                value={newAlamat}
                onChange={setNewAlamat}
                ph="Alamat domisili atau toko pelanggan"
              />
              <label className="block">
                <span className="mb-0.5 block text-xs text-slate-400">
                  Saldo awal catatan lama (Rp)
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
                  className="h-10 w-full rounded-none border-0 border-b border-slate-200 bg-transparent px-0 text-sm outline-none placeholder:text-slate-300 focus:border-slate-900"
                />
                <span className="mt-1 block text-xs text-slate-400">
                  Kosongkan atau isi 0 jika tidak ada piutang buku fisik lama
                </span>
              </label>

              <div>
                <span className="mb-0.5 block text-xs text-slate-400">
                  Anggota pengambil (opsional)
                </span>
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
                    className="h-10 min-w-0 flex-1 rounded-none border-0 border-b border-slate-200 bg-transparent px-0 text-sm outline-none placeholder:text-slate-300 focus:border-slate-900"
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
                    className="h-9 shrink-0 rounded-lg border border-slate-200 px-3 text-sm text-slate-600 hover:bg-slate-50"
                  >
                    Tambah
                  </button>
                </div>
                {newSubMembers.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {newSubMembers.map((sub, idx) => (
                      <span
                        key={idx}
                        className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700"
                      >
                        <span>{sub}</span>
                        <button
                          type="button"
                          aria-label={`Hapus ${sub}`}
                          onClick={() =>
                            setNewSubMembers(newSubMembers.filter((_, i) => i !== idx))
                          }
                          className="text-slate-400 hover:text-rose-600"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>
            <div className="flex shrink-0 gap-2 border-t border-slate-100 px-5 py-4">
              <button
                type="button"
                onClick={() => setIsAddOpen(false)}
                className="h-11 flex-1 rounded-xl text-sm text-slate-500 hover:bg-slate-50"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={submittingAdd}
                className="h-11 flex-[2] rounded-xl bg-slate-900 text-sm font-medium text-white hover:bg-slate-700 disabled:bg-slate-200 disabled:text-slate-400"
              >
                {submittingAdd ? "Menyimpan…" : "Simpan Pelanggan"}
              </button>
            </div>
          </form>
        </Sheet>
      )}

      {isEditOpen && editingMember && (
        <Sheet
          variant="drawer"
          onClose={() => {
            setIsEditOpen(false);
            setEditingMember(null);
          }}
          label="Ubah Data Pelanggan"
        >
          <div className="flex shrink-0 items-center justify-between border-b border-slate-100 px-5 py-4">
            <h2 className="text-base font-semibold">Ubah Data Pelanggan</h2>
            <SheetClose
              onClose={() => {
                setIsEditOpen(false);
                setEditingMember(null);
              }}
            />
          </div>
          <form onSubmit={handleUpdateMember} className="flex min-h-0 flex-1 flex-col">
            <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-5 py-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              <UF label="Nama pelanggan *" value={editNama} onChange={setEditNama} />
              <UF
                label="No. telepon / WhatsApp"
                value={editTelepon}
                onChange={setEditTelepon}
                ph="Contoh: 081234567890"
                inputMode="tel"
              />
              <UF
                label="Alamat lengkap"
                value={editAlamat}
                onChange={setEditAlamat}
                ph="Alamat domisili atau toko pelanggan"
              />
              <div>
                <span className="mb-0.5 block text-xs text-slate-400">
                  Anggota pengambil (opsional)
                </span>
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
                    className="h-10 min-w-0 flex-1 rounded-none border-0 border-b border-slate-200 bg-transparent px-0 text-sm outline-none placeholder:text-slate-300 focus:border-slate-900"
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
                    className="h-9 shrink-0 rounded-lg border border-slate-200 px-3 text-sm text-slate-600 hover:bg-slate-50"
                  >
                    Tambah
                  </button>
                </div>
                {editSubMembers.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {editSubMembers.map((sub, idx) => (
                      <span
                        key={idx}
                        className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700"
                      >
                        <span>{sub}</span>
                        <button
                          type="button"
                          aria-label={`Hapus ${sub}`}
                          onClick={() =>
                            setEditSubMembers(editSubMembers.filter((_, i) => i !== idx))
                          }
                          className="text-slate-400 hover:text-rose-600"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>
            <div className="flex shrink-0 gap-2 border-t border-slate-100 px-5 py-4">
              <button
                type="button"
                onClick={() => {
                  setIsEditOpen(false);
                  setEditingMember(null);
                }}
                className="h-11 flex-1 rounded-xl text-sm text-slate-500 hover:bg-slate-50"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={submittingEdit}
                className="h-11 flex-[2] rounded-xl bg-slate-900 text-sm font-medium text-white hover:bg-slate-700 disabled:bg-slate-200 disabled:text-slate-400"
              >
                {submittingEdit ? "Menyimpan…" : "Simpan Perubahan"}
              </button>
            </div>
          </form>
        </Sheet>
      )}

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

      {isDeleteOpen && deletingMember && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
          <div className="w-full max-w-sm space-y-4 rounded-3xl border border-slate-100 bg-white p-6 shadow-2xl">
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-rose-50 text-rose-600">
                <Trash2 className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <h3 className="text-base font-semibold text-slate-900">
                  Konfirmasi Hapus Data
                </h3>
                <p className="truncate text-sm text-slate-500">{deletingMember.nama}</p>
              </div>
            </div>

            {deletingMember.saldoUtangCache > 0 ? (
              <div className="space-y-1 rounded-xl border border-rose-200 bg-rose-50 p-3">
                <div className="flex items-center gap-1.5 text-sm font-semibold text-rose-700">
                  <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                  <span>Pelanggan Memiliki Utang Aktif</span>
                </div>
                <p className="text-sm leading-relaxed text-rose-600">
                  Member ini masih memiliki saldo utang sebesar{" "}
                  <strong>{formatRupiah(deletingMember.saldoUtangCache)}</strong>. Pelanggan
                  tidak dapat dihapus sebelum utang dilunasi atau disesuaikan ke Rp 0.
                </p>
              </div>
            ) : (
              <p className="text-sm leading-relaxed text-slate-600">
                Apakah Anda yakin ingin menghapus data pelanggan{" "}
                <strong>{deletingMember.nama}</strong>? Jika memiliki riwayat mutasi lama,
                akun akan dinonaktifkan secara aman.
              </p>
            )}

            <div className="flex gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  setIsDeleteOpen(false);
                  setDeletingMember(null);
                }}
                className="h-9 flex-1 rounded-xl bg-slate-100 text-sm font-medium text-slate-700 hover:bg-slate-200"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={submittingDelete || deletingMember.saldoUtangCache > 0}
                onClick={handleDeleteMember}
                className="h-9 flex-1 rounded-xl bg-rose-600 text-sm font-medium text-white hover:bg-rose-700 disabled:opacity-40"
              >
                {submittingDelete ? "Menyimpan…" : "Ya, Hapus Data"}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
