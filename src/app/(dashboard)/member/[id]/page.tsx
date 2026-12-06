"use client";

import { useEffect, useState, useRef, useMemo, type ReactNode } from "react";
import { createPortal } from "react-dom";

function Portal({ children }: { children: ReactNode }) {
  if (typeof document === "undefined") return null;
  return createPortal(children, document.body);
}
import { motion } from "motion/react";
import { DetailPageSkeleton } from "@/components/shared/Skeleton";
import { NumberInput } from "@/components/shared/NumberInput";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import {
  ChevronLeft,
  Receipt,
  CheckCircle,
  AlertCircle,
  Pencil,
  Plus,
  Trash2,
  FileText,
  X,
  ChevronDown,
  Lock,
  CreditCard,
  Upload,
  Image as ImageIcon,
  QrCode,
  Maximize2,
  History,
  User as UserIcon,
} from "lucide-react";
import QRCode from "qrcode";
import {
  convertStaticQrisToDynamic,
  extractQrisMerchantName,
  isValidQrisPayload,
} from "@/lib/qris";
import { formatRupiah, formatDateTime, formatDecimal, formatDayDate } from "@/lib/formatters";
import { generateBonMemberPDF } from "@/lib/pdf-bon-member";
import { PinModal } from "@/components/shared/PinModal";
import { Pagination } from "@/components/shared/Pagination";
import { TambahKasbonDrawer } from "@/components/member/TambahKasbonDrawer";

interface ManualItemRow {
  nama: string;
  qty: number;
  satuan: string;
  harga: number;
  subtotal: number;
}

type PayStatus = "LUNAS" | "CICIL" | "BELUM_LUNAS";

interface NotaPaymentRow {
  tanggal: Date | null;
  metode: string;
  jumlah: number;
}

interface PaymentInfo {
  status: PayStatus;
  totalBon: number;
  terbayar: number;
  sisaBon: number;
  payments: NotaPaymentRow[];
}

const VISIBLE_STEP = 15;

const formatLongDate = (d: Date) =>
  d.toLocaleDateString("id-ID", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });

const formatJam = (d: Date) =>
  d.toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" });

const metodeLabel = (m: string) => {
  const up = String(m || "").toUpperCase();
  if (up === "TUNAI") return "Tunai";
  if (up === "TRANSFER") return "Transfer / QRIS";
  if (up === "QRIS") return "QRIS";
  return m || "-";
};

function StatusPill({ status }: { status: PayStatus }) {
  if (status === "LUNAS") {
    return (
      <span className="inline-flex items-center rounded-full border border-emerald-200 bg-emerald-50 px-3 py-0.5 text-caption font-semibold text-emerald-700 dark:border-emerald-800/60 dark:bg-emerald-950/40 dark:text-emerald-400">
        Lunas
      </span>
    );
  }
  if (status === "CICIL") {
    return (
      <span className="inline-flex items-center rounded-full border border-amber-200 bg-amber-50 px-3 py-0.5 text-caption font-semibold text-amber-700 dark:border-amber-800/60 dark:bg-amber-950/40 dark:text-amber-400">
        Cicilan
      </span>
    );
  }
  return (
    <span className="inline-flex items-center rounded-full border border-rose-200 bg-rose-50 px-3 py-0.5 text-caption font-semibold text-rose-700 dark:border-rose-800/60 dark:bg-rose-950/40 dark:text-rose-400">
      Belum Lunas
    </span>
  );
}

export default function MemberDetailPage() {
  const params = useParams();
  const router = useRouter();
  const memberId = params.id as string;

  const [member, setMember] = useState<any>(null);
  const [storeInfo, setStoreInfo] = useState<any>({ namaToko: "Toko Sembako Berkah" });
  const [currentUserName, setCurrentUserName] = useState<string>("Kasir");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  // Tab State
  const [activeTab, setActiveTab] = useState<"KASBON" | "PEMBAYARAN" | "LOG">("KASBON");

  // Riwayat Perubahan (Activity Log)
  const [activityLogs, setActivityLogs] = useState<any[]>([]);
  const [activityLogsTotal, setActivityLogsTotal] = useState(0);
  const [activityLogPage, setActivityLogPage] = useState(1);
  const activityLogPageSize = 20;
  const [loadingLog, setLoadingLog] = useState(false);
  const [sortOrder, setSortOrder] = useState<"ASC" | "DESC">("ASC");
  const [expandedBonIds, setExpandedBonIds] = useState<Record<string, boolean>>({});
  const [visibleBons, setVisibleBons] = useState(VISIBLE_STEP);
  const sentinelRef = useRef<HTMLDivElement>(null);
  const [payPage, setPayPage] = useState(1);
  const [payPageSize, setPayPageSize] = useState(10);

  const toggleExpandBon = (id: string) => {
    setExpandedBonIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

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

  // Drawer Bayar Utang
  const [isPayOpen, setIsPayOpen] = useState(false);
  const [payMode, setPayMode] = useState<"semua" | "nota" | "item">("semua");
  const [payAmount, setPayAmount] = useState<number>(0);
  const [payMethod, setPayMethod] = useState<"TUNAI" | "TRANSFER">("TUNAI");
  const [payUangDiterima, setPayUangDiterima] = useState<number>(0);
  const [payCatatan, setPayCatatan] = useState<string>("");
  const [payCatatanEdited, setPayCatatanEdited] = useState<boolean>(false);
  const [payBuktiUrl, setPayBuktiUrl] = useState<string | null>(null);
  const [previewBuktiUrl, setPreviewBuktiUrl] = useState<string | null>(null);
  const [selectedBonToPay, setSelectedBonToPay] = useState<any>(null);
  const [selectedItemIds, setSelectedItemIds] = useState<string[]>([]);
  const [submittingPay, setSubmittingPay] = useState(false);
  const [qrisMode, setQrisMode] = useState<"DINAMIS" | "STATIS">("DINAMIS");
  const [qrisDataUrl, setQrisDataUrl] = useState<string | null>(null);
  const [isQrisZoomed, setIsQrisZoomed] = useState(false);

  const closePayDrawer = () => {
    setIsPayOpen(false);
    setIsQrisZoomed(false);
    setPayMode("semua");
    setSelectedBonToPay(null);
    setSelectedItemIds([]);
    setPayCatatan("");
    setPayCatatanEdited(false);
    setPayBuktiUrl(null);
    setPayMethod("TUNAI");
  };

  const handleBuktiFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setError("File bukti pembayaran harus berupa gambar (JPG/PNG/WEBP).");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const img = new window.Image();
      img.onload = () => {
        const maxDim = 900;
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          const ratio = Math.min(maxDim / width, maxDim / height);
          width = Math.round(width * ratio);
          height = Math.round(height * ratio);
        }
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (ctx) {
          ctx.drawImage(img, 0, 0, width, height);
          setPayBuktiUrl(canvas.toDataURL("image/jpeg", 0.8));
        } else {
          setPayBuktiUrl(reader.result as string);
        }
      };
      img.src = reader.result as string;
    };
    reader.readAsDataURL(file);
  };

  // Modal PIN Otorisasi Edit Bon
  const [isPinModalOpen, setIsPinModalOpen] = useState(false);
  const [bonToEdit, setBonToEdit] = useState<any>(null);

  // Drawer Edit Kasbon Manual
  const [isEditBonOpen, setIsEditBonOpen] = useState(false);
  const [editMutasiId, setEditMutasiId] = useState<string>("");
  const [editTanggal, setEditTanggal] = useState<string>("");
  const [editJam, setEditJam] = useState<string>("");
  const [editPengambil, setEditPengambil] = useState<string>("");
  const [editCatatan, setEditCatatan] = useState<string>("");
  const [editItems, setEditItems] = useState<ManualItemRow[]>([
    { nama: "", qty: 1, satuan: "pcs", harga: 0, subtotal: 0 },
  ]);
  const [submittingEdit, setSubmittingEdit] = useState(false);

  // Drawer Tambah Kasbon (komponen bersama)
  const [isManualKasbonOpen, setIsManualKasbonOpen] = useState(false);

  // Modal Ubah Batas Limit Kasbon Member
  const [isEditLimitOpen, setIsEditLimitOpen] = useState(false);
  const [newLimitKasbon, setNewLimitKasbon] = useState<number>(1000000);
  const [submittingLimit, setSubmittingLimit] = useState(false);

  // Drawer Kelola Anggota Pengambil (subMembers)
  const [isManageMembersOpen, setIsManageMembersOpen] = useState(false);
  const [editingSubMembers, setEditingSubMembers] = useState<string[]>([]);
  const [newSubMemberInput, setNewSubMemberInput] = useState("");
  const [savingSubMembers, setSavingSubMembers] = useState(false);

  const handleOpenManageMembers = () => {
    setEditingSubMembers(Array.isArray(member?.subMembers) ? [...member.subMembers] : []);
    setNewSubMemberInput("");
    setError(null);
    setIsManageMembersOpen(true);
  };

  const handleAddSubMemberChip = () => {
    const trimmed = newSubMemberInput.trim();
    if (!trimmed) return;
    if (!editingSubMembers.some((s) => s.toLowerCase() === trimmed.toLowerCase())) {
      setEditingSubMembers((prev) => [...prev, trimmed]);
    }
    setNewSubMemberInput("");
  };

  const handleSaveSubMembers = async (e: React.FormEvent) => {
    e.preventDefault();
    const pendingTrimmed = newSubMemberInput.trim();
    const finalList =
      pendingTrimmed && !editingSubMembers.some((s) => s.toLowerCase() === pendingTrimmed.toLowerCase())
        ? [...editingSubMembers, pendingTrimmed]
        : editingSubMembers;

    setSavingSubMembers(true);
    setError(null);
    setSuccess(null);
    try {
      const res = await fetch(`/api/members/${memberId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ subMembers: finalList }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || "Gagal menyimpan daftar anggota");

      setSuccess("Daftar anggota pengambil berhasil diperbarui.");
      setIsManageMembersOpen(false);
      setNewSubMemberInput("");
      fetchMember();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setSavingSubMembers(false);
    }
  };

  const handleUpdateLimit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmittingLimit(true);
    setError(null);
    setSuccess(null);

    try {
      const res = await fetch(`/api/members/${memberId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ batasKasbon: Number(newLimitKasbon) }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal memperbarui limit kasbon");

      setSuccess(`Batas limit kasbon berhasil diubah menjadi ${formatRupiah(newLimitKasbon)}!`);
      setIsEditLimitOpen(false);
      fetchMember();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setSubmittingLimit(false);
    }
  };

  // Skeleton hanya tampil pada muat pertama (state awal loading = true).
  // Muat ulang setelah bayar/edit berjalan diam-diam supaya nota yang terbuka tidak menutup.
  const fetchMember = async () => {
    try {
      const [mRes, sRes, uRes] = await Promise.all([
        fetch(`/api/members/${memberId}`),
        fetch("/api/settings"),
        fetch("/api/auth/me"),
      ]);

      const mData = await mRes.json();
      const sData = await sRes.json();
      const uData = await uRes.json();

      if (mRes.ok) setMember(mData.member);
      if (sRes.ok) {
        const loadedSettings = sData.settings || {};
        setStoreInfo(loadedSettings);
        if (loadedSettings.qrisModeDefault === "STATIS" || loadedSettings.qrisModeDefault === "DINAMIS") {
          setQrisMode(loadedSettings.qrisModeDefault);
        }
      }
      if (uRes.ok) {
        setCurrentUserName(uData.user?.nama || "Kasir");
      }
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (memberId) fetchMember();
  }, [memberId]);

  // Fetch activity log saat tab LOG dibuka
  const fetchActivityLog = async (page = 1) => {
    setLoadingLog(true);
    try {
      const offset = (page - 1) * activityLogPageSize;
      const res = await fetch(
        `/api/members/${memberId}/activity-log?limit=${activityLogPageSize}&offset=${offset}`
      );
      if (res.ok) {
        const data = await res.json();
        setActivityLogs(data.items || []);
        setActivityLogsTotal(data.total || 0);
      }
    } catch {
      // silent
    } finally {
      setLoadingLog(false);
    }
  };

  useEffect(() => {
    if (activeTab === "LOG" && memberId) {
      fetchActivityLog(activityLogPage);
    }
  }, [activeTab, activityLogPage, memberId]);

  useEffect(() => {
    let active = true;
    const rawPayload = storeInfo?.qrisPayload;
    if (!isPayOpen || payMethod !== "TRANSFER" || payAmount <= 0) {
      setQrisDataUrl(null);
      return;
    }

    if (isValidQrisPayload(rawPayload)) {
      const targetPayload =
        qrisMode === "DINAMIS"
          ? convertStaticQrisToDynamic(rawPayload, payAmount)
          : rawPayload.trim();

      QRCode.toDataURL(targetPayload, {
        width: 560,
        margin: 2,
        color: { dark: "#0F172A", light: "#FFFFFF" },
      })
        .then((url) => {
          if (active) setQrisDataUrl(url);
        })
        .catch(() => {
          if (active) setQrisDataUrl(null);
        });
    } else {
      setQrisDataUrl(null);
    }

    return () => {
      active = false;
    };
  }, [isPayOpen, payMethod, payAmount, qrisMode, storeInfo?.qrisPayload]);

  // Gabungkan dan urutkan seluruh nota kasbon (Kasir POS + Kasbon Manual) per tanggal.
  // HARUS diletakkan sebelum early return agar tidak melanggar aturan Hooks React!
  const allKasbonEntries = useMemo(() => {
    if (!member) return [];
    const list: any[] = [];

    // 1. Transaksi Kasbon dari POS Kasir
    for (const trx of member.transaksi || []) {
      const subtotal = trx.subtotal || trx.total || 0;
      const bayarDp = 0;
      const sisa = trx.total || subtotal;
      const totalAkhir = trx.total || subtotal;

      list.push({
        id: trx.id,
        tipe: "POS",
        dibuatPada: new Date(trx.dibuatPada),
        label: "ID Bon: " + (trx.nomorStruk || "POS"),
        pengambil: member.nama,
        kasir: trx.kasir?.nama || "Kasir",
        items: (trx.items || []).map((it: any) => ({
          id: it.id,
          nama: it.namaSnapshot,
          qty: Number(it.qty),
          satuan: it.satuanSnapshot || "pcs",
          harga: it.hargaJualSnapshot,
          subtotal: it.subtotal,
        })),
        subtotal,
        bayarDp,
        sisa,
        total: totalAkhir,
      });
    }

    // 2. Kasbon Manual
    const manualList = (member.kasbonMutasi || []).filter(
      (m: any) => m.tipe === "KASBON" && (!m.transaksiId || m.catatan?.includes("BON MANUAL"))
    );

    for (const m of manualList) {
      let parsedData: any = null;
      if (m.catatan && m.catatan.includes("|| JSON:")) {
        try {
          parsedData = JSON.parse(m.catatan.split("|| JSON:")[1]);
        } catch {}
      }

      const subtotal = parsedData?.items
        ? parsedData.items.reduce((acc: number, item: any) => acc + (item.subtotal || 0), 0)
        : m.jumlah;
      const bayarDp = parsedData?.bayarDp || 0;
      const sisa = Math.max(0, subtotal - bayarDp);
      const totalAkhir = m.jumlah || sisa;

      const items = parsedData?.items && parsedData.items.length > 0
        ? parsedData.items.map((it: any, idx: number) => ({
            id: `${m.id}-${idx}`,
            nama: it.nama,
            qty: Number(it.qty),
            satuan: it.satuan || "pcs",
            harga: it.harga,
            subtotal: it.subtotal,
          }))
        : [
            {
              id: `${m.id}-0`,
              nama: m.catatan?.split("||")[0] || "Belanja warung",
              qty: 1,
              satuan: "transaksi",
              harga: m.jumlah,
              subtotal: m.jumlah,
            },
          ];

      list.push({
        id: m.id,
        tipe: "MANUAL",
        dibuatPada: new Date(m.dibuatPada),
        label: "ID Bon: #" + m.id.slice(-6).toUpperCase(),
        pengambil: parsedData?.pengambil || member.nama,
        kasir: parsedData?.kasir || m.user?.nama || "Kasir",
        dikoreksiOleh: parsedData?.dikoreksiOleh || undefined,
        items,
        keterangan: parsedData?.keterangan,
        subtotal,
        bayarDp,
        sisa,
        total: totalAkhir,
      });
    }

    // Kelompokkan kasbon pada tanggal yang sama menjadi 1 baris (per tanggal),
    // setiap pengambilan tampil sebagai "Nota" di dalam detail.
    const getLocalDateKey = (d: Date) =>
      `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

    const groupedMap = new Map<string, any[]>();
    for (const entry of list) {
      const key = getLocalDateKey(entry.dibuatPada);
      const bucket = groupedMap.get(key) || [];
      bucket.push(entry);
      groupedMap.set(key, bucket);
    }

    const groupedList = Array.from(groupedMap.entries()).map(([dateKey, subs]) => {
      const sortedSubs = [...subs].sort(
        (a, b) => a.dibuatPada.getTime() - b.dibuatPada.getTime()
      );
      return {
        id: dateKey,
        mutasiId: sortedSubs.length === 1 ? sortedSubs[0].id : undefined,
        tipe: sortedSubs.length === 1 ? sortedSubs[0].tipe : "GROUPED",
        dibuatPada: sortedSubs[0].dibuatPada,
        label:
          sortedSubs.length === 1
            ? sortedSubs[0].label
            : `${sortedSubs.length} pengambilan`,
        pengambil: Array.from(new Set(sortedSubs.map((s) => s.pengambil))).join(", "),
        kasir: Array.from(new Set(sortedSubs.map((s) => s.kasir))).join(", "),
        subEntries: sortedSubs,
        items: sortedSubs.flatMap((s) => s.items || []),
        subtotal: sortedSubs.reduce((sum, s) => sum + (s.subtotal || 0), 0),
        bayarDp: sortedSubs.reduce((sum, s) => sum + (s.bayarDp || 0), 0),
        sisa: sortedSubs.reduce((sum, s) => sum + (s.sisa || 0), 0),
        total: sortedSubs.reduce((sum, s) => sum + (s.total || 0), 0),
      };
    });

    // Urutkan sesuai tanggal (ASC = Terlama -> Terbaru, DESC = Terbaru -> Terlama)
    groupedList.sort((a, b) => {
      const timeA = a.dibuatPada.getTime();
      const timeB = b.dibuatPada.getTime();
      return sortOrder === "ASC" ? timeA - timeB : timeB - timeA;
    });

    return groupedList;
  }, [member, sortOrder]);

  // Status & rincian pembayaran per NOTA + per ITEM:
  // Prioritaskan pembayaran bertarget (alokasi nota/item dari data), lalu sisanya FIFO ke nota tertua.
  const { notaInfoMap, paidItemIds } = useMemo(() => {
    const map: Record<string, PaymentInfo> = {};
    const paidItems = new Set<string>();
    if (!member || allKasbonEntries.length === 0) {
      return { notaInfoMap: map, paidItemIds: paidItems };
    }

    const owed = (n: any) => (n.sisa > 0 ? n.sisa : n.total);
    const notas: any[] = allKasbonEntries
      .flatMap((g: any) => g.subEntries || [g])
      .sort((a: any, b: any) => a.dibuatPada.getTime() - b.dibuatPada.getTime());

    const saldo = Number(member.saldoUtangCache || 0);
    const totalAll = notas.reduce((s: number, n: any) => s + owed(n), 0);
    let pool = saldo <= 0 ? totalAll : Math.max(0, totalAll - saldo);

    const needMap = new Map<string, number>();
    const paidMap = new Map<string, number>();
    const rowsMap = new Map<string, NotaPaymentRow[]>();
    const notaById = new Map<string, any>();

    for (const n of notas) {
      const t = owed(n);
      needMap.set(n.id, t);
      paidMap.set(n.id, 0);
      rowsMap.set(n.id, []);
      notaById.set(n.id, n);
    }

    const pays = [...(member.kasbonPembayaran || [])]
      .sort(
        (a: any, b: any) =>
          new Date(a.dibuatPada).getTime() - new Date(b.dibuatPada).getTime()
      )
      .map((p: any) => ({
        tanggal: new Date(p.dibuatPada),
        metode: String(p.metode || "TUNAI"),
        sisa: Number(p.jumlah) || 0,
        alokasi: p.alokasi || null,
      }));

    // Pass 1: Alokasi bertarget (mode "nota" atau "item") sesuai target transaksiId / mutasiId
    for (const p of pays) {
      const targetId = p.alokasi?.transaksiId || p.alokasi?.mutasiId;
      if (p.alokasi?.mode === "item" && Array.isArray(p.alokasi.itemIds)) {
        for (const itemId of p.alokasi.itemIds) {
          paidItems.add(String(itemId));
        }
      }
      if (!targetId || (p.alokasi?.mode !== "nota" && p.alokasi?.mode !== "item")) continue;
      if (!notaById.has(targetId) || p.sisa <= 0 || pool <= 0) continue;

      const curNeed = needMap.get(targetId) ?? 0;
      if (curNeed <= 0) continue;

      const take = Math.min(curNeed, pool, p.sisa);
      if (take > 0) {
        rowsMap.get(targetId)!.push({ tanggal: p.tanggal, metode: p.metode, jumlah: take });
        needMap.set(targetId, curNeed - take);
        paidMap.set(targetId, (paidMap.get(targetId) ?? 0) + take);
        p.sisa -= take;
        pool -= take;
      }
    }

    // Pass 2: Sisa pool & pembayaran mode "semua" dibagi FIFO ke nota tertua dulu
    let pi = 0;
    for (const n of notas) {
      let need = needMap.get(n.id) ?? 0;
      let paid = paidMap.get(n.id) ?? 0;
      const rows = rowsMap.get(n.id)!;

      while (need > 0 && pool > 0) {
        while (pi < pays.length && pays[pi].sisa <= 0) pi++;
        if (pi < pays.length) {
          const take = Math.min(need, pool, pays[pi].sisa);
          rows.push({ tanggal: pays[pi].tanggal, metode: pays[pi].metode, jumlah: take });
          pays[pi].sisa -= take;
          need -= take;
          pool -= take;
          paid += take;
        } else {
          const take = Math.min(need, pool);
          rows.push({ tanggal: null, metode: "Penyesuaian", jumlah: take });
          need -= take;
          pool -= take;
          paid += take;
        }
      }

      const total = owed(n);
      const sisaBon = Math.max(0, total - paid);
      const status: PayStatus =
        total <= 0 || sisaBon <= 0 ? "LUNAS" : paid > 0 ? "CICIL" : "BELUM_LUNAS";
      map[n.id] = { status, totalBon: total, terbayar: paid, sisaBon, payments: rows };

      if (status === "LUNAS") {
        for (const it of n.items || []) {
          paidItems.add(String(it.id));
        }
      }
    }

    return { notaInfoMap: map, paidItemIds: paidItems };
  }, [member, allKasbonEntries]);

  // Status per baris (per tanggal) + per nota, dalam satu peta.
  const bonPaymentInfoMap = useMemo(() => {
    const map: Record<string, PaymentInfo> = { ...notaInfoMap };
    for (const g of allKasbonEntries as any[]) {
      const infos = (g.subEntries || [g])
        .map((s: any) => notaInfoMap[s.id])
        .filter(Boolean) as PaymentInfo[];
      const totalBon = infos.reduce((s, i) => s + i.totalBon, 0);
      const terbayar = infos.reduce((s, i) => s + i.terbayar, 0);
      const sisaBon = infos.reduce((s, i) => s + i.sisaBon, 0);
      const status: PayStatus =
        infos.length > 0 && infos.every((i) => i.status === "LUNAS")
          ? "LUNAS"
          : terbayar > 0
          ? "CICIL"
          : "BELUM_LUNAS";
      map[g.id] = { status, totalBon, terbayar, sisaBon, payments: [] };
    }
    return map;
  }, [notaInfoMap, allKasbonEntries]);

  // Daftar nota yang belum lunas (sisaBon > 0), urut tanggal terlama -> terbaru
  const unpaidNotas = useMemo(() => {
    const groupsAsc = [...allKasbonEntries].sort(
      (a: any, b: any) => a.dibuatPada.getTime() - b.dibuatPada.getTime()
    );
    const list: any[] = [];
    for (const g of groupsAsc) {
      const subs: any[] = g.subEntries || [g];
      subs.forEach((sub: any, sIdx: number) => {
        const info = notaInfoMap[sub.id];
        const sisaBon = info ? info.sisaBon : sub.sisa > 0 ? sub.sisa : sub.total;
        if (sisaBon > 0) {
          list.push({
            ...sub,
            sisaBon,
            status: info?.status || "BELUM_LUNAS",
            dateStr: formatDayDate(g.dibuatPada),
            notaTitle: subs.length > 1 ? `Nota ${sIdx + 1}` : sub.label,
            displayLabel:
              subs.length > 1
                ? `${formatDayDate(g.dibuatPada)} · Nota ${sIdx + 1}`
                : `${formatDayDate(g.dibuatPada)} · ${sub.label}`,
          });
        }
      });
    }
    return list;
  }, [allKasbonEntries, notaInfoMap]);

  // Data member untuk drawer Tambah Kasbon (dimemo agar form tidak ter-reset saat render ulang)
  const fixedMember = useMemo(() => {
    if (!member) return null;
    const batas = Number(member.batasKasbon || 0);
    return {
      id: memberId,
      nama: member.nama as string,
      subMembers: Array.isArray(member.subMembers) ? (member.subMembers as string[]) : [],
      batasKasbon: batas,
      sisaLimit: Number(
        member.sisaLimit ?? Math.max(0, batas - Number(member.saldoUtangCache || 0))
      ),
    };
  }, [member, memberId]);

  // Muat lebih banyak bon saat menggulir ke bawah
  useEffect(() => {
    if (activeTab !== "KASBON" || loading) return;
    const el = sentinelRef.current;
    if (!el) return;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) setVisibleBons((v) => v + VISIBLE_STEP);
      },
      { rootMargin: "240px" }
    );
    io.observe(el);
    return () => io.disconnect();
  }, [activeTab, loading, allKasbonEntries.length, visibleBons]);

  const buildAutoCatatan = (
    mode: "semua" | "nota" | "item",
    nota: any,
    itemIds: string[]
  ): string => {
    if (mode === "semua") return "Pembayaran semua nota";
    const label = nota?.displayLabel || nota?.label || "";
    if (mode === "nota") return label ? `Pembayaran ${label}` : "";
    if (!nota || itemIds.length === 0) return "";
    const names = (nota.items || [])
      .filter((it: any) => itemIds.includes(String(it.id)))
      .map((it: any) => it.nama);
    if (names.length === 0) return "";
    return `Pembayaran item (${names.join(", ")}) pada ${label}`;
  };

  const switchPayMode = (nextMode: "semua" | "nota" | "item") => {
    const utang = Number(member?.saldoUtangCache || 0);
    setPayMode(nextMode);
    setSelectedItemIds([]);
    setPayCatatanEdited(false);

    if (nextMode === "semua") {
      setSelectedBonToPay(null);
      setPayAmount(utang);
      setPayUangDiterima(utang);
      setPayCatatan("Pembayaran semua nota");
      return;
    }

    const target =
      selectedBonToPay && unpaidNotas.some((u) => u.id === selectedBonToPay.id)
        ? unpaidNotas.find((u) => u.id === selectedBonToPay.id)
        : unpaidNotas[0] || null;
    setSelectedBonToPay(target);

    if (nextMode === "nota") {
      const targetSisa = target ? Math.min(utang, Number(target.sisaBon || 0)) : 0;
      setPayAmount(targetSisa);
      setPayUangDiterima(targetSisa);
      setPayCatatan(buildAutoCatatan("nota", target, []));
    } else {
      setPayAmount(0);
      setPayUangDiterima(0);
      setPayCatatan("");
    }
  };

  const selectNotaInDrawer = (nota: any) => {
    const utang = Number(member?.saldoUtangCache || 0);
    setSelectedBonToPay(nota);
    setSelectedItemIds([]);
    setPayCatatanEdited(false);
    if (payMode === "nota") {
      const targetSisa = Math.min(utang, Number(nota.sisaBon || 0));
      setPayAmount(targetSisa);
      setPayUangDiterima(targetSisa);
      setPayCatatan(buildAutoCatatan("nota", nota, []));
    } else {
      setPayAmount(0);
      setPayUangDiterima(0);
      setPayCatatan("");
    }
  };

  const toggleItemInDrawer = (nota: any, itemId: string) => {
    const idStr = String(itemId);
    if (paidItemIds.has(idStr)) return;
    const nextIds = selectedItemIds.includes(idStr)
      ? selectedItemIds.filter((x) => x !== idStr)
      : [...selectedItemIds, idStr];
    setSelectedItemIds(nextIds);
    const sum = (nota?.items || [])
      .filter((it: any) => nextIds.includes(String(it.id)) && !paidItemIds.has(String(it.id)))
      .reduce((s: number, it: any) => s + Number(it.subtotal || 0), 0);
    setPayAmount(sum);
    setPayUangDiterima(sum);
    if (!payCatatanEdited) {
      setPayCatatan(buildAutoCatatan("item", nota, nextIds));
    }
  };

  const toggleAllItemsInDrawer = (nota: any) => {
    const selectable = (nota?.items || []).filter((it: any) => !paidItemIds.has(String(it.id)));
    const allSelected =
      selectable.length > 0 && selectable.every((it: any) => selectedItemIds.includes(String(it.id)));
    const nextIds = allSelected ? [] : selectable.map((it: any) => String(it.id));
    setSelectedItemIds(nextIds);
    const sum = allSelected
      ? 0
      : selectable.reduce((s: number, it: any) => s + Number(it.subtotal || 0), 0);
    setPayAmount(sum);
    setPayUangDiterima(sum);
    if (!payCatatanEdited) {
      setPayCatatan(buildAutoCatatan("item", nota, nextIds));
    }
  };

  const handlePayDebtSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (payAmount <= 0 || payAmount > payMax) return;
    if (payMode !== "semua" && !selectedBonToPay) return;
    if (payMode === "item" && selectedItemIds.length === 0) return;
    if (payMethod === "TRANSFER" && !payBuktiUrl) {
      setError("Bukti pembayaran wajib diupload untuk metode Transfer / QRIS.");
      return;
    }

    setSubmittingPay(true);
    setError(null);
    setSuccess(null);

    try {
      const payload: Record<string, any> = {
        jumlah: payAmount,
        metode: payMethod,
        uangDiterima: payMethod === "TUNAI" ? payUangDiterima : payAmount,
        catatan: payCatatan.trim() || undefined,
        buktiUrl: payBuktiUrl || undefined,
        mode: payMode,
      };
      if (payMode !== "semua" && selectedBonToPay) {
        if (selectedBonToPay.tipe === "POS") payload.transaksiId = selectedBonToPay.id;
        else payload.mutasiId = selectedBonToPay.id;
      }
      if (payMode === "item") {
        payload.itemIds = selectedItemIds;
      }

      const res = await fetch(`/api/members/${memberId}/payments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal mencatat pembayaran");

      setSuccess(
        `Pembayaran ${formatRupiah(payAmount)} berhasil dicatat (No: ${
          data.result.bukti.nomorBukti
        }).`
      );
      closePayDrawer();
      fetchMember();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setSubmittingPay(false);
    }
  };

  // ─── Download PDF Bon Piutang ──────────────────────────────────────────────
  const handleDownloadPDF = async () => {
    if (!member) return;
    try {
      await generateBonMemberPDF(member, storeInfo);
    } catch (err: any) {
      console.error("Gagal generate PDF:", err);
      setError("Gagal mengunduh dokumen PDF bon: " + (err?.message || "Terjadi kesalahan"));
    }
  };

  // Aksi Pembayaran Bon Spesifik (per nota) -> otomatis mode "nota"
  const handleOpenPayForBon = (bon: any) => {
    const matched = unpaidNotas.find((u) => u.id === bon.id) || bon;
    const bonInfo = notaInfoMap[matched.id];
    const sisaBon = bonInfo ? bonInfo.sisaBon : matched.sisa > 0 ? matched.sisa : matched.total;
    const maxPay = Number(member?.saldoUtangCache || 0);
    const amountToPay = maxPay > 0 ? Math.min(maxPay, sisaBon > 0 ? sisaBon : maxPay) : sisaBon;
    const displayLabel = matched.displayLabel || matched.label || bon.label;
    setPayMode("nota");
    setSelectedBonToPay({ ...matched, displayLabel });
    setSelectedItemIds([]);
    setPayCatatanEdited(false);
    setPayAmount(amountToPay);
    setPayUangDiterima(amountToPay);
    setPayCatatan(`Pembayaran ${displayLabel}`);
    setIsPayOpen(true);
  };

  // Aksi Permintaan Edit Bon (Memerlukan PIN)
  const handleRequestEditBon = (bon: any) => {
    setBonToEdit(bon);
    setIsPinModalOpen(true);
  };

  // Callback setelah PIN Owner terverifikasi
  const handlePinVerifiedForEdit = () => {
    if (!bonToEdit) return;
    setEditMutasiId(bonToEdit.mutasiId || bonToEdit.subEntries?.[0]?.id || bonToEdit.id);
    const d = bonToEdit.dibuatPada instanceof Date ? bonToEdit.dibuatPada : new Date(bonToEdit.dibuatPada);
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    setEditTanggal(`${year}-${month}-${day}`);
    setEditJam(`${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`);
    setEditPengambil(bonToEdit.pengambil || member?.nama || "");
    setEditCatatan(bonToEdit.keterangan || "");
    setEditItems(
      (bonToEdit.items || []).map((it: any) => ({
        nama: it.nama,
        qty: Number(it.qty) || 1,
        satuan: it.satuan || "pcs",
        harga: Number(it.harga) || 0,
        subtotal: Number(it.subtotal) || 0,
      }))
    );
    setIsEditBonOpen(true);
  };

  const handleAddEditItem = () => {
    setEditItems((prev) => [
      ...prev,
      { nama: "", qty: 1, satuan: "pcs", harga: 0, subtotal: 0 },
    ]);
  };

  const handleRemoveEditItem = (index: number) => {
    if (editItems.length === 1) return;
    setEditItems((prev) => prev.filter((_, i) => i !== index));
  };

  const handleEditItemChange = (index: number, field: keyof ManualItemRow, val: any) => {
    setEditItems((prev) => {
      const updated = [...prev];
      const row = { ...updated[index], [field]: val };
      if (field === "qty" || field === "harga") {
        row.subtotal = Number(row.qty || 0) * Number(row.harga || 0);
      }
      updated[index] = row;
      return updated;
    });
  };

  const totalEditBelanja = editItems.reduce((acc, curr) => acc + (curr.subtotal || 0), 0);

  const handleSubmitEditBon = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editPengambil.trim()) {
      setError("Nama pengambil belanja wajib diisi");
      return;
    }

    for (const it of editItems) {
      if (!it.nama.trim()) {
        setError("Nama barang tidak boleh kosong");
        return;
      }
      if (it.qty <= 0) {
        setError("Jumlah (qty) barang harus lebih dari 0");
        return;
      }
    }

    if (totalEditBelanja <= 0) {
      setError("Total belanja bon harus lebih dari Rp 0");
      return;
    }

    setSubmittingEdit(true);
    setError(null);
    setSuccess(null);

    try {
      let editTanggalIso: string | undefined = undefined;
      if (editTanggal) {
        const [yr, mo, dy] = editTanggal.split("-").map(Number);
        const [hr, mn] = (editJam || "00:00").split(":").map(Number);
        editTanggalIso = new Date(
          yr,
          (mo || 1) - 1,
          dy || 1,
          Number.isFinite(hr) ? hr : 0,
          Number.isFinite(mn) ? mn : 0,
          0
        ).toISOString();
      }

      const res = await fetch(`/api/members/${memberId}/manual-kasbon`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mutasiId: editMutasiId,
          tanggal: editTanggalIso,
          pengambil: editPengambil.trim(),
          catatan: editCatatan.trim() || undefined,
          items: editItems.map((it) => ({
            nama: it.nama.trim(),
            qty: Number(it.qty),
            satuan: it.satuan.trim() || "pcs",
            harga: Number(it.harga),
            subtotal: Number(it.subtotal),
          })),
          total: totalEditBelanja,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal memperbarui nota bon");

      setSuccess(`Nota ${bonToEdit?.label || "Bon"} berhasil diperbarui!`);
      setIsEditBonOpen(false);
      setBonToEdit(null);
      fetchMember();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setSubmittingEdit(false);
    }
  };

  if (loading) {
    return <DetailPageSkeleton />;
  }

  if (!member) {
    return (
      <div className="p-8 text-center">
        <p className="text-slate-500">Member tidak ditemukan.</p>
        <button onClick={() => router.push("/member")} className="mt-3 text-blue-600 font-bold">
          Kembali ke Daftar Pelanggan
        </button>
      </div>
    );
  }

  const saldoUtang = Number(member.saldoUtangCache || 0);

  const payKembalian =
    payMethod === "TUNAI" && payUangDiterima >= payAmount ? payUangDiterima - payAmount : 0;

  // Batas bayar: total utang member ("semua"), atau sisa tagihan nota ("nota" / "item").
  const selectedBonSisa =
    payMode !== "semua" && selectedBonToPay
      ? notaInfoMap[selectedBonToPay.id]?.sisaBon ??
        (selectedBonToPay.sisaBon ?? (selectedBonToPay.sisa > 0 ? selectedBonToPay.sisa : selectedBonToPay.total))
      : null;
  const payMax = selectedBonSisa !== null ? Math.min(saldoUtang, selectedBonSisa) : saldoUtang;

  const limitMax = member.batasKasbon > 0 ? member.batasKasbon : 1000000;
  const sisaLimit = Math.max(0, limitMax - saldoUtang);
  const limitUsagePct = Math.min(100, Math.round((saldoUtang / limitMax) * 100));

  const subMemberList: string[] = Array.isArray(member.subMembers) ? member.subMembers : [];
  const visibleList = allKasbonEntries.slice(0, visibleBons);
  const allShown = visibleBons >= allKasbonEntries.length;

  const tabBtn = (id: "KASBON" | "PEMBAYARAN" | "LOG", label: string) => {
    const on = activeTab === id;
    return (
      <button
        key={id}
        type="button"
        role="tab"
        aria-selected={on}
        onClick={() => setActiveTab(id)}
        className={`-mb-px shrink-0 whitespace-nowrap border-b-2 pb-3 text-body transition-colors cursor-pointer ${
          on
            ? "border-slate-900 font-semibold text-slate-900 dark:border-white dark:text-white"
            : "border-transparent text-slate-500 hover:text-slate-800 dark:text-zinc-400 dark:hover:text-zinc-200"
        }`}
      >
        {label}
      </button>
    );
  };

  const inputBase =
    "w-full bg-white dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-xl text-slate-900 dark:text-zinc-100 focus:outline-none";

  return (
    <div className="w-full flex flex-col lg:flex-1 lg:min-h-0 lg:overflow-hidden select-none">
      <datalist id="kasbon-units-suggestion">
        {["pcs", "kg", "bks", "dus", "btl", "ltr", "pak", "renteng", "sak", "tabung", "ikat", "kaleng"].map(
          (u) => (
            <option key={u} value={u} />
          )
        )}
      </datalist>

      {/* ── Header: kembali, nama, aksi ── */}
      <div className="shrink-0">
        <div className="flex items-center gap-3 border-b border-slate-200 pb-4 dark:border-zinc-800">
          <button
            type="button"
            aria-label="Kembali ke daftar pelanggan"
            onClick={() => router.push("/member")}
            className="-ml-1.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-600 transition-colors hover:bg-slate-100 dark:text-zinc-300 dark:hover:bg-zinc-800 cursor-pointer"
          >
            <ChevronLeft className="h-6 w-6" />
          </button>

          <div className="min-w-0 flex-1">
            <h2 className="truncate text-title font-bold tracking-tight text-slate-900 dark:text-zinc-100">
              {member.nama}
            </h2>
            <p className="truncate text-caption text-slate-500 dark:text-zinc-400">
              No. HP: {member.telepon || "-"} · Alamat: {member.alamat || "-"}
            </p>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              disabled={saldoUtang <= 0}
              onClick={() => {
                setPayMode("semua");
                setSelectedBonToPay(null);
                setSelectedItemIds([]);
                setPayCatatanEdited(false);
                setPayCatatan("Pembayaran semua nota");
                setPayAmount(saldoUtang);
                setPayUangDiterima(saldoUtang);
                setIsPayOpen(true);
              }}
              className="h-9 rounded-lg bg-emerald-600 px-4 text-body font-semibold text-white shadow-xs transition-all hover:bg-emerald-700 active:scale-95 disabled:opacity-40 disabled:pointer-events-none cursor-pointer"
              title="Terima pembayaran"
            >
              Bayar
            </button>
            <button
              type="button"
              aria-label="Tambah kasbon"
              title="Tambah kasbon"
              onClick={() => {
                setError(null);
                setIsManualKasbonOpen(true);
              }}
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-red-600 transition-colors hover:bg-slate-50 active:scale-95 dark:border-zinc-700 dark:bg-zinc-900 dark:text-red-400 dark:hover:bg-zinc-800 cursor-pointer"
            >
              <Plus className="h-5 w-5" />
            </button>
            <button
              type="button"
              aria-label="Unduh rincian bon (PDF)"
              title="Unduh rincian bon (PDF)"
              onClick={handleDownloadPDF}
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-blue-600 transition-colors hover:bg-slate-50 active:scale-95 dark:border-zinc-700 dark:bg-zinc-900 dark:text-blue-400 dark:hover:bg-zinc-800 cursor-pointer"
            >
              <FileText className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* ── Ringkasan: total hutang + limit ── */}
        <div className="grid grid-cols-2 gap-x-6 pt-4">
          <div className="min-w-0">
            <p className="text-body text-slate-500 dark:text-zinc-400">Total hutang</p>
            <p className="mt-0.5 whitespace-nowrap text-heading font-bold tabular-nums text-rose-600 dark:text-rose-500">
              {formatRupiah(saldoUtang)}
            </p>
          </div>

          <div className="min-w-0">
            <div className="flex items-center justify-between gap-2">
              <p className="text-body text-slate-500 dark:text-zinc-400">Limit kasbon</p>
              <button
                type="button"
                onClick={() => {
                  setNewLimitKasbon(limitMax);
                  setIsEditLimitOpen(true);
                }}
                className="text-body text-slate-600 underline underline-offset-4 hover:text-slate-900 dark:text-zinc-300 dark:hover:text-white cursor-pointer"
              >
                Ubah
              </button>
            </div>
            <p className="mt-0.5 whitespace-nowrap text-heading font-bold tabular-nums text-slate-900 dark:text-zinc-100">
              {formatRupiah(limitMax)}
            </p>
            <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-zinc-800">
              <div
                className="h-full rounded-full bg-slate-900 transition-all duration-300 dark:bg-white"
                style={{ width: `${limitUsagePct}%` }}
              />
            </div>
            <p className="mt-1.5 text-body text-slate-500 dark:text-zinc-400 tabular-nums">
              Sisa {formatRupiah(sisaLimit)}
            </p>
          </div>
        </div>

        {/* ── Anggota ── */}
        <p className="mt-4 text-body text-slate-500 dark:text-zinc-400">
          Anggota:{" "}
          <span className="font-medium text-slate-900 dark:text-zinc-100">
            {subMemberList.length > 0 ? subMemberList.join(", ") : "-"}
          </span>{" "}
          <button
            type="button"
            onClick={handleOpenManageMembers}
            className="ml-1 text-slate-600 underline underline-offset-4 hover:text-slate-900 dark:text-zinc-300 dark:hover:text-white cursor-pointer"
          >
            {subMemberList.length > 0 ? "Kelola" : "Tambah"}
          </button>
        </p>
      </div>

      {/* ── Tab + header kolom (menempel saat digulir) ── */}
      <div className="sticky top-0 z-20 mt-4 shrink-0 bg-white dark:bg-[#202B3A] lg:static">
        <div className="border-b border-slate-200 dark:border-zinc-800">
          <div role="tablist" className="no-scrollbar flex gap-6 overflow-x-auto">
            {tabBtn("KASBON", "Rincian nota")}
            {tabBtn("PEMBAYARAN", "Pembayaran")}
            {tabBtn("LOG", "Perubahan")}
          </div>
        </div>

        {activeTab === "KASBON" && allKasbonEntries.length > 0 && (
          <div className="flex items-center justify-between gap-3 border-b border-slate-200 py-3 text-caption font-semibold text-slate-500 dark:border-zinc-800 dark:text-zinc-400">
            <button
              type="button"
              onClick={() => {
                setSortOrder((prev) => (prev === "ASC" ? "DESC" : "ASC"));
                setVisibleBons(VISIBLE_STEP);
              }}
              className="inline-flex items-center gap-1 cursor-pointer hover:text-slate-900 dark:hover:text-white"
              title="Ubah urutan tanggal"
            >
              Tanggal · Barang {sortOrder === "ASC" ? "↑" : "↓"}
            </button>
            <span>Total · Status</span>
          </div>
        )}
        {activeTab === "PEMBAYARAN" && (member.kasbonPembayaran || []).length > 0 && (
          <div className="flex items-center justify-between gap-3 border-b border-slate-200 py-3 text-caption font-semibold text-slate-500 dark:border-zinc-800 dark:text-zinc-400">
            <span>Waktu · Metode</span>
            <span>Nominal</span>
          </div>
        )}
      </div>

      {/* Toast Notification Popup di Pojok Kanan Atas */}
      <div className="fixed top-5 right-5 z-[9999] max-w-sm w-full space-y-2.5 pointer-events-none">
        {success && (
          <div className="pointer-events-auto p-4 bg-white/95 dark:bg-zinc-900/95 backdrop-blur-md border border-emerald-200/90 dark:border-emerald-800/60 rounded-2xl shadow-xl flex items-start gap-3 animate-in fade-in slide-in-from-top-3 duration-200">
            <div className="w-8 h-8 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0 mt-0.5 border border-emerald-100 dark:border-emerald-800/40">
              <CheckCircle className="w-4 h-4" />
            </div>
            <div className="flex-1 text-caption">
              <p className="font-bold text-slate-900 dark:text-zinc-100 mb-0.5">Berhasil!</p>
              <p className="text-slate-600 dark:text-zinc-300 leading-relaxed font-medium">{success}</p>
            </div>
            <button
              onClick={() => setSuccess(null)}
              className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-zinc-200 rounded-lg hover:bg-slate-100 dark:hover:bg-zinc-800 transition-colors shrink-0"
              title="Tutup"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {error && (
          <div className="pointer-events-auto p-4 bg-white/95 dark:bg-zinc-900/95 backdrop-blur-md border border-rose-200/90 dark:border-rose-800/60 rounded-2xl shadow-xl flex items-start gap-3 animate-in fade-in slide-in-from-top-3 duration-200">
            <div className="w-8 h-8 rounded-xl bg-rose-50 dark:bg-rose-950/50 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0 mt-0.5 border border-rose-100 dark:border-rose-800/40">
              <AlertCircle className="w-4 h-4" />
            </div>
            <div className="flex-1 text-caption">
              <p className="font-bold text-slate-900 dark:text-zinc-100 mb-0.5">Terjadi Kendala</p>
              <p className="text-slate-600 dark:text-zinc-300 leading-relaxed font-medium">{error}</p>
            </div>
            <button
              onClick={() => setError(null)}
              className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-zinc-200 rounded-lg hover:bg-slate-100 dark:hover:bg-zinc-800 transition-colors shrink-0"
              title="Tutup"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>

      {/* ── Isi tab (pb-28 di mobile agar tidak tertutup bottom nav) ── */}
      <div className="flex flex-col pb-28 lg:flex-1 lg:min-h-0 lg:overflow-hidden lg:pb-0">
        {/* TAB: Rincian nota */}
        {activeTab === "KASBON" && (
          <div className="lg:flex-1 lg:min-h-0 lg:overflow-y-auto">
            {allKasbonEntries.length === 0 ? (
              <div className="py-12 text-center text-slate-400">
                <Receipt className="mx-auto mb-2 h-8 w-8 text-slate-300" />
                <p className="text-caption font-semibold">Belum ada transaksi kasbon yang tercatat.</p>
                <p className="mt-1 text-caption text-slate-400">
                  Catat kasbon dari Kasir (POS) atau tekan tombol + di atas.
                </p>
              </div>
            ) : (
              <>
                <ul>
                  {visibleList.map((bon: any) => {
                    const isExpanded = !!expandedBonIds[bon.id];
                    const totalBarang = Array.isArray(bon.items) ? bon.items.length : 0;
                    const groupInfo = bonPaymentInfoMap[bon.id];
                    const groupStatus: PayStatus = groupInfo?.status || "BELUM_LUNAS";
                    const subs: any[] = bon.subEntries || [bon];

                    return (
                      <li
                        key={bon.id}
                        className={`border-b border-slate-100 dark:border-zinc-800 ${
                          isExpanded ? "rounded-xl bg-slate-50 px-3 dark:bg-white/[0.04]" : ""
                        }`}
                      >
                        {/* Baris ringkas */}
                        <div className="flex items-start justify-between gap-4 py-4">
                          <div className="min-w-0">
                            <p className="text-body-lg text-slate-500 dark:text-zinc-400">
                              <span className="font-semibold text-slate-900 dark:text-zinc-100">
                                {formatDayDate(bon.dibuatPada)}
                              </span>
                              {" · "}
                              {totalBarang} barang
                            </p>
                            <button
                              type="button"
                              aria-expanded={isExpanded}
                              onClick={() => toggleExpandBon(bon.id)}
                              className="mt-1.5 inline-flex items-center gap-1 text-body font-medium text-blue-600 transition-colors hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300 cursor-pointer"
                            >
                              <span>{isExpanded ? "Tutup" : "Detail"}</span>
                              <ChevronDown
                                className={`h-4 w-4 transition-transform duration-200 ${
                                  isExpanded ? "rotate-180" : ""
                                }`}
                              />
                            </button>
                          </div>

                          <div className="flex shrink-0 flex-col items-end gap-1.5">
                            <span className="whitespace-nowrap text-body-lg font-semibold tabular-nums text-slate-900 dark:text-zinc-100">
                              {formatRupiah(bon.sisa > 0 ? bon.sisa : bon.total)}
                            </span>
                            <StatusPill status={groupStatus} />
                            {groupStatus === "CICIL" && groupInfo && (
                              <span className="text-caption tabular-nums text-amber-600 dark:text-amber-400">
                                Sisa {formatRupiah(groupInfo.sisaBon)}
                              </span>
                            )}
                          </div>
                        </div>

                        {/* Detail: satu kartu per nota */}
                        {isExpanded && (
                          <motion.div
                            initial={{ opacity: 0, y: -6 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
                            className="space-y-3 pb-4"
                          >
                            {subs.map((sub: any, sIdx: number) => {
                              const info = bonPaymentInfoMap[sub.id];
                              const subStatus: PayStatus = info?.status || "BELUM_LUNAS";
                              const subDate = new Date(sub.dibuatPada);
                              const subTerbayar = (Number(sub.bayarDp) || 0) + (info?.terbayar || 0);
                              const subSisa = info ? info.sisaBon : sub.sisa;
                              const payRows = info?.payments || [];
                              const isManual = sub.tipe === "MANUAL";

                              return (
                                <div
                                  key={sub.id || sIdx}
                                  className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-zinc-800 dark:bg-[#182333] sm:p-5"
                                >
                                  {/* Judul nota + status */}
                                  <h4 className="text-center text-title font-bold text-slate-900 dark:text-zinc-100">
                                    Nota {sIdx + 1}
                                  </h4>
                                  <div className="mt-3 flex items-center justify-end gap-2 text-body text-slate-500 dark:text-zinc-400">
                                    <span>Status :</span>
                                    <StatusPill status={subStatus} />
                                  </div>
                                  <div className="mt-3 border-t border-slate-200 dark:border-zinc-800" />

                                  {/* Tanggal, pengambilan, pengambil, kasir */}
                                  <div className="mt-4 space-y-1.5">
                                    <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                                      <span className="text-body-lg font-semibold text-slate-900 dark:text-zinc-100">
                                        {formatLongDate(subDate)}
                                      </span>
                                      <span className="text-body text-slate-500 dark:text-zinc-400 tabular-nums">
                                        Pengambilan {sIdx + 1} · {formatJam(subDate)} WIB
                                      </span>
                                    </div>
                                    <div className="flex flex-wrap items-baseline justify-between gap-x-3 text-body text-slate-500 dark:text-zinc-400">
                                      <span>
                                        Diambil oleh:{" "}
                                        <strong className="font-semibold text-slate-900 dark:text-zinc-100">
                                          {sub.pengambil}
                                        </strong>
                                      </span>
                                      <span>
                                        Kasir:{" "}
                                        <strong className="font-semibold text-slate-900 dark:text-zinc-100">
                                          {sub.kasir}
                                        </strong>
                                      </span>
                                    </div>
                                    {sub.dikoreksiOleh && (
                                      <p className="text-caption text-amber-700 dark:text-amber-300">
                                        Dikoreksi oleh :{" "}
                                        <strong className="font-semibold">{sub.dikoreksiOleh}</strong>
                                      </p>
                                    )}
                                  </div>

                                  {/* Tabel barang */}
                                  <div className="mt-4 overflow-x-auto">
                                    <table className="w-full text-body">
                                      <thead>
                                        <tr className="border-b border-slate-200 text-caption text-slate-500 dark:border-zinc-800 dark:text-zinc-400">
                                          <th className="py-2 pr-3 text-left font-medium">Nama Barang</th>
                                          <th className="px-3 py-2 text-right font-medium">Qty</th>
                                          <th className="px-3 py-2 text-right font-medium whitespace-nowrap">
                                            Harga satuan
                                          </th>
                                          <th className="py-2 pl-3 text-right font-medium">Subtotal</th>
                                        </tr>
                                      </thead>
                                      <tbody className="divide-y divide-slate-100 dark:divide-zinc-800">
                                        {sub.items && sub.items.length > 0 ? (
                                          sub.items.map((it: any, iIdx: number) => (
                                            <tr key={it.id || iIdx}>
                                              <td className="py-3 pr-3 text-slate-900 dark:text-zinc-100">
                                                {it.nama}
                                              </td>
                                              <td className="whitespace-nowrap px-3 py-3 text-right tabular-nums text-slate-500 dark:text-zinc-400">
                                                {formatDecimal(it.qty)} {it.satuan}
                                              </td>
                                              <td className="whitespace-nowrap px-3 py-3 text-right tabular-nums text-slate-500 dark:text-zinc-400">
                                                {formatRupiah(it.harga)}
                                              </td>
                                              <td className="whitespace-nowrap py-3 pl-3 text-right font-semibold tabular-nums text-slate-900 dark:text-zinc-100">
                                                {formatRupiah(it.subtotal)}
                                              </td>
                                            </tr>
                                          ))
                                        ) : (
                                          <tr>
                                            <td colSpan={4} className="py-3 italic text-slate-400">
                                              - Tidak ada rincian item
                                            </td>
                                          </tr>
                                        )}
                                      </tbody>
                                    </table>
                                  </div>

                                  {sub.keterangan && (
                                    <p className="mt-2 text-caption italic text-slate-500 dark:text-zinc-400">
                                      Catatan: &quot;{sub.keterangan}&quot;
                                    </p>
                                  )}

                                  {/* Pembayaran */}
                                  <h5 className="mt-6 text-body-lg font-bold text-slate-900 dark:text-zinc-100">
                                    Pembayaran
                                  </h5>
                                  <div className="mt-2 divide-y divide-slate-100 border-y border-slate-100 dark:divide-zinc-800 dark:border-zinc-800">
                                    {payRows.length === 0 ? (
                                      <p className="py-3 text-body text-slate-400 dark:text-zinc-500">
                                        Belum ada pembayaran
                                      </p>
                                    ) : (
                                      payRows.map((r, rIdx) => (
                                        <div
                                          key={rIdx}
                                          className="flex items-center justify-between gap-3 py-3 text-body"
                                        >
                                          <span className="min-w-0 text-slate-900 dark:text-zinc-100">
                                            {r.tanggal ? formatDayDate(r.tanggal) : "Penyesuaian saldo"}
                                            {r.tanggal && (
                                              <span className="text-slate-400 dark:text-zinc-500">
                                                {" · "}
                                                {metodeLabel(r.metode)}
                                              </span>
                                            )}
                                          </span>
                                          <span className="shrink-0 font-semibold tabular-nums text-emerald-600 dark:text-emerald-400">
                                            {formatRupiah(r.jumlah)}
                                          </span>
                                        </div>
                                      ))
                                    )}
                                  </div>

                                  {/* Ringkasan */}
                                  <div className="mt-4 space-y-2 text-body">
                                    <div className="flex justify-between text-slate-500 dark:text-zinc-400">
                                      <span>Subtotal</span>
                                      <span className="tabular-nums text-slate-900 dark:text-zinc-100">
                                        {formatRupiah(sub.subtotal)}
                                      </span>
                                    </div>
                                    <div className="flex justify-between text-slate-500 dark:text-zinc-400">
                                      <span>Total bon</span>
                                      <span className="font-bold tabular-nums text-slate-900 dark:text-zinc-100">
                                        {formatRupiah(sub.total)}
                                      </span>
                                    </div>
                                    <div className="flex justify-between text-emerald-600 dark:text-emerald-400">
                                      <span>Sudah dibayar</span>
                                      <span className="tabular-nums">{formatRupiah(subTerbayar)}</span>
                                    </div>
                                    <div
                                      className={`flex justify-between border-t border-slate-200 pt-3 font-semibold dark:border-zinc-800 ${
                                        subSisa <= 0
                                          ? "text-emerald-600 dark:text-emerald-400"
                                          : "text-rose-600 dark:text-rose-500"
                                      }`}
                                    >
                                      <span>Sisa tagihan</span>
                                      <span className="tabular-nums">{formatRupiah(subSisa)}</span>
                                    </div>
                                  </div>

                                  {/* Aksi nota */}
                                  <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-body">
                                    {isManual ? (
                                      <button
                                        type="button"
                                        onClick={() => handleRequestEditBon(sub)}
                                        className="inline-flex items-center gap-1.5 text-slate-600 underline underline-offset-4 hover:text-slate-900 dark:text-zinc-300 dark:hover:text-white cursor-pointer"
                                      >
                                        <Lock className="h-4 w-4 text-amber-500" />
                                        <span>Edit bon (PIN owner)</span>
                                      </button>
                                    ) : (
                                      <span className="text-slate-500 dark:text-zinc-400">
                                        Transaksi POS Kasir
                                      </span>
                                    )}

                                    <button
                                      type="button"
                                      disabled={saldoUtang <= 0 || subSisa <= 0}
                                      onClick={() =>
                                        handleOpenPayForBon({
                                          ...sub,
                                          label: `${formatDayDate(bon.dibuatPada)} · Nota ${sIdx + 1}`,
                                        })
                                      }
                                      className="font-semibold text-emerald-600 underline underline-offset-4 hover:text-emerald-700 disabled:no-underline disabled:opacity-40 dark:text-emerald-400 cursor-pointer disabled:cursor-not-allowed"
                                    >
                                      Bayar bon ini
                                    </button>
                                  </div>
                                </div>
                              );
                            })}
                          </motion.div>
                        )}
                      </li>
                    );
                  })}
                </ul>

                {allShown ? (
                  <p className="py-8 text-center text-body text-slate-400 dark:text-zinc-500">
                    Semua {allKasbonEntries.length} bon sudah ditampilkan
                  </p>
                ) : (
                  <div ref={sentinelRef} className="py-8 text-center text-body text-slate-400 dark:text-zinc-500">
                    Memuat bon lainnya…
                  </div>
                )}
              </>
            )}
          </div>
        )}

        {/* TAB: Pembayaran */}
        {activeTab === "PEMBAYARAN" && (
          <div className="flex flex-col lg:flex-1 lg:min-h-0 lg:overflow-hidden">
            <div className="lg:flex-1 lg:min-h-0 lg:overflow-y-auto">
              {(member.kasbonPembayaran || []).length === 0 ? (
                <p className="py-12 text-center text-body text-slate-400">
                  Belum ada riwayat pembayaran utang.
                </p>
              ) : (
                <ul className="divide-y divide-slate-100 dark:divide-zinc-800">
                  {(member.kasbonPembayaran || [])
                    .slice((payPage - 1) * payPageSize, payPage * payPageSize)
                    .map((p: any) => (
                      <li key={p.id} className="flex items-start justify-between gap-4 py-4">
                        <div className="min-w-0">
                          <p className="text-body-lg font-semibold text-slate-900 dark:text-zinc-100">
                            {formatDateTime(p.dibuatPada)}
                          </p>
                          <p className="mt-0.5 text-body text-slate-500 dark:text-zinc-400">
                            {metodeLabel(p.metode)} · Kasir {p.kasir?.nama || "Kasir"}
                          </p>
                          <p className="mt-0.5 font-mono text-caption text-slate-400 dark:text-zinc-500">
                            {p.nomorBukti}
                          </p>
                          {p.catatan && (
                            <p
                              className="mt-1 line-clamp-2 text-caption italic text-slate-500 dark:text-zinc-400"
                              title={p.catatan}
                            >
                              {p.catatan}
                            </p>
                          )}
                          {p.buktiUrl && (
                            <button
                              type="button"
                              onClick={() => setPreviewBuktiUrl(p.buktiUrl)}
                              className="mt-1.5 inline-flex items-center gap-1 text-body font-medium text-blue-600 hover:text-blue-700 dark:text-blue-400 cursor-pointer"
                            >
                              <ImageIcon className="h-4 w-4" />
                              <span>Lihat bukti</span>
                            </button>
                          )}
                        </div>
                        <span className="shrink-0 whitespace-nowrap text-body-lg font-semibold tabular-nums text-emerald-600 dark:text-emerald-400">
                          {formatRupiah(p.jumlah)}
                        </span>
                      </li>
                    ))}
                </ul>
              )}
            </div>
            {(member.kasbonPembayaran || []).length > 0 && (
              <div className="shrink-0">
                <Pagination
                  currentPage={payPage}
                  totalItems={(member.kasbonPembayaran || []).length}
                  pageSize={payPageSize}
                  onPageChange={setPayPage}
                  onPageSizeChange={setPayPageSize}
                />
              </div>
            )}
          </div>
        )}

        {/* TAB: Perubahan */}
        {activeTab === "LOG" && (
          <div className="flex flex-col lg:flex-1 lg:min-h-0 lg:overflow-hidden">
            <div className="lg:flex-1 lg:min-h-0 lg:overflow-y-auto">
              {loadingLog ? (
                <div className="flex items-center justify-center py-16 text-slate-400 dark:text-zinc-500">
                  <div className="animate-spin w-5 h-5 border-2 border-current border-t-transparent rounded-full mr-2" />
                  <span className="text-body">Memuat riwayat...</span>
                </div>
              ) : activityLogs.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-16 gap-3 text-slate-400 dark:text-zinc-500">
                  <History className="w-10 h-10 opacity-30" />
                  <p className="text-body">Belum ada riwayat perubahan tercatat.</p>
                </div>
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-zinc-800">
                  {activityLogs.map((log) => {
                    const aksiLabel: Record<string, string> = {
                      TAMBAH_KASBON_MANUAL: "Tambah Kasbon",
                      EDIT_KASBON_MANUAL: "Edit Kasbon",
                      HAPUS_KASBON: "Hapus Kasbon",
                      BAYAR_KASBON: "Pembayaran Utang",
                      BUAT_MEMBER: "Buat Pelanggan",
                      UBAH_MEMBER: "Edit Data Pelanggan",
                      NONAKTIFKAN_MEMBER: "Nonaktifkan Pelanggan",
                      HAPUS_MEMBER: "Hapus Pelanggan",
                      UPDATE_LIMIT_KASBON: "Ubah Limit Kasbon",
                      KOREKSI_KASBON: "Koreksi Saldo Kasbon",
                      REKONSILIASI_KASBON_SELISIH: "Rekonsiliasi Kasbon",
                    };
                    const label = aksiLabel[log.aksi] || log.aksi.replace(/_/g, " ");
                    const waktu = new Date(log.dibuatPada);
                    const waktuStr =
                      waktu.toLocaleDateString("id-ID", {
                        weekday: "short",
                        day: "numeric",
                        month: "short",
                        year: "numeric",
                      }) +
                      ", " +
                      waktu.toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" });

                    const isDestructive = ["HAPUS_KASBON", "HAPUS_MEMBER", "NONAKTIFKAN_MEMBER"].includes(log.aksi);
                    const isCreate = ["TAMBAH_KASBON_MANUAL", "BUAT_MEMBER", "BAYAR_KASBON"].includes(log.aksi);

                    return (
                      <div key={log.id} className="px-1 py-3.5 flex items-start gap-3">
                        <div
                          className={`mt-0.5 w-7 h-7 rounded-full flex items-center justify-center shrink-0 ${
                            isDestructive
                              ? "bg-rose-50 dark:bg-rose-950/30 text-rose-500"
                              : isCreate
                              ? "bg-emerald-50 dark:bg-emerald-950/30 text-emerald-600"
                              : "bg-slate-100 dark:bg-zinc-800 text-slate-500 dark:text-zinc-400"
                          }`}
                        >
                          <History className="w-3.5 h-3.5" />
                        </div>

                        <div className="flex-1 min-w-0">
                          <div className="flex items-start justify-between gap-2">
                            <span
                              className={`text-caption font-semibold ${
                                isDestructive
                                  ? "text-rose-600 dark:text-rose-400"
                                  : isCreate
                                  ? "text-emerald-700 dark:text-emerald-400"
                                  : "text-slate-800 dark:text-zinc-200"
                              }`}
                            >
                              {label}
                            </span>
                            <span className="text-caption text-slate-400 dark:text-zinc-500 whitespace-nowrap shrink-0">
                              {waktuStr}
                            </span>
                          </div>

                          <p className="text-caption text-slate-500 dark:text-zinc-400 mt-0.5 flex items-center gap-1">
                            <UserIcon className="w-3 h-3" />
                            <span>{log.user?.nama || "Sistem"}</span>
                            {log.role && (
                              <span className="ml-1 px-1.5 py-px rounded bg-slate-100 dark:bg-zinc-800 text-slate-500 dark:text-zinc-400 text-micro font-medium">
                                {log.role}
                              </span>
                            )}
                          </p>

                          {log.sesudahJson &&
                            typeof log.sesudahJson === "object" &&
                            Object.keys(log.sesudahJson).length > 0 && (
                              <div className="mt-1.5 p-2 rounded-lg bg-slate-50 dark:bg-zinc-800/60 text-caption text-slate-600 dark:text-zinc-300 space-y-0.5">
                                {Object.entries(log.sesudahJson as Record<string, unknown>).map(([k, v]) => {
                                  const before =
                                    log.sebelumJson && typeof log.sebelumJson === "object"
                                      ? (log.sebelumJson as Record<string, unknown>)[k]
                                      : undefined;
                                  const changed = before !== undefined && before !== v;
                                  return (
                                    <div key={k} className="flex items-start gap-1.5">
                                      <span className="text-slate-400 dark:text-zinc-500 font-medium min-w-[80px]">
                                        {k}:
                                      </span>
                                      {changed ? (
                                        <span>
                                          <span className="line-through text-slate-400 dark:text-zinc-500">
                                            {String(before)}
                                          </span>
                                          {" → "}
                                          <span className="font-medium text-slate-800 dark:text-zinc-200">
                                            {String(v)}
                                          </span>
                                        </span>
                                      ) : (
                                        <span className="font-medium">{String(v)}</span>
                                      )}
                                    </div>
                                  );
                                })}
                              </div>
                            )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {activityLogsTotal > activityLogPageSize && (
              <div className="shrink-0">
                <Pagination
                  currentPage={activityLogPage}
                  totalItems={activityLogsTotal}
                  pageSize={activityLogPageSize}
                  onPageChange={(p) => setActivityLogPage(p)}
                  onPageSizeChange={() => {}}
                />
              </div>
            )}
          </div>
        )}
      </div>

      <Portal>
      {/* SLIDE DRAWER BAYAR UTANG */}
      {isPayOpen && (
        <div
          className="fixed inset-0 z-[100] bg-black/40 backdrop-blur-xs flex justify-end drawer-backdrop"
          onClick={closePayDrawer}
        >
          <div
            className="bg-white dark:bg-zinc-900 h-full w-full max-w-md shadow-2xl border-l border-slate-200 dark:border-zinc-800 flex flex-col font-sans drawer-panel"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header Drawer */}
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 dark:border-zinc-800 shrink-0">
              <div>
                <h3 className="font-bold text-body-lg text-slate-900 dark:text-zinc-100">
                  Terima Pembayaran
                </h3>
                <p className="text-caption text-slate-500 mt-0.5">
                  <span className="font-medium text-slate-700 dark:text-zinc-300">{member.nama}</span>
                  {" · "}
                  <span>
                    Total Utang: <strong className="text-rose-600">{formatRupiah(saldoUtang)}</strong>
                  </span>
                </p>
              </div>
              <button
                type="button"
                onClick={closePayDrawer}
                className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handlePayDebtSubmit} className="flex-1 flex flex-col min-h-0">
              <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
                {/* 3 Mode Pembayaran */}
                <div>
                  <label className="text-caption font-medium text-slate-500 block mb-1.5">
                    Mode pembayaran
                  </label>
                  <div className="grid grid-cols-3 gap-1 bg-slate-100 dark:bg-zinc-800 p-1 rounded-xl">
                    {(
                      [
                        { id: "semua", label: "Bayar semua" },
                        { id: "nota", label: "Per nota" },
                        { id: "item", label: "Pilih item" },
                      ] as const
                    ).map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => switchPayMode(m.id)}
                        className={`h-8 rounded-lg text-caption font-semibold transition-all cursor-pointer ${
                          payMode === m.id
                            ? "bg-white dark:bg-zinc-900 text-slate-900 dark:text-zinc-100 shadow-xs"
                            : "text-slate-500 dark:text-zinc-400 hover:text-slate-800 dark:hover:text-zinc-200"
                        }`}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Panel Mode 1: Bayar Semua */}
                {payMode === "semua" && (
                  <div className="rounded-xl bg-slate-50/90 dark:bg-zinc-800/70 border border-slate-200/80 dark:border-zinc-700 p-3 space-y-1 text-caption">
                    <div className="flex items-center justify-between">
                      <span className="text-slate-500 dark:text-zinc-400">
                        Nota belum lunas
                      </span>
                      <span className="font-semibold text-slate-900 dark:text-zinc-100 tabular-nums">
                        {unpaidNotas.length} nota
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-slate-500 dark:text-zinc-400">
                        Total sisa utang
                      </span>
                      <span className="font-bold text-rose-600 dark:text-rose-400 tabular-nums">
                        {formatRupiah(saldoUtang)}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-400 dark:text-zinc-500 pt-1">
                      Dialokasikan otomatis mulai dari nota tertua (FIFO).
                    </p>
                  </div>
                )}

                {/* Panel Pilih Nota (Mode Per Nota & Mode Pilih Item) */}
                {(payMode === "nota" || payMode === "item") && (
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <label className="text-caption font-medium text-slate-500">
                        Pilih nota belum lunas
                      </label>
                      <span className="text-caption text-slate-400 tabular-nums">
                        {unpaidNotas.length} nota
                      </span>
                    </div>
                    {unpaidNotas.length === 0 ? (
                      <div className="rounded-xl border border-slate-200 dark:border-zinc-700 p-3 text-caption text-slate-400 text-center">
                        Tidak ada nota yang belum lunas.
                      </div>
                    ) : (
                      <div className="max-h-44 overflow-y-auto space-y-1.5 pr-0.5">
                        {unpaidNotas.map((nota) => {
                          const isSelected = selectedBonToPay?.id === nota.id;
                          return (
                            <button
                              key={nota.id}
                              type="button"
                              onClick={() => selectNotaInDrawer(nota)}
                              className={`w-full text-left rounded-xl border p-2.5 transition-colors cursor-pointer ${
                                isSelected
                                  ? "border-emerald-500 bg-emerald-50/70 dark:bg-emerald-950/30 dark:border-emerald-700"
                                  : "border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-800/60 hover:bg-slate-50 dark:hover:bg-zinc-800"
                              }`}
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-caption font-semibold text-slate-800 dark:text-zinc-100 truncate">
                                  {nota.dateStr} · {nota.notaTitle}
                                </span>
                                <span className="text-caption font-bold text-rose-600 dark:text-rose-400 tabular-nums shrink-0">
                                  {formatRupiah(nota.sisaBon)}
                                </span>
                              </div>
                              <div className="flex items-center justify-between gap-2 mt-1">
                                <span className="text-[11px] text-slate-400 truncate">
                                  {nota.label}
                                </span>
                                <span
                                  className={`px-1.5 py-0.5 rounded text-[10px] font-semibold ${
                                    nota.status === "CICIL"
                                      ? "bg-amber-100 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300"
                                      : "bg-rose-100 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300"
                                  }`}
                                >
                                  {nota.status === "CICIL" ? "Cicilan" : "Belum Lunas"}
                                </span>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}

                {/* Panel Pilih Item (Mode Item) */}
                {payMode === "item" && selectedBonToPay && (() => {
                  const items: any[] = selectedBonToPay.items || [];
                  const selectable = items.filter((it) => !paidItemIds.has(String(it.id)));
                  const allChecked =
                    selectable.length > 0 &&
                    selectable.every((it) => selectedItemIds.includes(String(it.id)));
                  return (
                    <div className="space-y-2 rounded-xl border border-slate-200 dark:border-zinc-700 bg-slate-50/60 dark:bg-zinc-800/40 p-3">
                      <div className="flex items-center justify-between pb-2 border-b border-slate-200/80 dark:border-zinc-700">
                        <label className="flex items-center gap-2 text-caption font-semibold text-slate-700 dark:text-zinc-200 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={allChecked}
                            disabled={selectable.length === 0}
                            onChange={() => toggleAllItemsInDrawer(selectedBonToPay)}
                            className="h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                          />
                          <span>Pilih semua</span>
                        </label>
                        <span className="text-[11px] text-slate-500 tabular-nums">
                          {selectedItemIds.length}/{selectable.length} dipilih
                        </span>
                      </div>
                      <div className="max-h-44 overflow-y-auto space-y-1.5 pr-0.5">
                        {items.map((it) => {
                          const idStr = String(it.id);
                          const isPaid = paidItemIds.has(idStr);
                          const checked = selectedItemIds.includes(idStr);
                          return (
                            <label
                              key={idStr}
                              className={`flex items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-caption ${
                                isPaid
                                  ? "opacity-50 cursor-not-allowed text-slate-400 dark:text-zinc-500"
                                  : "cursor-pointer hover:bg-white dark:hover:bg-zinc-800 text-slate-800 dark:text-zinc-200"
                              }`}
                            >
                              <span className="flex items-center gap-2 min-w-0">
                                <input
                                  type="checkbox"
                                  checked={isPaid || checked}
                                  disabled={isPaid}
                                  onChange={() => toggleItemInDrawer(selectedBonToPay, idStr)}
                                  className="h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500 shrink-0"
                                />
                                <span className={`truncate ${isPaid ? "line-through" : ""}`}>
                                  {it.nama}{" "}
                                  <span className="text-[11px] text-slate-400">
                                    ({it.qty} {it.satuan})
                                  </span>
                                </span>
                              </span>
                              <span className="font-semibold tabular-nums shrink-0">
                                {isPaid ? "Lunas" : formatRupiah(it.subtotal)}
                              </span>
                            </label>
                          );
                        })}
                      </div>
                      {selectedItemIds.length === 0 && (
                        <p className="text-[11px] text-amber-600 dark:text-amber-400">
                          Pilih minimal 1 item untuk dibayar.
                        </p>
                      )}
                    </div>
                  );
                })()}

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="text-caption font-medium text-slate-500">Jumlah bayar</label>
                    <span className="text-caption text-slate-400">
                      {payMode === "nota" ? "Bisa dicicil" : "Otomatis terkunci"}
                    </span>
                  </div>
                  <div className="relative">
                    <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-caption font-semibold text-slate-400">
                      Rp
                    </span>
                    <input
                      type="text"
                      inputMode="numeric"
                      required
                      readOnly={payMode !== "nota"}
                      value={payAmount ? payAmount.toLocaleString("id-ID") : ""}
                      onChange={(e) => {
                        if (payMode !== "nota") return;
                        const digits = e.target.value.replace(/\D/g, "");
                        const val = digits ? parseInt(digits, 10) : 0;
                        setPayAmount(val);
                        setPayUangDiterima(val);
                      }}
                      placeholder="0"
                      className={`${inputBase} pl-10 pr-3.5 h-10 text-body font-bold text-right tabular-nums focus:border-emerald-500 ${
                        payMode !== "nota" ? "bg-slate-50 dark:bg-zinc-800/60 text-slate-700 dark:text-zinc-300 cursor-not-allowed" : ""
                      }`}
                    />
                  </div>

                  {/* Tombol cepat Cicilan / Lunas (hanya mode Per Nota) */}
                  {payMode === "nota" && (() => {
                    const presets = [
                      { label: "25%", amount: Math.max(1000, Math.round((payMax * 0.25) / 500) * 500) },
                      { label: "50%", amount: Math.max(1000, Math.round((payMax * 0.5) / 500) * 500) },
                      { label: "Lunas", amount: payMax },
                    ].filter(
                      (p, i, arr) =>
                        p.amount > 0 &&
                        p.amount <= payMax &&
                        arr.findIndex((x) => x.amount === p.amount) === i
                    );

                    return (
                      <div className="flex flex-wrap gap-1.5 mt-2">
                        {presets.map((p) => {
                          const isSelected = payAmount === p.amount;
                          return (
                            <button
                              key={p.label}
                              type="button"
                              onClick={() => {
                                setPayAmount(p.amount);
                                setPayUangDiterima(p.amount);
                              }}
                              className={`px-2.5 py-1 rounded-lg text-caption font-medium border transition-colors cursor-pointer tabular-nums ${
                                isSelected
                                  ? "bg-emerald-50 text-emerald-700 border-emerald-200 font-semibold dark:bg-emerald-950/40 dark:text-emerald-400 dark:border-emerald-800/60"
                                  : "bg-slate-50/70 dark:bg-zinc-800 text-slate-600 dark:text-zinc-300 border-slate-200/80 dark:border-zinc-700 hover:bg-slate-100 dark:hover:bg-zinc-700"
                              }`}
                            >
                              {p.label} · {formatRupiah(p.amount)}
                            </button>
                          );
                        })}
                      </div>
                    );
                  })()}

                  {payAmount > payMax && (
                    <p className="text-caption font-medium text-rose-600 mt-1.5">
                      {payMode !== "semua"
                        ? `Nominal melebihi sisa tagihan nota (${formatRupiah(payMax)})`
                        : `Nominal melebihi total utang (${formatRupiah(payMax)})`}
                    </p>
                  )}
                </div>

                <div>
                  <label className="text-caption font-medium text-slate-500 block mb-1.5">
                    Metode pembayaran
                  </label>
                  <div className="grid grid-cols-2 gap-1 bg-slate-100 dark:bg-zinc-800 p-1 rounded-xl">
                    <button
                      type="button"
                      onClick={() => setPayMethod("TUNAI")}
                      className={`h-8 rounded-lg text-caption font-semibold transition-all cursor-pointer ${
                        payMethod === "TUNAI"
                          ? "bg-white dark:bg-zinc-900 text-slate-900 dark:text-zinc-100 shadow-xs"
                          : "text-slate-500 dark:text-zinc-400 hover:text-slate-800"
                      }`}
                    >
                      Tunai
                    </button>
                    <button
                      type="button"
                      onClick={() => setPayMethod("TRANSFER")}
                      className={`h-8 rounded-lg text-caption font-semibold transition-all cursor-pointer ${
                        payMethod === "TRANSFER"
                          ? "bg-white dark:bg-zinc-900 text-slate-900 dark:text-zinc-100 shadow-xs"
                          : "text-slate-500 dark:text-zinc-400 hover:text-slate-800"
                      }`}
                    >
                      Transfer / QRIS
                    </button>
                  </div>
                </div>

                {payMethod === "TUNAI" && (
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="text-caption font-medium text-slate-500">Uang diterima</label>
                      <span className="text-caption text-slate-400">
                        Kembalian:{" "}
                        <strong className="text-emerald-600">{formatRupiah(payKembalian)}</strong>
                      </span>
                    </div>
                    <div className="relative">
                      <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-caption font-semibold text-slate-400">
                        Rp
                      </span>
                      <input
                        type="text"
                        inputMode="numeric"
                        required
                        value={payUangDiterima ? payUangDiterima.toLocaleString("id-ID") : ""}
                        onChange={(e) => {
                          const digits = e.target.value.replace(/\D/g, "");
                          setPayUangDiterima(digits ? parseInt(digits, 10) : 0);
                        }}
                        placeholder="0"
                        className={`${inputBase} pl-10 pr-3.5 h-10 text-body font-bold text-right focus:border-emerald-500`}
                      />
                    </div>
                  </div>
                )}

                {payMethod === "TRANSFER" && (
                  <div className="p-4 rounded-2xl bg-slate-50/90 dark:bg-zinc-800/60 border border-slate-200/80 dark:border-zinc-700 text-center space-y-3">
                    <div className="inline-flex p-1 rounded-xl bg-slate-200/70 dark:bg-zinc-900">
                      {(["DINAMIS", "STATIS"] as const).map((mode) => (
                        <button
                          key={mode}
                          type="button"
                          onClick={() => setQrisMode(mode)}
                          className={`px-3 py-1 rounded-lg text-caption font-bold transition-all cursor-pointer ${
                            qrisMode === mode
                              ? "bg-white dark:bg-zinc-800 text-slate-900 dark:text-zinc-100 shadow-xs"
                              : "text-slate-500 hover:text-slate-800 dark:hover:text-zinc-200"
                          }`}
                        >
                          {mode === "DINAMIS" ? "QRIS Dinamis" : "QRIS Statis"}
                        </button>
                      ))}
                    </div>

                    {(() => {
                      const hasStaticImg = Boolean(storeInfo?.qrisStaticImage);
                      const hasValidPayload = isValidQrisPayload(storeInfo?.qrisPayload);
                      const activeImg =
                        qrisMode === "DINAMIS"
                          ? hasValidPayload
                            ? qrisDataUrl
                            : null
                          : hasValidPayload
                          ? qrisDataUrl
                          : hasStaticImg
                          ? storeInfo.qrisStaticImage
                          : null;

                      return (
                        <>
                          <button
                            type="button"
                            onClick={() => setIsQrisZoomed(true)}
                            className="w-44 h-44 mx-auto bg-white p-3 rounded-2xl border border-slate-200 dark:border-zinc-700 shadow-sm flex items-center justify-center overflow-hidden hover:border-slate-300 transition-all cursor-pointer"
                            title="Klik untuk memperbesar QRIS"
                          >
                            {activeImg ? (
                              <img
                                src={activeImg}
                                alt={qrisMode === "DINAMIS" ? "QRIS Dinamis" : "QRIS Statis"}
                                className="w-full h-full object-contain rounded-lg"
                              />
                            ) : (
                              <QrCode className="w-24 h-24 text-slate-800" />
                            )}
                          </button>

                          <div>
                            <button
                              type="button"
                              onClick={() => setIsQrisZoomed(true)}
                              className="h-8 px-3 rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 hover:bg-slate-50 dark:hover:bg-zinc-700 text-caption font-semibold text-slate-700 dark:text-zinc-200 inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                            >
                              <Maximize2 className="w-3.5 h-3.5" />
                              <span>Perbesar QRIS untuk Konsumen</span>
                            </button>
                          </div>

                          {qrisMode === "DINAMIS" && !hasValidPayload ? (
                            <p className="text-caption text-amber-600 dark:text-amber-400 leading-relaxed">
                              Kode QRIS toko belum diatur untuk nominal otomatis.{" "}
                              <Link href="/owner/pengaturan?tab=pembayaran" className="underline font-semibold">
                                Atur di Pengaturan
                              </Link>{" "}
                              atau gunakan mode <strong>QRIS Statis</strong>.
                            </p>
                          ) : qrisMode === "STATIS" && !hasStaticImg && !hasValidPayload ? (
                            <p className="text-caption text-amber-600 dark:text-amber-400 leading-relaxed">
                              Foto/kode QRIS Statis belum diupload.{" "}
                              <Link href="/owner/pengaturan?tab=pembayaran" className="underline font-semibold">
                                Upload di Pengaturan Toko
                              </Link>
                              .
                            </p>
                          ) : (
                            <p className="text-caption text-slate-500 dark:text-zinc-400 leading-relaxed">
                              {qrisMode === "DINAMIS"
                                ? `Nominal ${formatRupiah(payAmount)} otomatis terisi saat pelanggan scan QRIS.`
                                : "Pelanggan scan kartu QRIS toko lalu memasukkan nominal secara manual."}
                            </p>
                          )}
                        </>
                      );
                    })()}
                  </div>
                )}

                <div>
                  <label className="text-caption font-medium text-slate-500 block mb-1.5">
                    Catatan (opsional)
                  </label>
                  <input
                    type="text"
                    placeholder="Contoh: Titip lewat tetangga"
                    value={payCatatan}
                    onChange={(e) => {
                      setPayCatatan(e.target.value);
                      setPayCatatanEdited(true);
                    }}
                    className={`${inputBase} px-3.5 h-10 text-caption focus:border-emerald-500`}
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="text-caption font-medium text-slate-500">
                      Bukti pembayaran{" "}
                      {payMethod === "TRANSFER" ? <span className="text-rose-500">*</span> : "(opsional)"}
                    </label>
                    {payMethod === "TRANSFER" && !payBuktiUrl && (
                      <span className="text-caption text-rose-500 font-medium">
                        Wajib untuk Transfer / QRIS
                      </span>
                    )}
                  </div>
                  {payBuktiUrl ? (
                    <div className="relative rounded-xl border border-slate-200 dark:border-zinc-700 overflow-hidden bg-slate-50/70 dark:bg-zinc-800 p-2 flex items-center gap-3">
                      <img
                        src={payBuktiUrl}
                        alt="Bukti pembayaran"
                        className="w-10 h-10 rounded-lg object-cover border border-slate-200 shrink-0"
                      />
                      <div className="flex-1 min-w-0">
                        <p className="text-caption font-medium text-slate-700 dark:text-zinc-200 truncate">
                          Foto bukti terpasang
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setPayBuktiUrl(null)}
                        className="p-1 text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-lg transition-colors cursor-pointer"
                        title="Hapus bukti"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  ) : (
                    <label
                      className={`flex items-center justify-center gap-2 h-10 px-3 border border-dashed rounded-xl text-caption font-medium cursor-pointer transition-colors ${
                        payMethod === "TRANSFER"
                          ? "border-rose-300 hover:border-rose-400 bg-rose-50/30 text-rose-600"
                          : "border-slate-300 dark:border-zinc-700 hover:border-slate-400 bg-slate-50/40 dark:bg-zinc-800/60 hover:bg-slate-50 text-slate-500 dark:text-zinc-300"
                      }`}
                    >
                      <Upload
                        className={`w-3.5 h-3.5 ${payMethod === "TRANSFER" ? "text-rose-400" : "text-slate-400"}`}
                      />
                      <span>Upload foto bukti</span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleBuktiFileChange}
                        className="hidden"
                      />
                    </label>
                  )}
                </div>
              </div>

              {/* Sticky Footer */}
              <div className="px-6 py-4 border-t border-slate-100 dark:border-zinc-800 bg-slate-50/60 dark:bg-zinc-900 shrink-0 space-y-3">
                <div className="flex items-center justify-between text-caption">
                  <span className="text-slate-500">Sisa utang setelah bayar</span>
                  <span
                    className={`font-bold tabular-nums ${
                      saldoUtang - payAmount <= 0 ? "text-emerald-600" : "text-amber-600"
                    }`}
                  >
                    {formatRupiah(Math.max(0, saldoUtang - payAmount))}
                    {payAmount > 0 && saldoUtang - payAmount > 0 ? " (Cicilan)" : ""}
                  </span>
                </div>
                <div className="flex gap-2.5">
                  <button
                    type="button"
                    onClick={closePayDrawer}
                    className="w-1/2 h-10 bg-white dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 hover:bg-slate-100 dark:hover:bg-zinc-700 text-slate-700 dark:text-zinc-300 font-semibold rounded-xl text-caption transition-colors cursor-pointer"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={
                      submittingPay ||
                      payAmount <= 0 ||
                      payAmount > payMax ||
                      (payMode !== "semua" && !selectedBonToPay) ||
                      (payMode === "item" && selectedItemIds.length === 0) ||
                      (payMethod === "TRANSFER" && !payBuktiUrl)
                    }
                    className="w-1/2 h-10 bg-emerald-600 hover:bg-emerald-700 active:scale-95 disabled:opacity-50 text-white font-bold rounded-xl text-caption shadow-xs transition-all cursor-pointer"
                  >
                    {submittingPay
                      ? "Menyimpan..."
                      : payAmount > 0 && payAmount < payMax
                      ? "Simpan Cicilan"
                      : "Simpan Bayar"}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL PERBESAR QRIS UNTUK PELANGGAN */}
      {isQrisZoomed && isPayOpen && (
        <div
          className="fixed inset-0 z-[110] flex items-center justify-center bg-slate-950/80 backdrop-blur-sm p-4"
          onClick={() => setIsQrisZoomed(false)}
        >
          <div
            className="w-full max-w-md rounded-3xl bg-white text-slate-900 shadow-2xl p-6 space-y-5 text-center"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="text-left">
                <span
                  className="inline-flex items-center px-2.5 py-0.5 rounded-full text-caption font-bold mb-1.5"
                  style={{
                    backgroundColor: "var(--primary-light, #F1F5F9)",
                    color: "var(--primary, #0F172A)",
                  }}
                >
                  {qrisMode === "DINAMIS"
                    ? "QRIS Dinamis • Nominal Otomatis"
                    : "QRIS Statis • Input Nominal Manual"}
                </span>
                <h3 className="text-body-lg font-extrabold text-slate-900">
                  {extractQrisMerchantName(storeInfo?.qrisPayload) || storeInfo?.namaToko || "Scan QRIS"}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setIsQrisZoomed(false)}
                className="w-9 h-9 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-600 shrink-0 cursor-pointer"
                title="Tutup"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="py-2 px-4 rounded-2xl bg-slate-50 border border-slate-200">
              <p className="text-caption font-semibold uppercase tracking-wider text-slate-500">
                Nominal Pembayaran Piutang
              </p>
              <p className="text-display font-black text-slate-900 tracking-tight mt-0.5">
                {formatRupiah(payAmount)}
              </p>
            </div>

            <div className="w-64 h-64 mx-auto bg-white p-4 rounded-3xl border border-slate-200 shadow-inner flex items-center justify-center">
              {(qrisMode === "DINAMIS"
                ? isValidQrisPayload(storeInfo?.qrisPayload)
                  ? qrisDataUrl
                  : null
                : isValidQrisPayload(storeInfo?.qrisPayload)
                ? qrisDataUrl
                : storeInfo?.qrisStaticImage) ? (
                <img
                  src={
                    (qrisMode === "DINAMIS"
                      ? qrisDataUrl
                      : isValidQrisPayload(storeInfo?.qrisPayload)
                      ? qrisDataUrl
                      : storeInfo?.qrisStaticImage) || ""
                  }
                  alt="QRIS Pembayaran Piutang"
                  className="w-full h-full object-contain rounded-xl"
                />
              ) : (
                <QrCode className="w-40 h-40 text-slate-800" />
              )}
            </div>

            <p className="text-caption text-slate-500">
              {qrisMode === "DINAMIS"
                ? `Scan QRIS di atas — nominal ${formatRupiah(payAmount)} otomatis terisi di aplikasi e-wallet / m-banking.`
                : `Scan QRIS di atas lalu masukkan nominal ${formatRupiah(payAmount)} secara manual.`}
            </p>
          </div>
        </div>
      )}

      {/* MODAL PREVIEW BUKTI PEMBAYARAN */}
      {previewBuktiUrl && (
        <div
          className="fixed inset-0 z-[100] bg-black/70 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setPreviewBuktiUrl(null)}
        >
          <div
            className="bg-white dark:bg-zinc-900 rounded-2xl max-w-md w-full p-4 shadow-2xl space-y-3 border border-transparent dark:border-zinc-800"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h4 className="font-bold text-body text-slate-800 dark:text-zinc-100">Bukti Pembayaran</h4>
              <button
                type="button"
                onClick={() => setPreviewBuktiUrl(null)}
                className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-zinc-200 rounded-lg hover:bg-slate-100 dark:hover:bg-zinc-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <img
              src={previewBuktiUrl}
              alt="Bukti pembayaran"
              className="w-full max-h-[70vh] object-contain rounded-xl border border-slate-100 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-800"
            />
          </div>
        </div>
      )}

      {/* DRAWER TAMBAH KASBON (komponen bersama, pelanggan sudah terkunci) */}
      <TambahKasbonDrawer
        isOpen={isManualKasbonOpen}
        onClose={() => setIsManualKasbonOpen(false)}
        fixedMember={fixedMember}
        kasirName={currentUserName}
        onSuccess={(msg) => {
          setSuccess(msg);
          fetchMember();
        }}
        onError={(msg) => setError(msg)}
      />

      {/* SLIDE DRAWER KELOLA ANGGOTA PENGAMBIL */}
      {isManageMembersOpen && (
        <div
          className="fixed inset-0 z-[100] bg-black/40 backdrop-blur-xs flex justify-end drawer-backdrop"
          onClick={() => setIsManageMembersOpen(false)}
        >
          <div
            className="bg-white dark:bg-zinc-900 h-full w-full max-w-md shadow-2xl border-l border-slate-200 dark:border-zinc-800 flex flex-col font-sans drawer-panel"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header Drawer */}
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 dark:border-zinc-800 shrink-0">
              <div>
                <h3 className="font-bold text-body-lg text-slate-900 dark:text-zinc-100">
                  Anggota Pelanggan
                </h3>
                <p className="text-caption text-slate-500 mt-0.5">
                  Pelanggan utama: <strong className="text-slate-700 dark:text-zinc-300">{member.nama}</strong>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsManageMembersOpen(false)}
                className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveSubMembers} className="flex-1 flex flex-col min-h-0">
              <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
                <div>
                  <label className="text-caption font-medium text-slate-500 block mb-1.5">
                    Tambah Nama Anggota
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={newSubMemberInput}
                      onChange={(e) => setNewSubMemberInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          handleAddSubMemberChip();
                        }
                      }}
                      placeholder="Contoh: Pak Joko / Anak"
                      className="ctl-sm flex-1"
                    />
                    <button
                      type="button"
                      onClick={handleAddSubMemberChip}
                      className="px-3.5 h-9 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-zinc-900 text-caption font-semibold hover:opacity-90 shrink-0 cursor-pointer"
                    >
                      + Tambah
                    </button>
                  </div>
                </div>

                <div className="space-y-2">
                  <span className="text-caption font-medium text-slate-500 block">
                    Daftar Anggota ({editingSubMembers.length})
                  </span>
                  {editingSubMembers.length === 0 ? (
                    <p className="text-caption text-slate-400 py-5 text-center border border-dashed border-slate-200 dark:border-zinc-800 rounded-xl">
                      Belum ada nama anggota tambahan
                    </p>
                  ) : (
                    <div className="flex flex-wrap gap-2 p-3 bg-slate-50 dark:bg-zinc-800/50 rounded-xl border border-slate-200/80 dark:border-zinc-800">
                      {editingSubMembers.map((name) => (
                        <span
                          key={name}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 text-caption font-medium text-slate-700 dark:text-zinc-200"
                        >
                          <span>{name}</span>
                          <button
                            type="button"
                            onClick={() =>
                              setEditingSubMembers((prev) => prev.filter((item) => item !== name))
                            }
                            className="text-slate-400 hover:text-rose-600 cursor-pointer"
                            title="Hapus anggota"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Sticky Footer */}
              <div className="px-6 py-4 border-t border-slate-100 dark:border-zinc-800 bg-slate-50/60 dark:bg-zinc-900 shrink-0">
                <div className="flex gap-2.5">
                  <button
                    type="button"
                    onClick={() => setIsManageMembersOpen(false)}
                    className="w-1/2 h-10 bg-white dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 hover:bg-slate-100 dark:hover:bg-zinc-700 text-slate-700 dark:text-zinc-300 font-medium rounded-xl text-caption transition-colors cursor-pointer"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={savingSubMembers}
                    className="w-1/2 h-10 bg-slate-900 dark:bg-white hover:opacity-90 disabled:opacity-50 text-white dark:text-zinc-900 font-semibold rounded-xl text-caption transition-all cursor-pointer"
                  >
                    {savingSubMembers ? "Menyimpan..." : "Simpan Anggota"}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL UBAH LIMIT KASBON MEMBER */}
      {isEditLimitOpen && (
        <div
          className="fixed inset-0 z-[100] bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => !submittingLimit && setIsEditLimitOpen(false)}
        >
          <div
            className="bg-white dark:bg-zinc-900 rounded-3xl max-w-sm w-full p-6 shadow-2xl border border-slate-100 dark:border-zinc-800 animate-in fade-in zoom-in-95 space-y-4 font-sans"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-zinc-800">
              <h3 className="font-bold text-body-lg text-slate-900 dark:text-zinc-100 flex items-center gap-2">
                <CreditCard className="w-5 h-5 text-blue-600" />
                <span>Ubah Batas Limit Kasbon</span>
              </h3>
              <button
                type="button"
                onClick={() => setIsEditLimitOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100 dark:hover:bg-zinc-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-caption text-slate-500 dark:text-zinc-400 leading-relaxed">
              Atur plafon maksimal kasbon belanja untuk{" "}
              <strong className="text-slate-700 dark:text-zinc-200">{member.nama}</strong>. Standar toko adalah{" "}
              <strong className="text-slate-700 dark:text-zinc-200">Rp 1.000.000</strong>.
            </p>

            <form onSubmit={handleUpdateLimit} className="space-y-3.5">
              <div>
                <label className="text-caption font-semibold text-slate-600 dark:text-zinc-300 block mb-1">
                  Plafon Batas Kasbon (Rp)
                </label>
                <div className="relative">
                  <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-caption font-bold text-slate-400">
                    Rp
                  </span>
                  <input
                    type="text"
                    inputMode="numeric"
                    required
                    value={newLimitKasbon ? newLimitKasbon.toLocaleString("id-ID") : ""}
                    onChange={(e) => {
                      const digits = e.target.value.replace(/\D/g, "");
                      setNewLimitKasbon(digits ? parseInt(digits, 10) : 0);
                    }}
                    placeholder="1.000.000"
                    className={`${inputBase} pl-10 pr-3.5 h-10 text-body font-bold text-right focus:border-blue-500`}
                  />
                </div>
              </div>

              {/* Tombol preset cepat */}
              <div className="flex flex-wrap items-center gap-1.5 pt-1">
                <span className="text-micro text-slate-400">Pilihan cepat:</span>
                {[500000, 1000000, 2000000].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setNewLimitKasbon(preset)}
                    className="px-2 py-0.5 bg-slate-100 dark:bg-zinc-800 hover:bg-blue-50 dark:hover:bg-blue-950/40 hover:text-blue-600 rounded-md text-micro font-medium text-slate-600 dark:text-zinc-300 transition-colors cursor-pointer"
                  >
                    {formatRupiah(preset)}
                  </button>
                ))}
              </div>

              <div className="flex gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setIsEditLimitOpen(false)}
                  className="w-1/2 h-10 bg-white dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 hover:bg-slate-100 dark:hover:bg-zinc-700 text-slate-700 dark:text-zinc-300 font-medium rounded-xl text-caption transition-colors cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={submittingLimit || newLimitKasbon <= 0}
                  className="w-1/2 h-10 bg-slate-900 dark:bg-white hover:opacity-90 active:scale-95 disabled:opacity-50 text-white dark:text-zinc-900 font-semibold rounded-xl text-caption shadow-2xs transition-all cursor-pointer"
                >
                  {submittingLimit ? "Menyimpan..." : "Simpan Limit"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL PIN VERIFICATION */}
      <PinModal
        isOpen={isPinModalOpen}
        onClose={() => {
          setIsPinModalOpen(false);
        }}
        onSuccess={handlePinVerifiedForEdit}
        title="Otorisasi PIN Pemilik"
        description="Mengubah data dan rincian nota bon memerlukan PIN Pemilik Toko untuk menjaga integritas pembukuan piutang."
      />

      {/* SLIDE DRAWER EDIT KASBON MANUAL (DENGAN PIN OWNER) */}
      {isEditBonOpen && bonToEdit && (
        <div
          className="fixed inset-0 z-[100] bg-black/40 backdrop-blur-xs flex justify-end drawer-backdrop"
          onClick={() => {
            setIsEditBonOpen(false);
            setBonToEdit(null);
          }}
        >
          <div
            className="bg-white dark:bg-zinc-900 h-full w-full max-w-2xl shadow-2xl border-l border-slate-200 dark:border-zinc-800 flex flex-col font-sans drawer-panel"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header Drawer */}
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 dark:border-zinc-800 shrink-0">
              <div>
                <h3 className="font-bold text-body-lg text-slate-900 dark:text-zinc-100 flex items-center gap-2">
                  <Pencil className="w-4 h-4 text-amber-600" />
                  <span>Edit Rincian Nota Bon ({bonToEdit.label})</span>
                </h3>
                <p className="text-caption text-slate-500 mt-0.5">
                  Pelanggan: <span className="font-medium text-slate-700 dark:text-zinc-300">{member.nama}</span>
                  {" · "}Memerlukan otorisasi PIN Pemilik Toko
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setIsEditBonOpen(false);
                  setBonToEdit(null);
                }}
                className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmitEditBon} className="flex-1 flex flex-col min-h-0">
              <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
                {/* Info Transaksi */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="text-caption font-medium text-slate-500 block mb-1">
                      Tanggal Transaksi <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="date"
                      required
                      value={editTanggal}
                      onChange={(e) => setEditTanggal(e.target.value)}
                      className="ctl-sm font-medium"
                    />
                  </div>

                  <div>
                    <label className="text-caption font-medium text-slate-500 block mb-1">
                      Jam <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="time"
                      required
                      value={editJam}
                      onChange={(e) => setEditJam(e.target.value)}
                      className="ctl-sm font-medium"
                    />
                  </div>

                  <div>
                    <label className="text-caption font-medium text-slate-500 block mb-1">
                      Anggota Pengambil <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={editPengambil}
                      onChange={(e) => setEditPengambil(e.target.value)}
                      className="ctl-sm font-medium"
                    />
                  </div>
                </div>

                {/* Catatan Tambahan */}
                <div>
                  <label className="text-caption font-medium text-slate-500 block mb-1">
                    Catatan Tambahan (Opsional)
                  </label>
                  <input
                    type="text"
                    placeholder="Contoh: Perubahan atas permintaan pengambil"
                    value={editCatatan}
                    onChange={(e) => setEditCatatan(e.target.value)}
                    className="ctl-sm"
                  />
                </div>

                {/* Daftar Barang Belanja */}
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-caption font-semibold text-slate-700 dark:text-zinc-300">
                      Daftar Barang ({editItems.length})
                    </span>
                    <span className="text-caption text-slate-400 hidden sm:inline">
                      Tekan Enter di kolom harga untuk tambah baris
                    </span>
                  </div>

                  <div className="border border-slate-200/90 dark:border-zinc-800 rounded-xl overflow-hidden">
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-caption min-w-[520px]">
                        <thead className="border-b border-slate-100 dark:border-zinc-800 text-caption font-medium text-slate-400 bg-slate-50/70 dark:bg-zinc-800/40">
                          <tr>
                            <th className="py-2 px-2.5 w-8 text-center font-medium">#</th>
                            <th className="py-2 px-2.5 font-medium">Barang</th>
                            <th className="py-2 px-1.5 w-16 text-center font-medium">Qty</th>
                            <th className="py-2 px-1.5 w-20 text-center font-medium">Satuan</th>
                            <th className="py-2 px-2 w-28 text-right font-medium">Harga</th>
                            <th className="py-2 px-3 w-24 text-right font-medium">Subtotal</th>
                            <th className="py-2 px-1.5 w-8"></th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-zinc-800">
                          {editItems.map((item, idx) => {
                            const isLast = idx === editItems.length - 1;
                            return (
                              <tr key={idx} className="hover:bg-slate-50/50 dark:hover:bg-zinc-800/40 transition-colors">
                                <td className="py-2 px-2.5 text-center text-slate-400 font-mono text-caption">
                                  {idx + 1}
                                </td>
                                <td className="py-2 px-2">
                                  <input
                                    type="text"
                                    required
                                    placeholder="Nama barang..."
                                    value={item.nama}
                                    onChange={(e) => handleEditItemChange(idx, "nama", e.target.value)}
                                    className="w-full px-2 h-8 bg-transparent hover:bg-slate-50 focus:bg-white dark:focus:bg-zinc-800 border border-transparent focus:border-slate-200 dark:focus:border-zinc-700 rounded-lg text-caption font-medium text-slate-800 dark:text-zinc-100 placeholder-slate-400 focus:outline-none transition-colors"
                                  />
                                </td>
                                <td className="py-2 px-1">
                                  <NumberInput
                                    min={0.1}
                                    emptyFallback={1}
                                    required
                                    value={item.qty}
                                    onChange={(val) => handleEditItemChange(idx, "qty", String(val))}
                                    className="w-full px-1.5 h-8 bg-transparent hover:bg-slate-50 focus:bg-white dark:focus:bg-zinc-800 border border-transparent focus:border-slate-200 dark:focus:border-zinc-700 rounded-lg text-caption font-semibold text-center text-slate-800 dark:text-zinc-100 focus:outline-none transition-colors"
                                  />
                                </td>
                                <td className="py-2 px-1">
                                  <input
                                    type="text"
                                    required
                                    list="kasbon-units-suggestion"
                                    value={item.satuan}
                                    onChange={(e) => handleEditItemChange(idx, "satuan", e.target.value)}
                                    className="w-full px-1.5 h-8 bg-transparent hover:bg-slate-50 focus:bg-white dark:focus:bg-zinc-800 border border-transparent focus:border-slate-200 dark:focus:border-zinc-700 rounded-lg text-caption text-center text-slate-700 dark:text-zinc-300 focus:outline-none transition-colors"
                                  />
                                </td>
                                <td className="py-2 px-2">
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
                                          if (isLast) handleAddEditItem();
                                        }
                                      }}
                                      onChange={(e) => {
                                        const digits = e.target.value.replace(/\D/g, "");
                                        handleEditItemChange(idx, "harga", digits ? parseInt(digits, 10) : 0);
                                      }}
                                      className="w-full pl-6 pr-2 h-8 bg-transparent hover:bg-slate-50 focus:bg-white dark:focus:bg-zinc-800 border border-transparent focus:border-slate-200 dark:focus:border-zinc-700 rounded-lg text-caption text-right font-semibold text-slate-800 dark:text-zinc-100 focus:outline-none transition-colors"
                                    />
                                  </div>
                                </td>
                                <td className="py-2 px-3 text-right tabular-nums font-bold text-slate-800 dark:text-zinc-200 text-caption">
                                  {formatRupiah(item.subtotal)}
                                </td>
                                <td className="py-2 px-1 text-center">
                                  {editItems.length > 1 ? (
                                    <button
                                      type="button"
                                      onClick={() => handleRemoveEditItem(idx)}
                                      className="w-6 h-6 rounded-lg text-slate-300 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 flex items-center justify-center transition-colors mx-auto cursor-pointer"
                                      title="Hapus baris"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  ) : (
                                    <span className="w-6 h-6 block" />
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
                        onClick={handleAddEditItem}
                        className="h-7 px-2.5 text-amber-600 hover:bg-amber-50 dark:hover:bg-amber-950/40 text-caption font-medium rounded-lg inline-flex items-center gap-1 transition-colors cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Tambah Baris</span>
                      </button>
                      <span className="text-caption text-slate-400">
                        Total item: <strong className="text-slate-600 dark:text-zinc-300">{editItems.length}</strong>
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Sticky Footer */}
              <div className="px-6 py-4 border-t border-slate-100 dark:border-zinc-800 bg-slate-50/60 dark:bg-zinc-900 shrink-0 space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <span className="text-caption font-medium text-slate-600 dark:text-zinc-300 block">
                      Total Belanja Bon Baru
                    </span>
                    <span className="text-caption text-slate-400">
                      Saldo utang member disesuaikan otomatis
                    </span>
                  </div>
                  <span className="text-title font-black text-amber-600 dark:text-amber-400 tabular-nums">
                    {formatRupiah(totalEditBelanja)}
                  </span>
                </div>

                <div className="flex gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      setIsEditBonOpen(false);
                      setBonToEdit(null);
                    }}
                    className="w-1/3 h-10 bg-white dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 hover:bg-slate-100 dark:hover:bg-zinc-700 text-slate-700 dark:text-zinc-300 font-medium rounded-xl text-caption transition-colors cursor-pointer"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={submittingEdit || totalEditBelanja <= 0}
                    className="w-2/3 h-10 bg-amber-600 hover:bg-amber-700 active:scale-95 disabled:opacity-40 disabled:pointer-events-none text-white font-semibold rounded-xl text-caption transition-all duration-150 cursor-pointer flex items-center justify-center gap-1.5"
                  >
                    {submittingEdit ? "Menyimpan..." : "Simpan Perubahan Bon"}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
      </Portal>
    </div>
  );
}