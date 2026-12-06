"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  ScanLine,
  Check,
  ChevronDown,
  Plus,
  Search,
  X,
} from "lucide-react";
import { formatRupiah } from "@/lib/formatters";
import { NumberInput } from "@/components/shared/NumberInput";
import { BarcodeScannerModal } from "@/components/kasir/BarcodeScannerModal";

export interface KasbonMemberTarget {
  id: string;
  nama: string;
  subMembers?: string[];
  batasKasbon: number;
  sisaLimit: number;
}

interface ManualItemRow {
  nama: string;
  qty: number;
  satuan: string;
  harga: number;
  subtotal: number;
}

interface TambahKasbonDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  fixedMember?: KasbonMemberTarget | null;
  members?: KasbonMemberTarget[];
  memberCodeMap?: Record<string, string>;
  kasirName?: string;
  onSuccess: (message: string) => void;
  onError?: (message: string) => void;
}

export function TambahKasbonDrawer({
  isOpen,
  onClose,
  fixedMember = null,
  members = [],
  memberCodeMap = {},
  kasirName,
  onSuccess,
  onError,
}: TambahKasbonDrawerProps) {
  const [selectedMemberId, setSelectedMemberId] = useState("");
  const [currentUserName, setCurrentUserName] = useState(kasirName || "Kasir");

  const [manualTanggal, setManualTanggal] = useState("");
  const [manualJam, setManualJam] = useState("");
  const [isManualJamTouched, setIsManualJamTouched] = useState(false);
  const [manualPengambil, setManualPengambil] = useState("");
  const [isPengambilDropdownOpen, setIsPengambilDropdownOpen] = useState(false);
  const pengambilDropdownRef = useRef<HTMLDivElement>(null);
  const [isMemberDropdownOpen, setIsMemberDropdownOpen] = useState(false);
  const [memberSearch, setMemberSearch] = useState("");
  const memberDropdownRef = useRef<HTMLDivElement>(null);
  const [manualCatatan, setManualCatatan] = useState("");
  const [manualItems, setManualItems] = useState<ManualItemRow[]>([
    { nama: "", qty: 1, satuan: "pcs", harga: 0, subtotal: 0 },
  ]);
  const [submittingManual, setSubmittingManual] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  // Master Produk State untuk Pencarian di Kasbon Manual
  const [masterProducts, setMasterProducts] = useState<any[]>([]);
  const [quickProductSearch, setQuickProductSearch] = useState("");
  const [isManualScannerOpen, setIsManualScannerOpen] = useState(false);

  // Buat Produk Baru Cepat dari Kasbon Manual
  const [showQuickCreateProduct, setShowQuickCreateProduct] = useState(false);
  const [quickNewNama, setQuickNewNama] = useState("");
  const [quickNewSatuan, setQuickNewSatuan] = useState("pcs");
  const [quickNewHarga, setQuickNewHarga] = useState<number>(0);
  const [creatingQuickProduct, setCreatingQuickProduct] = useState(false);
  const [quickCreateError, setQuickCreateError] = useState<string | null>(null);

  const activeMember = useMemo(() => {
    if (fixedMember) return fixedMember;
    return members.find((m) => m.id === selectedMemberId) || null;
  }, [fixedMember, members, selectedMemberId]);

  const fetchMasterProducts = async () => {
    if (masterProducts.length > 0) return;
    try {
      const res = await fetch("/api/products");
      const data = await res.json();
      const list = Array.isArray(data) ? data : data?.products;
      if (res.ok && Array.isArray(list)) {
        setMasterProducts(list);
      }
    } catch (err) {
      console.error("Gagal load master products:", err);
    }
  };

  useEffect(() => {
    if (kasirName) {
      setCurrentUserName(kasirName);
      return;
    }
    fetch("/api/auth/me")
      .then((r) => r.json())
      .then((d) => {
        if (d?.user?.nama) setCurrentUserName(d.user.nama);
      })
      .catch(() => {});
  }, [kasirName]);

  useEffect(() => {
    if (!isOpen) return;
    const now = new Date();
    const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
    const currentTime = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
    setManualTanggal(today);
    setManualJam(currentTime);
    setIsManualJamTouched(false);
    setSelectedMemberId(fixedMember?.id || "");
    setManualPengambil(fixedMember?.nama || "");
    setIsPengambilDropdownOpen(false);
    setIsMemberDropdownOpen(false);
    setMemberSearch("");
    setManualCatatan("");
    setManualItems([{ nama: "", qty: 1, satuan: "pcs", harga: 0, subtotal: 0 }]);
    setQuickProductSearch("");
    setShowQuickCreateProduct(false);
    setQuickCreateError(null);
    setLocalError(null);
    fetchMasterProducts();
  }, [isOpen, fixedMember]);

  useEffect(() => {
    if (!isOpen || isManualJamTouched) return;
    const updateNow = () => {
      const now = new Date();
      setManualJam(
        `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`
      );
    };
    const timer = setInterval(updateNow, 1000);
    return () => clearInterval(timer);
  }, [isOpen, isManualJamTouched]);

  useEffect(() => {
    if (!isPengambilDropdownOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (pengambilDropdownRef.current && !pengambilDropdownRef.current.contains(e.target as Node)) {
        setIsPengambilDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, [isPengambilDropdownOpen]);

  useEffect(() => {
    if (!isMemberDropdownOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (memberDropdownRef.current && !memberDropdownRef.current.contains(e.target as Node)) {
        setIsMemberDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, [isMemberDropdownOpen]);

  const handleSelectMasterProduct = (product: any, selectedSatuan?: any) => {
    const chosenSatuan =
      selectedSatuan ||
      product.satuanProduk?.find((s: any) => s.isDefault) ||
      product.satuanProduk?.[0] ||
      { namaSatuan: product.satuanDasar || "pcs", hargaJual: 0 };

    const newItem: ManualItemRow = {
      nama: product.nama,
      qty: 1,
      satuan: chosenSatuan.namaSatuan || product.satuanDasar || "pcs",
      harga: chosenSatuan.hargaJual || 0,
      subtotal: (chosenSatuan.hargaJual || 0) * 1,
    };

    if (
      manualItems.length === 1 &&
      !manualItems[0].nama.trim() &&
      manualItems[0].harga === 0
    ) {
      setManualItems([newItem]);
    } else {
      setManualItems([...manualItems, newItem]);
    }

    setQuickProductSearch("");
  };

  const handleQuickCreateProduct = async () => {
    const namaTrimmed = quickNewNama.trim();
    const satuanTrimmed = quickNewSatuan.trim() || "pcs";
    if (namaTrimmed.length < 2) {
      setQuickCreateError("Nama produk minimal 2 karakter.");
      return;
    }
    if (quickNewHarga < 0) {
      setQuickCreateError("Harga jual tidak boleh negatif.");
      return;
    }

    setCreatingQuickProduct(true);
    setQuickCreateError(null);
    try {
      const res = await fetch("/api/products", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nama: namaTrimmed,
          satuanDasar: satuanTrimmed,
          stokMinimum: 0,
          satuanList: [
            {
              namaSatuan: satuanTrimmed,
              faktorKeDasar: 1,
              hargaJual: Math.round(quickNewHarga || 0),
              hargaBeli: 0,
              isDefault: true,
            },
          ],
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || "Gagal membuat produk baru");
      }

      const created = data.product;
      if (created) {
        setMasterProducts((prev) => [created, ...prev]);
        handleSelectMasterProduct(created, created.satuanProduk?.[0]);
      } else {
        handleSelectMasterProduct({
          nama: namaTrimmed,
          satuanDasar: satuanTrimmed,
          satuanProduk: [{ namaSatuan: satuanTrimmed, hargaJual: Math.round(quickNewHarga || 0), isDefault: true }],
        });
      }
      setShowQuickCreateProduct(false);
      setQuickNewNama("");
      setQuickNewSatuan("pcs");
      setQuickNewHarga(0);
    } catch (err: any) {
      setQuickCreateError(err?.message || "Gagal membuat produk baru");
    } finally {
      setCreatingQuickProduct(false);
    }
  };

  // Dropdown baris barang (saran produk & satuan)
  const [openField, setOpenField] = useState<{ idx: number; field: "nama" | "satuan" } | null>(null);
  const [deleteConfirmIdx, setDeleteConfirmIdx] = useState<number | null>(null);
  const itemsRef = useRef<HTMLDivElement>(null);
  const DEFAULT_UNITS = ["pcs", "kg", "bks", "dus", "btl", "ltr", "pak", "renteng", "sak", "tabung", "ikat", "kaleng"];

  useEffect(() => {
    if (!openField) return;
    const onDown = (e: MouseEvent) => {
      if (itemsRef.current && !itemsRef.current.contains(e.target as Node)) setOpenField(null);
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [openField]);

  const findProduct = (nama: string) =>
    masterProducts.find((p) => p.nama?.toLowerCase() === (nama || "").toLowerCase().trim());

  const applyToRow = (idx: number, patch: Partial<ManualItemRow>) => {
    setManualItems((prev) =>
      prev.map((r, i) => {
        if (i !== idx) return r;
        const row = { ...r, ...patch };
        row.subtotal = Math.round((row.qty || 0) * (row.harga || 0));
        return row;
      })
    );
  };

  const pickProductForRow = (idx: number, product: any, s?: any) => {
    const sat =
      s ||
      product.satuanProduk?.find((x: any) => x.isDefault) ||
      product.satuanProduk?.[0] || { namaSatuan: product.satuanDasar || "pcs", hargaJual: 0 };
    applyToRow(idx, {
      nama: product.nama,
      satuan: sat.namaSatuan || product.satuanDasar || "pcs",
      harga: sat.hargaJual || 0,
    });
    setOpenField(null);
  };

  const handleAddManualItem = () => {
    setManualItems([
      ...manualItems,
      { nama: "", qty: 1, satuan: "pcs", harga: 0, subtotal: 0 },
    ]);
  };

  const handleRemoveManualItem = (index: number) => {
    if (manualItems.length <= 1) return;
    setManualItems(manualItems.filter((_, idx) => idx !== index));
  };

  const handleManualItemChange = (index: number, field: keyof ManualItemRow, val: any) => {
    const updated = [...manualItems];
    const row = { ...updated[index], [field]: val };

    if (field === "nama" && masterProducts.length > 0) {
      const matched = masterProducts.find(
        (p) => p.nama.toLowerCase() === (val || "").toLowerCase().trim()
      );
      if (matched) {
        const defSatuan =
          matched.satuanProduk?.find((s: any) => s.isDefault) ||
          matched.satuanProduk?.[0] ||
          { namaSatuan: matched.satuanDasar || "pcs", hargaJual: 0 };
        row.satuan = defSatuan.namaSatuan || row.satuan;
        row.harga = defSatuan.hargaJual || row.harga;
        row.subtotal = Math.round(row.qty * (row.harga || 0));
      }
    }

    if (field === "qty" || field === "harga") {
      const q = field === "qty" ? parseFloat(val || "0") : row.qty;
      const h = field === "harga" ? parseInt(val || "0", 10) : row.harga;
      row.subtotal = Math.round(q * h);
    }

    updated[index] = row;
    setManualItems(updated);
  };

  const totalManualBelanja = manualItems.reduce((acc, curr) => acc + (curr.subtotal || 0), 0);

  const handleSubmitManualKasbon = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeMember) {
      const msg = "Pilih pelanggan terlebih dahulu";
      setLocalError(msg);
      onError?.(msg);
      return;
    }
    if (!manualPengambil.trim()) {
      const msg = "Nama pengambil belanja wajib diisi";
      setLocalError(msg);
      onError?.(msg);
      return;
    }

    for (const it of manualItems) {
      if (!it.nama.trim()) {
        const msg = "Nama barang tidak boleh kosong";
        setLocalError(msg);
        onError?.(msg);
        return;
      }
      if (it.qty <= 0) {
        const msg = "Jumlah (qty) barang harus lebih dari 0";
        setLocalError(msg);
        onError?.(msg);
        return;
      }
    }

    if (totalManualBelanja <= 0) {
      const msg = "Total belanja kasbon harus lebih dari Rp 0";
      setLocalError(msg);
      onError?.(msg);
      return;
    }

    setSubmittingManual(true);
    setLocalError(null);

    try {
      let tanggalIso = new Date().toISOString();
      if (manualTanggal) {
        const now = new Date();
        const [yr, mo, dy] = manualTanggal.split("-").map(Number);
        const [hr, mn] = (manualJam || "").split(":").map(Number);
        const combined = new Date(
          yr,
          (mo || 1) - 1,
          dy || 1,
          isManualJamTouched && Number.isFinite(hr) ? hr : now.getHours(),
          isManualJamTouched && Number.isFinite(mn) ? mn : now.getMinutes(),
          isManualJamTouched ? 0 : now.getSeconds()
        );
        tanggalIso = combined.toISOString();
      }

      const res = await fetch(`/api/members/${activeMember.id}/manual-kasbon`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tanggal: tanggalIso,
          pengambil: manualPengambil.trim(),
          catatan: manualCatatan.trim() || undefined,
          items: manualItems.map((it) => ({
            nama: it.nama.trim(),
            qty: Number(it.qty),
            satuan: it.satuan.trim() || "pcs",
            harga: Number(it.harga),
            subtotal: Number(it.subtotal),
          })),
          total: totalManualBelanja,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal mencatat kasbon manual");

      onSuccess(`Kasbon manual sebesar ${formatRupiah(totalManualBelanja)} berhasil ditambahkan ke ${activeMember.nama}!`);
      onClose();
    } catch (err: any) {
      const msg = err?.message || "Gagal mencatat kasbon manual";
      setLocalError(msg);
      onError?.(msg);
    } finally {
      setSubmittingManual(false);
    }
  };

  if (!isOpen || typeof document === "undefined") return null;

  const pengambilOptions = activeMember
    ? [activeMember.nama, ...(activeMember.subMembers || [])]
    : [];

  const filledCount = manualItems.filter((i) => i.nama.trim()).length;

  const underline =
    "h-10 w-full rounded-none border-0 border-b border-slate-200 bg-transparent px-0 text-sm text-slate-900 outline-none placeholder:text-slate-300 focus:border-slate-900 disabled:text-slate-500 dark:border-zinc-700 dark:text-zinc-100 dark:focus:border-zinc-200";
  const labelCls = "mb-0.5 block text-xs text-slate-400";
  const requiredMark = "text-slate-900 dark:text-zinc-100";
  const primaryBtn =
    "bg-slate-900 text-white hover:bg-slate-700 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-300";

  return createPortal(
    <>
      <div
        className="drawer-backdrop fixed inset-0 z-50 flex justify-end bg-black/40"
        onClick={onClose}
      >
        <div
          className="drawer-panel flex h-full max-h-full w-full max-w-2xl flex-col bg-white font-sans shadow-2xl sm:border-l sm:border-slate-200 dark:bg-zinc-900 dark:sm:border-zinc-800"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Header */}
          <div className="flex shrink-0 items-start justify-between gap-3 px-5 pb-3 pt-5">
            <div className="min-w-0">
              <h3 className="text-lg font-semibold tracking-tight text-slate-900 dark:text-zinc-100">
                Tambahkan Kasbon
              </h3>
              <p className="mt-0.5 truncate text-xs text-slate-500">
                {activeMember ? (
                  <>
                    <span className="font-medium text-slate-700 dark:text-zinc-300">{activeMember.nama}</span>
                    {" · "}
                    {activeMember.batasKasbon > 0 ? (
                      <span>Sisa limit {formatRupiah(activeMember.sisaLimit)}</span>
                    ) : (
                      <span className="font-medium text-slate-700 dark:text-zinc-300">Tanpa batas limit</span>
                    )}
                  </>
                ) : (
                  <span>Pilih pelanggan untuk mencatat kasbon baru</span>
                )}
              </p>
            </div>
            <button
              type="button"
              aria-label="Tutup"
              onClick={onClose}
              className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-zinc-800"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <form onSubmit={handleSubmitManualKasbon} className="flex min-h-0 flex-1 flex-col">
            <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-5 pb-4 pt-2">
              {localError && (
                <div className="rounded-xl border border-slate-300 bg-slate-100 px-3 py-2 text-xs font-medium text-slate-800 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200">
                  {localError}
                </div>
              )}

              {!fixedMember && (
                <div>
                  <label className={labelCls}>
                    Pelanggan <span className={requiredMark}>*</span>
                  </label>
                  <div ref={memberDropdownRef} className="relative">
                    <button
                      type="button"
                      aria-label="Pilih pelanggan kasbon"
                      aria-haspopup="listbox"
                      aria-expanded={isMemberDropdownOpen}
                      onClick={() => setIsMemberDropdownOpen((prev) => !prev)}
                      className={`${underline} flex cursor-pointer items-center justify-between text-left`}
                    >
                      <span className={`truncate ${activeMember ? "" : "text-slate-300"}`}>
                        {activeMember
                          ? memberCodeMap[activeMember.id]
                            ? `${activeMember.nama} (${memberCodeMap[activeMember.id]})`
                            : activeMember.nama
                          : "Pilih pelanggan"}
                      </span>
                      <ChevronDown
                        className={`h-4 w-4 shrink-0 text-slate-400 transition-transform duration-150 ${
                          isMemberDropdownOpen ? "rotate-180" : ""
                        }`}
                      />
                    </button>

                    {isMemberDropdownOpen && (
                      <div className="absolute left-0 right-0 top-full z-50 mt-1.5 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl dark:border-zinc-700 dark:bg-zinc-900">
                        <div className="border-b border-slate-100 px-3 dark:border-zinc-800">
                          {/* bare-input: tanpa ring/border fokus global */}
                          <input
                            type="text"
                            autoFocus
                            autoComplete="off"
                            aria-label="Cari nama pelanggan"
                            placeholder="Cari nama pelanggan..."
                            value={memberSearch}
                            onChange={(e) => setMemberSearch(e.target.value)}
                            className="bare-input h-10 w-full bg-transparent text-sm text-slate-900 outline-none placeholder:text-slate-300 dark:text-zinc-100"
                          />
                        </div>
                        <div className="max-h-56 overflow-y-auto p-1">
                          {(() => {
                            const q = memberSearch.trim().toLowerCase();
                            const list = members.filter((m) => {
                              if (!q) return true;
                              return (
                                m.nama.toLowerCase().includes(q) ||
                                (memberCodeMap[m.id] || "").toLowerCase().includes(q)
                              );
                            });
                            if (list.length === 0) {
                              return (
                                <p className="px-2.5 py-3 text-center text-sm text-slate-400">
                                  Pelanggan tidak ditemukan
                                </p>
                              );
                            }
                            return list.map((m) => {
                              const isSelected = selectedMemberId === m.id;
                              return (
                                <button
                                  key={m.id}
                                  type="button"
                                  onClick={() => {
                                    setSelectedMemberId(m.id);
                                    setManualPengambil(m.nama);
                                    setIsMemberDropdownOpen(false);
                                    setMemberSearch("");
                                  }}
                                  className={`flex w-full cursor-pointer items-center justify-between gap-3 rounded-lg px-2.5 py-2 text-left text-sm transition-colors ${
                                    isSelected
                                      ? "bg-slate-100 font-semibold text-slate-900 dark:bg-zinc-800 dark:text-zinc-100"
                                      : "text-slate-700 hover:bg-slate-50 dark:text-zinc-300 dark:hover:bg-zinc-800/60"
                                  }`}
                                >
                                  <span className="min-w-0 truncate">{m.nama}</span>
                                  <span className="flex shrink-0 items-center gap-2">
                                    {memberCodeMap[m.id] && (
                                      <span className="text-xs font-normal text-slate-400">
                                        {memberCodeMap[m.id]}
                                      </span>
                                    )}
                                    {isSelected && (
                                      <Check className="h-4 w-4 text-slate-900 dark:text-zinc-100" />
                                    )}
                                  </span>
                                </button>
                              );
                            });
                          })()}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Tanggal, jam, pengambil, kasir */}
              <div className="grid grid-cols-2 gap-x-5 gap-y-4 sm:grid-cols-4">
                <div className="min-w-0">
                  <label className={labelCls}>
                    Tanggal <span className={requiredMark}>*</span>
                  </label>
                  <input
                    type="date"
                    required
                    value={manualTanggal}
                    onChange={(e) => setManualTanggal(e.target.value)}
                    className={underline}
                  />
                </div>

                <div className="min-w-0">
                  <div className="mb-0.5 flex items-center justify-between gap-1">
                    <label className="text-xs text-slate-400">
                      Jam <span className={requiredMark}>*</span>
                    </label>
                    {isManualJamTouched ? (
                      <button
                        type="button"
                        onClick={() => {
                          const now = new Date();
                          setIsManualJamTouched(false);
                          setManualJam(
                            `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`
                          );
                        }}
                        className="cursor-pointer text-[11px] font-semibold text-slate-900 hover:underline dark:text-zinc-100"
                        title="Kembalikan ke waktu real-time"
                      >
                        Real-time
                      </button>
                    ) : (
                      <span className="text-[11px] font-medium text-slate-500">Live</span>
                    )}
                  </div>
                  <input
                    type="time"
                    required
                    value={manualJam}
                    onChange={(e) => {
                      setIsManualJamTouched(true);
                      setManualJam(e.target.value);
                    }}
                    className={underline}
                  />
                </div>

                <div ref={pengambilDropdownRef} className="relative min-w-0">
                  <label className={labelCls}>
                    Nama yang mengambil <span className={requiredMark}>*</span>
                  </label>
                  {pengambilOptions.length > 0 && pengambilOptions.includes(manualPengambil) ? (
                    <>
                      <button
                        type="button"
                        onClick={() => setIsPengambilDropdownOpen((prev) => !prev)}
                        className={`${underline} flex cursor-pointer items-center justify-between text-left`}
                      >
                        <span className="truncate">{manualPengambil}</span>
                        <ChevronDown
                          className={`h-4 w-4 shrink-0 text-slate-400 transition-transform duration-150 ${
                            isPengambilDropdownOpen ? "rotate-180" : ""
                          }`}
                        />
                      </button>

                      {isPengambilDropdownOpen && (
                        <div className="absolute left-0 right-0 top-full z-50 mt-1.5 max-h-52 overflow-y-auto rounded-xl border border-slate-200 bg-white p-1 shadow-xl dark:border-zinc-700 dark:bg-zinc-900">
                          {pengambilOptions.map((nameOption) => {
                            const isSelected = manualPengambil === nameOption;
                            return (
                              <button
                                key={nameOption}
                                type="button"
                                onClick={() => {
                                  setManualPengambil(nameOption);
                                  setIsPengambilDropdownOpen(false);
                                }}
                                className={`flex w-full cursor-pointer items-center justify-between rounded-lg px-2.5 py-2 text-left text-sm transition-colors ${
                                  isSelected
                                    ? "bg-slate-100 font-semibold text-slate-900 dark:bg-zinc-800 dark:text-zinc-100"
                                    : "text-slate-700 hover:bg-slate-50 dark:text-zinc-300 dark:hover:bg-zinc-800/60"
                                }`}
                              >
                                <span className="truncate">{nameOption}</span>
                                {isSelected && (
                                  <Check className="h-4 w-4 shrink-0 text-slate-900 dark:text-zinc-100" />
                                )}
                              </button>
                            );
                          })}
                          <div className="my-1 border-t border-slate-100 dark:border-zinc-800" />
                          <button
                            type="button"
                            onClick={() => {
                              setManualPengambil("");
                              setIsPengambilDropdownOpen(false);
                            }}
                            className="w-full cursor-pointer rounded-lg px-2.5 py-2 text-left text-sm text-slate-500 transition-colors hover:bg-slate-50 hover:text-slate-900 dark:hover:bg-zinc-800/60"
                          >
                            Ketik nama lain...
                          </button>
                        </div>
                      )}
                    </>
                  ) : (
                    <div className="relative">
                      <input
                        type="text"
                        required
                        placeholder="Contoh: Pak Joko"
                        value={manualPengambil}
                        onChange={(e) => setManualPengambil(e.target.value)}
                        className={`${underline} ${activeMember ? "pr-7" : ""}`}
                      />
                      {activeMember && (
                        <button
                          type="button"
                          onClick={() => {
                            setManualPengambil(activeMember.nama);
                            setIsPengambilDropdownOpen(true);
                          }}
                          title="Pilih dari daftar anggota"
                          className="absolute right-0 top-1/2 -translate-y-1/2 cursor-pointer p-1 text-slate-400 hover:text-slate-600"
                        >
                          <ChevronDown className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  )}
                </div>

                <div className="min-w-0">
                  <label className={labelCls}>Kasir</label>
                  <input type="text" disabled value={currentUserName} className={underline} />
                </div>
              </div>

              {/* Catatan */}
              <div>
                <label className={labelCls}>Catatan (Opsional)</label>
                <input
                  type="text"
                  placeholder="Contoh: Titip ke anaknya, diambil sore hari"
                  value={manualCatatan}
                  onChange={(e) => setManualCatatan(e.target.value)}
                  className={underline}
                />
              </div>

              {/* Cari produk + scan */}
              <div className="space-y-2.5">
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    placeholder="Cari nama produk atau scan barcode"
                    aria-label="Cari produk"
                    value={quickProductSearch}
                    onFocus={() => fetchMasterProducts()}
                    onChange={(e) => setQuickProductSearch(e.target.value)}
                    className={`h-11 w-full rounded-xl border border-slate-200 bg-white pl-10 text-sm text-slate-800 outline-none placeholder:text-slate-400 focus:border-slate-900 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100 ${
                      quickProductSearch ? "pr-[4.5rem]" : "pr-11"
                    }`}
                  />
                  <div className="absolute right-1.5 top-1/2 flex -translate-y-1/2 items-center">
                    {quickProductSearch && (
                      <button
                        type="button"
                        aria-label="Hapus pencarian"
                        onClick={() => setQuickProductSearch("")}
                        className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    )}
                    <button
                      type="button"
                      aria-label="Scan barcode produk"
                      title="Scan barcode produk"
                      onClick={() => {
                        fetchMasterProducts();
                        setIsManualScannerOpen(true);
                      }}
                      className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100"
                    >
                      <ScanLine className="h-5 w-5" />
                    </button>
                  </div>
                </div>

                {quickProductSearch.trim() && (
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <span className="text-caption font-semibold text-slate-700 dark:text-zinc-300">
                        Daftar Produk
                      </span>
                      <span className="text-caption text-slate-400">
                        Klik produk untuk menambahkan
                      </span>
                    </div>
                    {(() => {
                      const q = quickProductSearch.toLowerCase().trim();
                      const filteredMaster = masterProducts
                        .filter((p) => {
                          if (!q) return true;
                          return (
                            p.nama?.toLowerCase().includes(q) ||
                            p.barcode?.toLowerCase().includes(q) ||
                            p.kategori?.nama?.toLowerCase().includes(q)
                          );
                        })
                        .slice(0, 30);

                      return (
                        <div className="border border-slate-200/90 dark:border-zinc-800 rounded-xl bg-slate-50/40 dark:bg-zinc-900/40 max-h-48 overflow-y-auto divide-y divide-slate-100 dark:divide-zinc-800">
                          {filteredMaster.length === 0 ? (
                            <div className="p-3.5 text-caption space-y-2.5">
                              {masterProducts.length === 0 ? (
                                <p className="text-center text-slate-400 py-2">Memuat daftar produk...</p>
                              ) : !showQuickCreateProduct ? (
                                <div className="text-center space-y-2.5 py-1">
                                  <p className="text-slate-500 dark:text-zinc-400">
                                    Produk <span className="font-semibold text-slate-700 dark:text-zinc-200">&ldquo;{quickProductSearch.trim()}&rdquo;</span> tidak ditemukan di daftar.
                                  </p>
                                  <div className="flex flex-wrap items-center justify-center gap-2">
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setQuickNewNama(quickProductSearch.trim());
                                        setQuickNewSatuan("pcs");
                                        setQuickNewHarga(0);
                                        setQuickCreateError(null);
                                        setShowQuickCreateProduct(true);
                                      }}
                                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-semibold text-caption shadow-sm transition-colors cursor-pointer ${primaryBtn}`}
                                    >
                                      <Plus className="w-3.5 h-3.5" />
                                      <span>Buat Data Produk &ldquo;{quickProductSearch.trim()}&rdquo;</span>
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        handleSelectMasterProduct({
                                          nama: quickProductSearch.trim(),
                                          satuanDasar: "pcs",
                                          satuanProduk: [{ namaSatuan: "pcs", hargaJual: 0, isDefault: true }],
                                        });
                                      }}
                                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-slate-700 dark:text-zinc-200 font-medium text-caption hover:bg-slate-50 dark:hover:bg-zinc-700 transition-colors cursor-pointer"
                                    >
                                      <span>Masukkan ke Daftar Barang Saja</span>
                                    </button>
                                  </div>
                                </div>
                              ) : (
                                <div className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 rounded-xl p-3 space-y-2.5">
                                  <div className="flex items-center justify-between">
                                    <span className="font-bold text-slate-800 dark:text-zinc-100">
                                      Buat Data Produk Baru
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setShowQuickCreateProduct(false);
                                        setQuickCreateError(null);
                                      }}
                                      className="text-slate-400 hover:text-slate-600 p-0.5"
                                    >
                                      <X className="w-3.5 h-3.5" />
                                    </button>
                                  </div>

                                  {quickCreateError && (
                                    <p className="text-caption text-slate-800 bg-slate-100 dark:text-zinc-200 dark:bg-zinc-800 border border-slate-300 dark:border-zinc-700 rounded-lg px-2.5 py-1.5">
                                      {quickCreateError}
                                    </p>
                                  )}

                                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                                    <div className="sm:col-span-6">
                                      <label className="text-micro font-medium text-slate-500 block mb-0.5">
                                        Nama Produk *
                                      </label>
                                      <input
                                        type="text"
                                        value={quickNewNama}
                                        onChange={(e) => setQuickNewNama(e.target.value)}
                                        placeholder="Nama produk"
                                        className="ctl-sm w-full"
                                      />
                                    </div>
                                    <div className="sm:col-span-3">
                                      <label className="text-micro font-medium text-slate-500 block mb-0.5">
                                        Satuan *
                                      </label>
                                      <input
                                        type="text"
                                        value={quickNewSatuan}
                                        onChange={(e) => setQuickNewSatuan(e.target.value)}
                                        placeholder="pcs / kg"
                                        className="ctl-sm w-full"
                                      />
                                    </div>
                                    <div className="sm:col-span-3">
                                      <label className="text-micro font-medium text-slate-500 block mb-0.5">
                                        Harga Jual (Rp)
                                      </label>
                                      <div className="relative">
                                        <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-caption font-medium text-slate-400 pointer-events-none">
                                          Rp
                                        </span>
                                        <input
                                          type="text"
                                          inputMode="numeric"
                                          value={quickNewHarga ? quickNewHarga.toLocaleString("id-ID") : ""}
                                          onChange={(e) => {
                                            const digits = e.target.value.replace(/\D/g, "");
                                            setQuickNewHarga(digits ? parseInt(digits, 10) : 0);
                                          }}
                                          placeholder="0"
                                          className="ctl-sm w-full pl-8 text-right font-semibold tabular-nums"
                                        />
                                      </div>
                                    </div>
                                  </div>

                                  <div className="flex items-center justify-end gap-2 pt-1">
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setShowQuickCreateProduct(false);
                                        setQuickCreateError(null);
                                      }}
                                      disabled={creatingQuickProduct}
                                      className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-zinc-700 text-slate-600 dark:text-zinc-300 text-caption font-medium hover:bg-slate-50 dark:hover:bg-zinc-800"
                                    >
                                      Batal
                                    </button>
                                    <button
                                      type="button"
                                      onClick={handleQuickCreateProduct}
                                      disabled={creatingQuickProduct}
                                      className={`px-3 py-1.5 rounded-lg text-caption font-semibold disabled:opacity-50 ${primaryBtn}`}
                                    >
                                      {creatingQuickProduct ? "Menyimpan..." : "Simpan & Tambahkan"}
                                    </button>
                                  </div>
                                </div>
                              )}
                            </div>
                          ) : (
                            filteredMaster.map((p, index) => {
                              const satuanList =
                                Array.isArray(p.satuanProduk) && p.satuanProduk.length > 0
                                  ? p.satuanProduk
                                  : [{ id: "default", namaSatuan: p.satuanDasar || "pcs", hargaJual: 0 }];

                              if (satuanList.length === 1) {
                                const s = satuanList[0];
                                return (
                                  <button
                                    key={p.id}
                                    type="button"
                                    onClick={() => handleSelectMasterProduct(p, s)}
                                    className="w-full text-left px-3 py-2 hover:bg-white dark:hover:bg-zinc-800 flex items-center justify-between text-caption transition-colors group cursor-pointer"
                                  >
                                    <div className="min-w-0 flex items-center gap-2">
                                      <span className="text-caption font-semibold text-slate-400 w-5 shrink-0">
                                        {index + 1}.
                                      </span>
                                      <div className="min-w-0">
                                        <p className="font-semibold text-slate-800 dark:text-zinc-100 truncate">
                                          {p.nama}
                                        </p>
                                        <p className="text-caption text-slate-400">
                                          {s.namaSatuan || p.satuanDasar}
                                          {p.barcode ? ` · ${p.barcode}` : ""}
                                        </p>
                                      </div>
                                    </div>
                                    <span className="font-bold text-slate-800 dark:text-zinc-200 shrink-0 pl-3">
                                      {formatRupiah(s.hargaJual)}
                                    </span>
                                  </button>
                                );
                              }

                              return (
                                <div
                                  key={p.id}
                                  className="px-3 py-2 hover:bg-white/80 dark:hover:bg-zinc-800/60 text-caption transition-colors"
                                >
                                  <div className="flex items-center justify-between gap-2 mb-1.5">
                                    <div className="min-w-0 flex items-center gap-2">
                                      <span className="text-caption font-semibold text-slate-400 w-5 shrink-0">
                                        {index + 1}.
                                      </span>
                                      <p className="font-semibold text-slate-800 dark:text-zinc-100 truncate">
                                        {p.nama}
                                      </p>
                                    </div>
                                    {p.barcode && (
                                      <span className="text-micro text-slate-400 font-mono shrink-0">
                                        {p.barcode}
                                      </span>
                                    )}
                                  </div>
                                  <div className="flex flex-wrap gap-1.5 pl-7">
                                    {satuanList.map((s: any, sIdx: number) => (
                                      <button
                                        key={s.id || sIdx}
                                        type="button"
                                        onClick={() => handleSelectMasterProduct(p, s)}
                                        className="px-2.5 py-1 rounded-lg bg-white hover:bg-slate-100 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-slate-700 dark:text-zinc-300 border border-slate-200/80 hover:border-slate-300 text-caption font-medium transition-colors inline-flex items-center gap-1.5 cursor-pointer active:scale-95"
                                      >
                                        <span>{s.namaSatuan || p.satuanDasar}</span>
                                        <span className="font-bold text-slate-900 dark:text-zinc-100">
                                          {formatRupiah(s.hargaJual)}
                                        </span>
                                      </button>
                                    ))}
                                  </div>
                                </div>
                              );
                            })
                          )}
                        </div>
                      );
                    })()}
                  </div>
                )}
              </div>

              {/* Daftar barang */}
              <div>
                <div className="mb-2 flex items-start justify-between gap-3">
                  <span className="text-base font-semibold text-slate-900 dark:text-zinc-100">
                    Daftar Barang ({filledCount})
                  </span>
                  <span className="hidden max-w-[48%] text-right text-xs leading-snug text-slate-400 sm:block">
                    Enter di kolom harga untuk tambah baris
                  </span>
                </div>

                {(() => {
                  // Tabel responsif: header selalu tampil, satu baris per barang.
                  // Mobile : Nama | Qty | Satuan | Harga | Hapus  (subtotal di bawah nama)
                  // sm ke atas: Nama | Qty | Satuan | Harga | Subtotal | Hapus
                  const cols =
                    "grid-cols-[minmax(0,1fr)_2.75rem_4.5rem_5rem_1.75rem] sm:grid-cols-[minmax(0,1fr)_4rem_6.5rem_6.5rem_6rem_1.75rem]";
                  const popover =
                    "absolute left-0 top-full z-50 mt-1 max-h-52 overflow-y-auto rounded-xl border border-slate-200 bg-white p-1 shadow-lg dark:border-zinc-700 dark:bg-zinc-900";
                  const optBtn =
                    "flex w-full cursor-pointer items-center justify-between gap-3 rounded-lg px-2.5 py-1.5 text-left text-sm text-slate-700 hover:bg-slate-50 dark:text-zinc-300 dark:hover:bg-zinc-800";
                  // input tabel: sedikit lebih rapat dari input form biasa
                  const cell = `${underline} h-9 !text-sm !font-medium !leading-5`;
                  return (
                    <div ref={itemsRef}>
                      <div
                        className={`grid gap-x-2 border-y border-slate-200 px-0.5 py-2 text-xs text-slate-400 dark:border-zinc-800 ${cols}`}
                      >
                        <span>Nama Barang</span>
                        <span className="text-center">Qty</span>
                        <span>Satuan</span>
                        <span className="text-right">Harga</span>
                        <span className="hidden text-right sm:block">Subtotal</span>
                        <span />
                      </div>

                      {manualItems.map((item, idx) => {
                        const isLast = idx === manualItems.length - 1;
                        const q = item.nama.trim().toLowerCase();
                        const satuanOpen = openField?.idx === idx && openField.field === "satuan";
                        const suggestions =
                          openField?.idx === idx && openField.field === "nama" && q
                            ? masterProducts
                                .filter(
                                  (p) =>
                                    p.nama?.toLowerCase().includes(q) ||
                                    String(p.barcode || "").toLowerCase().includes(q)
                                )
                                .slice(0, 6)
                            : [];
                        const prod = findProduct(item.nama);
                        const unitOpts: { label: string; harga?: number; s?: any }[] =
                          Array.isArray(prod?.satuanProduk) && prod.satuanProduk.length > 0
                            ? prod.satuanProduk.map((s: any) => ({
                                label: s.namaSatuan,
                                harga: s.hargaJual,
                                s,
                              }))
                            : DEFAULT_UNITS.map((u) => ({ label: u }));

                        return (
                          <div
                            key={idx}
                            className={`grid items-center gap-x-2 border-b border-slate-100 px-0.5 py-1.5 dark:border-zinc-800 ${cols}`}
                          >
                            {/* Nama barang + saran */}
                            <div className="relative min-w-0">
                              <input
                                type="text"
                                required
                                autoComplete="off"
                                placeholder="Nama barang..."
                                aria-label="Nama barang"
                                value={item.nama}
                                onFocus={() => {
                                  fetchMasterProducts();
                                  setOpenField({ idx, field: "nama" });
                                }}
                                onChange={(e) => {
                                  handleManualItemChange(idx, "nama", e.target.value);
                                  setOpenField({ idx, field: "nama" });
                                }}
                                onKeyDown={(e) => {
                                  if (e.key === "Escape") setOpenField(null);
                                }}
                                className={cell}
                              />
                              {suggestions.length > 0 && (
                                <div className={`${popover} w-[min(22rem,calc(100vw-2.5rem))]`}>
                                  {suggestions.map((p) => {
                                    const def =
                                      p.satuanProduk?.find((x: any) => x.isDefault) || p.satuanProduk?.[0];
                                    return (
                                      <button
                                        key={p.id}
                                        type="button"
                                        onClick={() => pickProductForRow(idx, p)}
                                        className={optBtn}
                                      >
                                        <span className="min-w-0 truncate font-medium">{p.nama}</span>
                                        <span className="shrink-0 text-xs text-slate-400">
                                          {def?.namaSatuan || p.satuanDasar || "pcs"}
                                          {def?.hargaJual ? ` · ${formatRupiah(def.hargaJual)}` : ""}
                                        </span>
                                      </button>
                                    );
                                  })}
                                </div>
                              )}
                            </div>

                            {/* Qty */}
                            <div className="min-w-0">
                              <NumberInput
                                min={0.1}
                                emptyFallback={1}
                                required
                                value={item.qty}
                                onChange={(val) => handleManualItemChange(idx, "qty", String(val))}
                                className={`${cell} text-center`}
                              />
                            </div>

                            {/* Satuan: pilih dari daftar */}
                            <div className="relative min-w-0">
                              <button
                                type="button"
                                aria-label="Pilih satuan"
                                aria-haspopup="listbox"
                                aria-expanded={satuanOpen}
                                onClick={() =>
                                  setOpenField(satuanOpen ? null : { idx, field: "satuan" })
                                }
                                className={`${cell} flex cursor-pointer items-center justify-between gap-1 text-left`}
                              >
                                <span className="truncate">{item.satuan || "Pilih"}</span>
                                <ChevronDown
                                  className={`h-3.5 w-3.5 shrink-0 text-slate-400 transition-transform duration-150 ${
                                    satuanOpen ? "rotate-180" : ""
                                  }`}
                                />
                              </button>
                              {satuanOpen && (
                                <div className={`${popover} w-48 max-w-[calc(100vw-2.5rem)]`}>
                                  {unitOpts.map((o) => (
                                    <button
                                      key={o.label}
                                      type="button"
                                      onClick={() => {
                                        if (o.s && prod) pickProductForRow(idx, prod, o.s);
                                        else {
                                          applyToRow(idx, { satuan: o.label });
                                          setOpenField(null);
                                        }
                                      }}
                                      className={optBtn}
                                    >
                                      <span className="flex items-center gap-1.5">
                                        {o.label}
                                        {item.satuan === o.label && (
                                          <Check className="h-3.5 w-3.5 text-slate-900 dark:text-zinc-100" />
                                        )}
                                      </span>
                                      {o.harga ? (
                                        <span className="text-xs text-slate-400">{formatRupiah(o.harga)}</span>
                                      ) : null}
                                    </button>
                                  ))}
                                </div>
                              )}
                            </div>

                            {/* Harga */}
                            <div className="min-w-0">
                              <input
                                type="text"
                                inputMode="numeric"
                                required
                                placeholder="Harga"
                                aria-label="Harga"
                                value={item.harga ? item.harga.toLocaleString("id-ID") : ""}
                                onFocus={() => setOpenField(null)}
                                onKeyDown={(e) => {
                                  if (e.key === "Enter") {
                                    e.preventDefault();
                                    if (isLast) handleAddManualItem();
                                  }
                                }}
                                onChange={(e) => {
                                  const digits = e.target.value.replace(/\D/g, "");
                                  handleManualItemChange(idx, "harga", digits ? parseInt(digits, 10) : 0);
                                }}
                                className={`${cell} text-right tabular-nums`}
                              />
                            </div>

                            {/* Subtotal (sm ke atas) */}
                            <span className="hidden whitespace-nowrap text-right text-sm font-medium tabular-nums text-slate-800 sm:block dark:text-zinc-200">
                              {formatRupiah(item.subtotal)}
                            </span>

                            {/* Hapus: satu tombol untuk semua ukuran layar */}
                            <div className="flex h-9 items-center justify-center">
                              {manualItems.length > 1 && (
                                <button
                                  type="button"
                                  aria-label="Hapus baris"
                                  onClick={() => setDeleteConfirmIdx(idx)}
                                  className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-900"
                                >
                                  <X className="h-4 w-4" />
                                </button>
                              )}
                            </div>

                            {/* Subtotal (mobile): baris kecil di bawah */}
                            {item.subtotal > 0 && (
                              <p className="col-span-full -mt-0.5 pr-8 text-right text-[11px] text-slate-400 sm:hidden">
                                Subtotal{" "}
                                <span className="font-semibold tabular-nums text-slate-700 dark:text-zinc-300">
                                  {formatRupiah(item.subtotal)}
                                </span>
                              </p>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  );
                })()}

                <button
                  type="button"
                  onClick={handleAddManualItem}
                  className="mt-1 inline-flex h-9 cursor-pointer items-center gap-1.5 px-0.5 text-sm text-slate-500 transition-colors hover:text-slate-900"
                >
                  <Plus className="h-4 w-4" />
                  <span>Tambah Baris</span>
                </button>
              </div>
            </div>

            {/* Footer menempel di bawah */}
            <div className="shrink-0 border-t border-slate-100 bg-white px-5 pt-4 pb-[calc(1rem+env(safe-area-inset-bottom,0px))] dark:border-zinc-800 dark:bg-zinc-900">
              <div className="mb-3 flex items-center justify-between gap-3">
                <div className="min-w-0 text-sm text-slate-500">
                  Total Belanja Kasbon{" "}
                  <span className="text-slate-400">({filledCount} barang)</span>
                </div>
                <span className="shrink-0 whitespace-nowrap text-xl font-bold tabular-nums text-slate-900 dark:text-zinc-100">
                  {formatRupiah(totalManualBelanja)}
                </span>
              </div>

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="h-12 flex-1 cursor-pointer rounded-xl text-sm text-slate-500 transition-colors hover:bg-slate-50 dark:hover:bg-zinc-800"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={submittingManual || totalManualBelanja <= 0 || !activeMember}
                  className={`h-12 flex-[2] cursor-pointer rounded-xl text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-400 dark:disabled:bg-zinc-800 dark:disabled:text-zinc-500 ${primaryBtn}`}
                >
                  {submittingManual ? "Menyimpan..." : "Simpan Kasbon Manual"}
                </button>
              </div>
            </div>
          </form>
        </div>
      </div>

      <BarcodeScannerModal
        isOpen={isManualScannerOpen}
        onClose={() => setIsManualScannerOpen(false)}
        onScanSuccess={(code) => {
          const clean = code.trim().toLowerCase();
          const matched = masterProducts.find(
            (p) => p.barcode && String(p.barcode).trim().toLowerCase() === clean
          );
          if (matched) {
            handleSelectMasterProduct(matched);
          } else {
            setQuickProductSearch(code.trim());
          }
          setIsManualScannerOpen(false);
        }}
      />
      {deleteConfirmIdx !== null && (
        <div
          className="fixed inset-0 z-[120] flex items-center justify-center bg-black/40 p-4 backdrop-blur-[1px]"
          onClick={() => setDeleteConfirmIdx(null)}
        >
          <div
            className="w-full max-w-xs rounded-2xl border border-slate-200 bg-white p-5 shadow-xl dark:border-zinc-800 dark:bg-zinc-900"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-base font-semibold text-slate-900 dark:text-zinc-100">
              Hapus Barang?
            </h3>
            <p className="mt-1.5 text-sm text-slate-500 dark:text-zinc-400">
              Hapus{" "}
              <span className="font-medium text-slate-800 dark:text-zinc-200">
                {manualItems[deleteConfirmIdx]?.nama || "baris ini"}
              </span>{" "}
              dari daftar?
            </p>
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteConfirmIdx(null)}
                className="h-9 rounded-xl border border-slate-200 px-3.5 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800 cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={() => {
                  handleRemoveManualItem(deleteConfirmIdx);
                  setDeleteConfirmIdx(null);
                }}
                className={`h-9 rounded-xl px-3.5 text-sm font-medium cursor-pointer ${primaryBtn}`}
              >
                Hapus
              </button>
            </div>
          </div>
        </div>
      )}
    </>,
    document.body
  );
}
