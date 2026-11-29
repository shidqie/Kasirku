"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  Barcode,
  Check,
  ChevronDown,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { formatRupiah } from "@/lib/formatters";
import { Dropdown } from "@/components/shared/Dropdown";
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

  if (!isOpen) return null;

  const pengambilOptions = activeMember
    ? [activeMember.nama, ...(activeMember.subMembers || [])]
    : [];

  return (
    <>
      <div
        className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex justify-end drawer-backdrop"
        onClick={onClose}
      >
        <datalist id="kasbon-units-suggestion">
          <option value="pcs" />
          <option value="kg" />
          <option value="bks" />
          <option value="dus" />
          <option value="btl" />
          <option value="ltr" />
          <option value="pak" />
          <option value="renteng" />
          <option value="sak" />
          <option value="tabung" />
          <option value="ikat" />
          <option value="kaleng" />
        </datalist>

        <div
          className="bg-white dark:bg-zinc-900 h-full w-full max-w-2xl shadow-2xl border-l border-slate-200 dark:border-zinc-800 flex flex-col font-sans drawer-panel"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Header Drawer */}
          <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 dark:border-zinc-800 shrink-0">
            <div>
              <h3 className="font-bold text-body-lg text-slate-900 dark:text-zinc-100">
                Tambah Kasbon Manual
              </h3>
              <p className="text-caption text-slate-500 mt-0.5">
                {activeMember ? (
                  <>
                    <span className="font-medium text-slate-700 dark:text-zinc-300">{activeMember.nama}</span>
                    {" · "}
                    {activeMember.batasKasbon > 0 ? (
                      <span>Sisa limit {formatRupiah(activeMember.sisaLimit)}</span>
                    ) : (
                      <span className="text-emerald-600 font-medium">Tanpa batas limit</span>
                    )}
                  </>
                ) : (
                  <span>Pilih pelanggan untuk mencatat kasbon baru</span>
                )}
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <form onSubmit={handleSubmitManualKasbon} className="flex-1 flex flex-col min-h-0">
            <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
              {localError && (
                <div className="px-3 py-2 rounded-xl bg-rose-50 border border-rose-200 text-caption text-rose-700 font-medium">
                  {localError}
                </div>
              )}

              {!fixedMember && (
                <div>
                  <label className="text-caption font-medium text-slate-500 block mb-1">
                    Pelanggan <span className="text-rose-500">*</span>
                  </label>
                  <Dropdown
                    variant="box"
                    ariaLabel="Pilih pelanggan kasbon"
                    value={selectedMemberId}
                    onChange={(val) => {
                      setSelectedMemberId(val);
                      const found = members.find((m) => m.id === val);
                      if (found) setManualPengambil(found.nama);
                    }}
                    placeholder="-- Pilih Pelanggan --"
                    searchPlaceholder="Cari nama pelanggan..."
                    className="w-full"
                    options={[
                      { value: "", label: "-- Pilih Pelanggan --" },
                      ...members.map((m) => ({
                        value: m.id,
                        label: memberCodeMap[m.id] ? `${m.nama} (${memberCodeMap[m.id]})` : m.nama,
                      })),
                    ]}
                  />
                </div>
              )}

              {/* Info Transaksi */}
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <div>
                  <label className="text-caption font-medium text-slate-500 block mb-1">
                    Tanggal <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="date"
                    required
                    value={manualTanggal}
                    onChange={(e) => setManualTanggal(e.target.value)}
                    className="ctl-sm font-medium"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-caption font-medium text-slate-500">
                      Jam <span className="text-rose-500">*</span>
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
                        className="text-micro font-semibold text-blue-600 hover:underline cursor-pointer"
                        title="Kembalikan ke waktu real-time"
                      >
                        Real-time
                      </button>
                    ) : (
                      <span className="text-micro font-medium text-emerald-600">
                        Live
                      </span>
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
                    className="ctl-sm font-medium"
                  />
                </div>

                <div ref={pengambilDropdownRef} className="relative">
                  <label className="text-caption font-medium text-slate-500 block mb-1">
                    Nama yang mengambil : <span className="text-rose-500">*</span>
                  </label>
                  {pengambilOptions.length > 0 && pengambilOptions.includes(manualPengambil) ? (
                    <>
                      <button
                        type="button"
                        onClick={() => setIsPengambilDropdownOpen((prev) => !prev)}
                        className="ctl-sm flex items-center justify-between text-left font-medium cursor-pointer"
                      >
                        <span className="truncate">{manualPengambil}</span>
                        <ChevronDown
                          className={`w-3.5 h-3.5 text-slate-400 shrink-0 transition-transform duration-150 ${
                            isPengambilDropdownOpen ? "rotate-180" : ""
                          }`}
                        />
                      </button>

                      {isPengambilDropdownOpen && (
                        <div className="absolute top-full mt-1.5 left-0 right-0 bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 rounded-xl shadow-xl z-50 p-1 animate-in fade-in zoom-in-95 duration-100 max-h-52 overflow-y-auto">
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
                                className={`w-full text-left px-2.5 py-2 rounded-lg text-caption flex items-center justify-between transition-colors cursor-pointer ${
                                  isSelected
                                    ? "bg-slate-100 dark:bg-zinc-800 text-slate-900 dark:text-zinc-100 font-semibold"
                                    : "text-slate-700 dark:text-zinc-300 hover:bg-slate-50 dark:hover:bg-zinc-800/60"
                                }`}
                              >
                                <span className="truncate">{nameOption}</span>
                                {isSelected && <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />}
                              </button>
                            );
                          })}
                          <div className="border-t border-slate-100 dark:border-zinc-800 my-1" />
                          <button
                            type="button"
                            onClick={() => {
                              setManualPengambil("");
                              setIsPengambilDropdownOpen(false);
                            }}
                            className="w-full text-left px-2.5 py-2 rounded-lg text-caption text-slate-500 hover:bg-slate-50 dark:hover:bg-zinc-800/60 hover:text-slate-900 transition-colors cursor-pointer"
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
                        className="ctl-sm pr-8 font-medium"
                      />
                      {activeMember && (
                        <button
                          type="button"
                          onClick={() => {
                            setManualPengambil(activeMember.nama);
                            setIsPengambilDropdownOpen(true);
                          }}
                          title="Pilih dari daftar anggota"
                          className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-0.5 cursor-pointer"
                        >
                          <ChevronDown className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  )}
                </div>

                <div>
                  <label className="text-caption font-medium text-slate-500 block mb-1">
                    Kasir
                  </label>
                  <input
                    type="text"
                    disabled
                    value={currentUserName}
                    className="ctl-sm bg-slate-50 dark:bg-zinc-800/60 text-slate-500"
                  />
                </div>
              </div>

              {/* Catatan Tambahan */}
              <div>
                <label className="text-caption font-medium text-slate-500 block mb-1">
                  Catatan (Opsional)
                </label>
                <input
                  type="text"
                  placeholder="Contoh: Titip ke anaknya, diambil sore hari"
                  value={manualCatatan}
                  onChange={(e) => setManualCatatan(e.target.value)}
                  className="ctl-sm"
                />
              </div>

              {/* Masukan Produk & Daftar Produk */}
              <div className="space-y-2.5">
                <div>
                  <label className="text-caption font-medium text-slate-500 block mb-1">
                    Masukan Produk
                  </label>
                  <div className="flex items-center gap-2">
                    <div className="relative flex-1">
                      <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="text"
                        placeholder="Cari nama produk"
                        value={quickProductSearch}
                        onFocus={() => fetchMasterProducts()}
                        onChange={(e) => setQuickProductSearch(e.target.value)}
                        className="w-full pl-9 pr-8 h-9 bg-slate-50/80 dark:bg-zinc-800 focus:bg-white border border-slate-200 dark:border-zinc-700 rounded-xl text-caption text-slate-800 dark:text-zinc-100 placeholder-slate-400 focus:outline-none focus:border-blue-500 transition-colors"
                      />
                      {quickProductSearch && (
                        <button
                          type="button"
                          onClick={() => setQuickProductSearch("")}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-0.5 rounded-full"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        fetchMasterProducts();
                        setIsManualScannerOpen(true);
                      }}
                      className="h-9 px-3 rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 hover:bg-slate-50 dark:hover:bg-zinc-700 text-slate-700 dark:text-zinc-200 text-caption font-semibold inline-flex items-center gap-1.5 shrink-0 transition-colors cursor-pointer"
                      title="Scan barcode produk"
                    >
                      <Barcode className="w-4 h-4 text-[#F0090F]" />
                      <span>Scan</span>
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
                                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-white font-semibold text-caption shadow-sm hover:opacity-95 transition-opacity cursor-pointer"
                                      style={{ backgroundColor: "var(--primary, #F0090F)" }}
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
                                    <p className="text-caption text-rose-600 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 rounded-lg px-2.5 py-1.5">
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
                                      className="px-3 py-1.5 rounded-lg text-white text-caption font-semibold hover:opacity-95 disabled:opacity-50"
                                      style={{ backgroundColor: "var(--primary, #F0090F)" }}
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
                                        <p className="font-semibold text-slate-800 dark:text-zinc-100 group-hover:text-blue-600 truncate">
                                          {p.nama}
                                        </p>
                                        <p className="text-caption text-slate-400">
                                          {s.namaSatuan || p.satuanDasar}
                                          {p.barcode ? ` · ${p.barcode}` : ""}
                                        </p>
                                      </div>
                                    </div>
                                    <span className="font-bold text-slate-800 dark:text-zinc-200 group-hover:text-blue-600 shrink-0 pl-3">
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
                                        className="px-2.5 py-1 rounded-lg bg-white hover:bg-blue-50 dark:bg-zinc-800 dark:hover:bg-blue-950/50 text-slate-700 hover:text-blue-600 dark:text-zinc-300 border border-slate-200/80 hover:border-blue-200 text-caption font-medium transition-colors inline-flex items-center gap-1.5 cursor-pointer active:scale-95"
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

              {/* Daftar Barang Belanja */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-caption font-semibold text-slate-700 dark:text-zinc-300">
                    Daftar Barang ({manualItems.length})
                  </span>
                  <span className="text-caption text-slate-400 hidden sm:inline">
                    Tekan Enter di kolom harga untuk tambah baris
                  </span>
                </div>

                <div className="border border-slate-200/90 dark:border-zinc-800 rounded-xl overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-caption min-w-[500px]">
                      <thead className="border-b border-slate-100 dark:border-zinc-800 text-caption font-medium text-slate-400">
                        <tr>
                          <th className="py-2 px-3 font-medium">Barang</th>
                          <th className="py-2 px-1.5 w-16 text-center font-medium">Qty</th>
                          <th className="py-2 px-1.5 w-20 text-center font-medium">Satuan</th>
                          <th className="py-2 px-2 w-28 text-right font-medium">Harga</th>
                          <th className="py-2 px-3 w-24 text-right font-medium">Subtotal</th>
                          <th className="py-2 px-1.5 w-8"></th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-zinc-800">
                        {manualItems.map((item, idx) => {
                          const isLast = idx === manualItems.length - 1;
                          return (
                            <tr key={idx} className="hover:bg-slate-50/50 dark:hover:bg-zinc-800/40 transition-colors">
                              <td className="py-2 px-2.5">
                                <input
                                  type="text"
                                  required
                                  placeholder="Nama barang..."
                                  value={item.nama}
                                  onChange={(e) => handleManualItemChange(idx, "nama", e.target.value)}
                                  className="w-full px-2.5 h-8 bg-transparent hover:bg-slate-50 focus:bg-white border border-transparent hover:border-slate-200 focus:border-blue-500 rounded-lg text-caption font-medium text-slate-800 dark:text-zinc-100 placeholder-slate-400 focus:outline-none transition-colors"
                                />
                              </td>
                              <td className="py-2 px-1">
                                <NumberInput
                                  min={0.1}
                                  emptyFallback={1}
                                  required
                                  value={item.qty}
                                  onChange={(val) => handleManualItemChange(idx, "qty", String(val))}
                                  className="w-full px-1.5 h-8 bg-transparent hover:bg-slate-50 focus:bg-white border border-transparent hover:border-slate-200 focus:border-blue-500 rounded-lg text-caption font-semibold text-center text-slate-800 dark:text-zinc-100 focus:outline-none transition-colors"
                                />
                              </td>
                              <td className="py-2 px-1">
                                <input
                                  type="text"
                                  required
                                  list="kasbon-units-suggestion"
                                  value={item.satuan}
                                  onChange={(e) => handleManualItemChange(idx, "satuan", e.target.value)}
                                  className="w-full px-1.5 h-8 bg-transparent hover:bg-slate-50 focus:bg-white border border-transparent hover:border-slate-200 focus:border-blue-500 rounded-lg text-caption text-center text-slate-600 dark:text-zinc-300 focus:outline-none transition-colors"
                                />
                              </td>
                              <td className="py-2 px-1.5">
                                <div className="relative">
                                  <span className="absolute left-2 top-1/2 -translate-y-1/2 text-micro text-slate-400 pointer-events-none">
                                    Rp
                                  </span>
                                  <input
                                    type="text"
                                    inputMode="numeric"
                                    required
                                    placeholder="0"
                                    value={item.harga ? item.harga.toLocaleString("id-ID") : ""}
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
                                    className="w-full pl-6 pr-2 h-8 bg-transparent hover:bg-slate-50 focus:bg-white border border-transparent hover:border-slate-200 focus:border-blue-500 rounded-lg text-caption text-right font-semibold text-slate-800 dark:text-zinc-100 focus:outline-none transition-colors"
                                  />
                                </div>
                              </td>
                              <td className="py-2 px-3 text-right tabular-nums font-semibold text-slate-800 dark:text-zinc-200 text-caption">
                                {formatRupiah(item.subtotal)}
                              </td>
                              <td className="py-2 px-1.5 text-center">
                                {manualItems.length > 1 && (
                                  <button
                                    type="button"
                                    onClick={() => handleRemoveManualItem(idx)}
                                    className="w-7 h-7 rounded-lg text-slate-300 hover:text-rose-600 hover:bg-rose-50 flex items-center justify-center transition-colors mx-auto cursor-pointer"
                                    title="Hapus baris"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>

                  <div className="px-3 py-2 border-t border-slate-100 dark:border-zinc-800 flex items-center justify-between">
                    <button
                      type="button"
                      onClick={handleAddManualItem}
                      className="h-7 px-2.5 text-blue-600 hover:bg-blue-50 text-caption font-semibold rounded-lg inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Tambah Baris</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* Sticky Footer */}
            <div className="px-6 py-4 border-t border-slate-100 dark:border-zinc-800 bg-slate-50/60 dark:bg-zinc-900 shrink-0 space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <span className="text-caption font-medium text-slate-500">Total Belanja Kasbon</span>
                  <span className="text-caption text-slate-400 ml-1.5">
                    ({manualItems.filter((i) => i.nama.trim()).length} barang)
                  </span>
                </div>
                <span className="text-title font-black text-slate-900 dark:text-zinc-100 tabular-nums">
                  {formatRupiah(totalManualBelanja)}
                </span>
              </div>

              <div className="flex gap-2.5">
                <button
                  type="button"
                  onClick={onClose}
                  className="w-1/3 h-10 bg-white dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 hover:bg-slate-100 text-slate-700 dark:text-zinc-300 font-medium rounded-xl text-caption transition-colors cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={submittingManual || totalManualBelanja <= 0 || !activeMember}
                  className="w-2/3 h-10 bg-slate-900 hover:bg-blue-600 active:scale-95 disabled:opacity-40 disabled:pointer-events-none text-white font-semibold rounded-xl text-caption transition-all duration-150 cursor-pointer flex items-center justify-center gap-1.5"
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
    </>
  );
}
