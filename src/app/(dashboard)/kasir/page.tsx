"use client";

import { useEffect, useState, useRef } from "react";
import {
  Search,
  Plus,
  Minus,
  Trash2,
  AlertCircle,
  UserCheck,
  QrCode,
  X,
  ChevronDown,
  ShoppingBag,
  Barcode,
  Star,
  Coffee,
  Utensils,
  Sparkles,
  CupSoda,
  Cigarette,
  SprayCan,
  Pill,
  PencilRuler,
  Wheat,
  CookingPot,
  CakeSlice,
  Package,
  Maximize2,
  TrendingUp,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import QRCode from "qrcode";
import { formatRupiah, formatDecimal, generateUUID } from "@/lib/formatters";
import { isRefillProduct } from "@/lib/refill";
import { Gift, Delete, ScanLine } from "lucide-react";
import { evaluateCartPromos, formatPromoShortLabel, isPromoActiveNow, PromoRuleDTO } from "@/lib/promo";
import { KasirGridSkeleton } from "@/components/shared/Skeleton";
import {
  convertStaticQrisToDynamic,
  extractQrisMerchantName,
  isValidQrisPayload,
} from "@/lib/qris";
import { StrukModal } from "@/components/kasir/StrukModal";
import { BuktiTransaksiUploader } from "@/components/shared/BuktiTransaksiUploader";
import { PinModal } from "@/components/shared/PinModal";
import { BarcodeScannerModal } from "@/components/kasir/BarcodeScannerModal";
import { ConfirmModal } from "@/components/shared/ConfirmModal";
import { NumberInput } from "@/components/shared/NumberInput";
import { useToast } from "@/components/shared/ToastProvider";
import { useSound } from "@/components/shared/SoundProvider";
import { Sheet } from "@/components/ui/proto";

interface SatuanItem {
  id: string;
  namaSatuan: string;
  faktorKeDasar: number;
  hargaJual: number;
  hargaBeli: number;
  isDefault: boolean;
}

interface ProductItem {
  id: string;
  nama: string;
  groupId?: string | null;
  variantName?: string | null;
  group?: { id: string; nama: string; brand?: string | null } | null;
  barcode: string | null;
  barcodes?: { id: string; code: string; source: string }[];
  satuanDasar: string;
  stokCache: number;
  stokKosong?: number | string;
  isRefill?: boolean;
  hargaNaik?: boolean;
  kategori?: { id: string; nama: string } | null;
  satuanProduk: SatuanItem[];
}

interface CartItem {
  produkId: string;
  nama: string;
  satuanDasar: string;
  satuanProdukId: string;
  namaSatuan: string;
  hargaJual: number;
  qty: number;
  availableSatuan: SatuanItem[];
  stokCache: number;
  stokKosong?: number | string;
  isRefill?: boolean;
  hargaNaik?: boolean;
  note?: string;
}

interface MemberOption {
  id: string;
  nama: string;
  telepon: string | null;
  batasKasbon: number;
  saldoUtangCache: number;
}

interface QrisIntentInfo {
  id: string;
  amount: number;
  offset: number;
  baseTotal: number;
  expiresAt: string;
}

function secondsUntil(iso: string): number {
  const ms = new Date(iso).getTime() - Date.now();
  return Math.max(0, Math.ceil(ms / 1000));
}

const CATEGORY_ICONS: Record<string, LucideIcon> = {
  "Minuman Sachet": Coffee,
  "Minuman Dingin": CupSoda,
  Rokok: Cigarette,
  "Perawatan Diri": Sparkles,
  "Pembersih & Pewangi": SprayCan,
  "Obat & Kesehatan": Pill,
  "ATK & Perkakas": PencilRuler,
  Sembako: Wheat,
  "Bumbu & Saus": CookingPot,
  "Bahan Kue": CakeSlice,
  "Mie & Makanan": Utensils,
  "Tisu & Plastik": Package,
};

function CategoryIcon({
  kategori,
  className,
}: {
  kategori?: string | null;
  className?: string;
}) {
  const Icon = CATEGORY_ICONS[kategori ?? ""] ?? Package;
  return <Icon className={className} strokeWidth={1.75} />;
}

function QtyStepperInput({
  value,
  onCommit,
  widthClass = "w-9",
}: {
  value: number;
  onCommit: (nextQty: number) => void;
  widthClass?: string;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");

  const commit = () => {
    setEditing(false);
    const normalized = draft.replace(",", ".").trim();
    if (!normalized) return;
    const parsed = parseFloat(normalized);
    if (!isNaN(parsed) && parsed !== value) {
      onCommit(parsed);
    }
  };

  return (
    <input
      type="text"
      inputMode="decimal"
      aria-label="Jumlah barang"
      value={editing ? draft : formatDecimal(value)}
      onClick={(e) => e.stopPropagation()}
      onFocus={(e) => {
        setEditing(true);
        setDraft(String(value));
        requestAnimationFrame(() => e.target.select());
      }}
      onChange={(e) => {
        const cleaned = e.target.value.replace(/[^0-9.,]/g, "");
        setDraft(cleaned);
      }}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          e.currentTarget.blur();
        } else if (e.key === "Escape") {
          setEditing(false);
          e.currentTarget.blur();
        }
      }}
      className={`${widthClass} text-caption font-bold text-slate-900 dark:text-zinc-100 text-center tabular-nums bg-transparent focus:bg-slate-100 dark:focus:bg-zinc-700 rounded-md focus:outline-none py-0.5`}
    />
  );
}

export default function KasirPOSPage() {
  const toast = useToast();
  const { play: playSound } = useSound();
  const [isClearCartConfirmOpen, setIsClearCartConfirmOpen] = useState(false);
  const [isMobileCartOpen, setIsMobileCartOpen] = useState(false);
  const [products, setProducts] = useState<ProductItem[]>([]);
  const [loadingProducts, setLoadingProducts] = useState(true);
  const [categories, setCategories] = useState<any[]>([]);
  const [members, setMembers] = useState<MemberOption[]>([]);
  const [storeInfo, setStoreInfo] = useState<any>({
    namaToko: "Toko Sembako",
    pembulatan: "BULAT_0",
    batasDiskonStaff: 0,
  });

  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("Semua");
  const [cart, setCart] = useState<CartItem[]>([]);
  const [diskonPersen, setDiskonPersen] = useState<number>(0);
  const [idempotencyKey, setIdempotencyKey] = useState("");

  const [selectedMember, setSelectedMember] = useState<MemberOption | null>(null);
  const [isCustomerModalOpen, setIsCustomerModalOpen] = useState(false);
  const [customerSearchQuery, setCustomerSearchQuery] = useState("");
  const [kasbonMemberSearch, setKasbonMemberSearch] = useState("");

  const [configProduct, setConfigProduct] = useState<ProductItem | null>(null);
  const [configSatuanId, setConfigSatuanId] = useState<string>("");
  const [configQty, setConfigQty] = useState<number>(1);
  const [configNote, setConfigNote] = useState<string>("");

  const [isPayModalOpen, setIsPayModalOpen] = useState(false);
  const [metodeBayar, setMetodeBayar] = useState<"TUNAI" | "TRANSFER" | "KASBON">("TUNAI");
  const [qrisMode, setQrisMode] = useState<"DINAMIS" | "STATIS">("DINAMIS");
  const [qrisDataUrl, setQrisDataUrl] = useState<string | null>(null);
  const [isQrisZoomed, setIsQrisZoomed] = useState(false);
  const [isQuickQrisOpen, setIsQuickQrisOpen] = useState(false);
  const [quickQrisAmount, setQuickQrisAmount] = useState<number>(0);
  const [quickQrisConfirmed, setQuickQrisConfirmed] = useState(false);
  const [quickQrisSecondsLeft, setQuickQrisSecondsLeft] = useState<number>(60);
  const [quickQrisSecondsTotal, setQuickQrisSecondsTotal] = useState<number>(0);
  const [quickQrisDataUrl, setQuickQrisDataUrl] = useState<string | null>(null);
  const [quickQrisBuktiKey, setQuickQrisBuktiKey] = useState<string | null>(null);
  const [quickQrisSaving, setQuickQrisSaving] = useState(false);
  const [quickQrisIntent, setQuickQrisIntent] = useState<QrisIntentInfo | null>(null);
  const [quickQrisIntentStatus, setQuickQrisIntentStatus] = useState<
    "PENDING" | "PAID" | "EXPIRED" | "CANCELLED" | null
  >(null);
  const [quickQrisIntentError, setQuickQrisIntentError] = useState<string | null>(null);
  const [quickQrisCreating, setQuickQrisCreating] = useState(false);
  const [quickQrisDeviceOnline, setQuickQrisDeviceOnline] = useState<boolean | null>(null);
  const quickQrisAutoDone = useRef(false);

  const [qrisIntent, setQrisIntent] = useState<QrisIntentInfo | null>(null);
  const [qrisIntentStatus, setQrisIntentStatus] = useState<
    "PENDING" | "PAID" | "EXPIRED" | "CANCELLED" | null
  >(null);
  const [qrisIntentError, setQrisIntentError] = useState<string | null>(null);
  const [qrisIntentLoading, setQrisIntentLoading] = useState(false);
  const [qrisDeviceOnline, setQrisDeviceOnline] = useState<boolean | null>(null);
  const [qrisSecondsLeft, setQrisSecondsLeft] = useState(0);
  const [transferBuktiKey, setTransferBuktiKey] = useState<string | null>(null);
  const [refillStatus, setRefillStatus] = useState<"PENDING" | "SUDAH" | "BELUM">("PENDING");
  const [uangDiterima, setUangDiterima] = useState<number>(0);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [completedTrx, setCompletedTrx] = useState<any>(null);
  const [isStrukOpen, setIsStrukOpen] = useState(false);
  const [isPinModalOpen, setIsPinModalOpen] = useState(false);
  const [cachedPinOwner, setCachedPinOwner] = useState<string | undefined>();
  const [isScannerOpen, setIsScannerOpen] = useState(false);

  // Modal Hubungkan Barcode Baru ke Barang yang Sudah Ada
  const [unregisteredBarcode, setUnregisteredBarcode] = useState<string | null>(null);
  const [assignSearch, setAssignSearch] = useState("");
  const [isAssigning, setIsAssigning] = useState(false);
  const [promos, setPromos] = useState<PromoRuleDTO[]>([]);

  const searchInputRef = useRef<HTMLInputElement>(null);

  const initTransactionSession = () => setIdempotencyKey(generateUUID());

  const loadInitialData = async () => {
    try {
      const [pRes, cRes, sRes, prRes] = await Promise.all([
        fetch("/api/products"),
        fetch("/api/categories"),
        fetch("/api/settings"),
        fetch("/api/promos?activeOnly=true"),
      ]);

      const pData = await pRes.json();
      const cData = await cRes.json();
      const sData = await sRes.json();
      const prData = await prRes.json().catch(() => ({}));

      if (pRes.ok) setProducts(pData.products || []);
      if (cRes.ok) setCategories(cData.categories || []);
      if (prRes.ok) setPromos(prData.promos || []);
      if (sRes.ok) {
        const loadedSettings = sData.settings || {};
        setStoreInfo(loadedSettings);
        if (loadedSettings.qrisModeDefault === "STATIS" || loadedSettings.qrisModeDefault === "DINAMIS") {
          setQrisMode(loadedSettings.qrisModeDefault);
        }
      }

      const mRes = await fetch("/api/members");
      if (mRes.ok) {
        const mData = await mRes.json();
        setMembers(mData.members || []);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingProducts(false);
    }
  };

  useEffect(() => {
    loadInitialData();
    initTransactionSession();
  }, []);

  // State Produk Favorit (tersimpan di browser)
  const [favoriteIds, setFavoriteIds] = useState<string[]>([]);

  useEffect(() => {
    if (typeof window !== "undefined") {
      try {
        const saved = localStorage.getItem("kasir_favorite_product_ids");
        if (saved) {
          setFavoriteIds(JSON.parse(saved));
        } else if (products.length > 0) {
          // Default: 8 produk teratas sebagai favorit awal
          const defaultFavs = products.slice(0, 8).map((p) => p.id);
          setFavoriteIds(defaultFavs);
          localStorage.setItem("kasir_favorite_product_ids", JSON.stringify(defaultFavs));
        }
      } catch {}
    }
  }, [products.length]);

  const toggleFavorite = (productId: string) => {
    setFavoriteIds((prev) => {
      const next = prev.includes(productId)
        ? prev.filter((id) => id !== productId)
        : [...prev, productId];
      if (typeof window !== "undefined") {
        localStorage.setItem("kasir_favorite_product_ids", JSON.stringify(next));
      }
      return next;
    });
  };

  const hargaNaikCount = products.filter((p) => p.hargaNaik).length;

  const filteredProducts = products.filter((p) => {
    let matchCat = false;
    if (selectedCategory === "Semua" || !selectedCategory) {
      matchCat = true;
    } else if (selectedCategory === "Favorit") {
      matchCat = favoriteIds.includes(p.id);
    } else if (selectedCategory === "Harga Naik") {
      matchCat = Boolean(p.hargaNaik);
    } else {
      matchCat = (p as any).kategori?.nama === selectedCategory;
    }

    const q = searchQuery.toLowerCase();
    const matchQuery =
      !searchQuery ||
      p.nama.toLowerCase().includes(q) ||
      (p.barcode && p.barcode.toLowerCase().includes(q)) ||
      (p.barcodes && p.barcodes.some((b) => b.code.toLowerCase().includes(q))) ||
      (p.variantName && p.variantName.toLowerCase().includes(q)) ||
      (p.group?.nama && p.group.nama.toLowerCase().includes(q)) ||
      (p.group?.brand && p.group.brand.toLowerCase().includes(q));
    return matchCat && matchQuery;
  });

  const openProductConfig = (p: ProductItem) => {
    const def = p.satuanProduk.find((s) => s.isDefault) || p.satuanProduk[0];
    setConfigProduct(p);
    setConfigSatuanId(def?.id || "");
    setConfigQty(1);
    setConfigNote("");
  };

  // Helper untuk menghitung total kuantitas produk dalam satuan dasar yang sudah ada di keranjang
  const getProductCartQtyInBaseUnit = (cartList: CartItem[], produkId: string, excludeIndex?: number) => {
    return cartList
      .filter((item, idx) => item.produkId === produkId && (excludeIndex === undefined || idx !== excludeIndex))
      .reduce((sum, item) => {
        const sat = item.availableSatuan?.find((s) => s.id === item.satuanProdukId);
        const faktor = sat?.faktorKeDasar ? Number(sat.faktorKeDasar) : 1;
        return sum + item.qty * faktor;
      }, 0);
  };

  const handleQuickAdd = (e: React.MouseEvent, p: ProductItem) => {
    e.stopPropagation();
    if (p.satuanProduk && p.satuanProduk.length > 1) {
      openProductConfig(p);
      return;
    }
    const def = p.satuanProduk.find((s) => s.isDefault) || p.satuanProduk[0];
    if (!def) return;

    const faktor = def.faktorKeDasar ? Number(def.faktorKeDasar) : 1;
    const currentBaseInCart = getProductCartQtyInBaseUnit(cart, p.id);
    const stokTersedia = Number(p.stokCache);

    // Jika stok pas atau sudah melebihi, jangan tambahkan lagi
    if (currentBaseInCart + faktor > stokTersedia) {
      playSound("stockEmpty");
      return;
    }

    const existingIdx = cart.findIndex(
      (c) => c.produkId === p.id && c.satuanProdukId === def.id && !c.note
    );

    if (existingIdx >= 0) {
      updateCartQty(existingIdx, cart[existingIdx].qty + 1);
    } else {
      setCart((prev) => [
        ...prev,
        {
          produkId: p.id,
          nama: p.nama,
          satuanDasar: p.satuanDasar,
          satuanProdukId: def.id,
          namaSatuan: def.namaSatuan,
          hargaJual: def.hargaJual,
          qty: 1,
          availableSatuan: p.satuanProduk,
          stokCache: stokTersedia,
          isRefill: p.isRefill,
          hargaNaik: p.hargaNaik,
        },
      ]);
    }
    playSound("productAdded");
  };

  const handleAddConfiguredProduct = () => {
    if (!configProduct) return;
    const s = configProduct.satuanProduk.find((sat) => sat.id === configSatuanId) || configProduct.satuanProduk[0];
    const faktor = s?.faktorKeDasar ? Number(s.faktorKeDasar) : 1;
    const stokTersedia = Number(configProduct.stokCache);

    const existingIdx = cart.findIndex(
      (c) => c.produkId === configProduct.id && c.satuanProdukId === s.id && c.note === configNote
    );

    const otherUsedBase = getProductCartQtyInBaseUnit(cart, configProduct.id, existingIdx >= 0 ? existingIdx : undefined);
    const remainingBase = Math.max(0, stokTersedia - otherUsedBase);
    const maxAllowedQty = remainingBase / faktor;

    const currentQtyInExisting = existingIdx >= 0 ? cart[existingIdx].qty : 0;
    const targetQty = currentQtyInExisting + configQty;

    if (targetQty > maxAllowedQty) {
      const sisaBisaDitambah = Math.max(0, maxAllowedQty - currentQtyInExisting);
      toast.error(
        `Stok tidak mencukupi. Sisa stok yang bisa ditambahkan: ${Math.floor(sisaBisaDitambah)} ${s.namaSatuan}`,
        "stockEmpty"
      );
      return;
    }

    if (existingIdx >= 0) {
      const updated = [...cart];
      updated[existingIdx].qty = Math.round(targetQty * 1000) / 1000;
      setCart(updated);
    } else {
      setCart((prev) => [
        ...prev,
        {
          produkId: configProduct.id,
          nama: configProduct.nama,
          satuanDasar: configProduct.satuanDasar,
          satuanProdukId: s.id,
          namaSatuan: s.namaSatuan,
          hargaJual: s.hargaJual,
          qty: configQty,
          availableSatuan: configProduct.satuanProduk,
          stokCache: stokTersedia,
          isRefill: configProduct.isRefill,
          hargaNaik: configProduct.hargaNaik,
          note: configNote,
        },
      ]);
    }
    setConfigProduct(null);
    playSound("productAdded");
  };

  const removeFromCart = (index: number) => setCart(cart.filter((_, i) => i !== index));

  const updateCartQty = (index: number, newQty: number) => {
    if (newQty <= 0) { removeFromCart(index); return; }
    const item = cart[index];
    if (!item) return;

    const sat = item.availableSatuan?.find((s) => s.id === item.satuanProdukId);
    const faktor = sat?.faktorKeDasar ? Number(sat.faktorKeDasar) : 1;
    const otherUsedBase = getProductCartQtyInBaseUnit(cart, item.produkId, index);
    const remainingBase = Math.max(0, item.stokCache - otherUsedBase);
    const maxAllowedQty = remainingBase / faktor;

    // Batasi kuantitas agar tidak pernah melebihi stok yang ada
    let finalQty = newQty;
    if (newQty > maxAllowedQty) {
      finalQty = maxAllowedQty;
    }

    if (finalQty <= 0) {
      removeFromCart(index);
      return;
    }

    const updated = [...cart];
    updated[index].qty = Math.round(finalQty * 1000) / 1000;
    setCart(updated);
  };

  const handleBarcodeScanned = (barcode: string) => {
    const clean = barcode.trim();
    if (!clean) return;

    // Cari produk di ProductBarcode (barcodes) lalu fallback ke Produk.barcode utama
    const found = products.find(
      (p) =>
        (p.barcodes && p.barcodes.some((b) => b.code.trim() === clean)) ||
        (p.barcode && p.barcode.trim() === clean)
    );

    if (found) {
      const def = found.satuanProduk.find((s) => s.isDefault) || found.satuanProduk[0];
      const faktor = def?.faktorKeDasar ? Number(def.faktorKeDasar) : 1;
      const usedBase = getProductCartQtyInBaseUnit(cart, found.id);
      const stokTersedia = Number(found.stokCache);

      if (usedBase + faktor > stokTersedia) {
        toast.error(
          `Stok produk ${found.nama} sudah pas/maksimal di keranjang (${stokTersedia} ${found.satuanDasar}).`,
          "stockEmpty"
        );
        return;
      }

      const existingIdx = cart.findIndex(
        (c) => c.produkId === found.id && c.satuanProdukId === def?.id
      );

      if (existingIdx >= 0) {
        updateCartQty(existingIdx, cart[existingIdx].qty + 1);
      } else {
        setCart((prev) => [
          ...prev,
          {
            produkId: found.id,
            nama: found.nama,
            satuanDasar: found.satuanDasar,
            satuanProdukId: def?.id || "",
            namaSatuan: def?.namaSatuan || found.satuanDasar,
            hargaJual: def?.hargaJual || 0,
            qty: 1,
            availableSatuan: found.satuanProduk,
            stokCache: stokTersedia,
            isRefill: found.isRefill,
          },
        ]);
      }
      setIsScannerOpen(false);
      setSearchQuery("");
      playSound("scanSuccess");
    } else {
      // Barcode belum terdaftar -> Buka dialog untuk langsung daftarkan ke produk yang sudah ada!
      playSound("scanNotFound");
      setIsScannerOpen(false);
      setUnregisteredBarcode(clean);
      setAssignSearch("");
    }
  };

  const handleAssignBarcodeToProduct = async (productToAssign: ProductItem) => {
    if (!unregisteredBarcode) return;
    try {
      setIsAssigning(true);
      const res = await fetch(`/api/products/${productToAssign.id}/barcodes`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: unregisteredBarcode, source: "manual" }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Gagal menghubungkan kode ke produk ini");
        return;
      }

      // Update produk lokal & IndexedDB cache (mendukung mode offline)
      setProducts((prev) => {
        const next = prev.map((p) => {
          if (p.id !== productToAssign.id) return p;
          const prevCodes = p.barcodes || [];
          const hasCode = prevCodes.some((b) => b.code === unregisteredBarcode);
          return {
            ...p,
            barcode: p.barcode || unregisteredBarcode,
            barcodes: hasCode
              ? prevCodes
              : [...prevCodes, { id: `local-${Date.now()}`, code: unregisteredBarcode, source: "manual" }],
          };
        });
        import("@/lib/offline/offline-sync").then(({ cacheApiJson }) => {
          cacheApiJson("/api/products", { products: next }).catch(() => {});
        });
        return next;
      });

      // Otomatis masukkan barang ini ke keranjang belanja kasir!
      const def = productToAssign.satuanProduk.find((s) => s.isDefault) || productToAssign.satuanProduk[0];
      const existingIdx = cart.findIndex(
        (c) => c.produkId === productToAssign.id && c.satuanProdukId === def?.id
      );

      if (existingIdx >= 0) {
        const updated = [...cart];
        updated[existingIdx].qty += 1;
        setCart(updated);
      } else {
        setCart((prev) => [
          ...prev,
          {
            produkId: productToAssign.id,
            nama: productToAssign.nama,
            satuanDasar: productToAssign.satuanDasar,
            satuanProdukId: def?.id || "",
            namaSatuan: def?.namaSatuan || productToAssign.satuanDasar,
            hargaJual: def?.hargaJual || 0,
            qty: 1,
            availableSatuan: productToAssign.satuanProduk,
            stokCache: productToAssign.stokCache,
            isRefill: productToAssign.isRefill,
          },
        ]);
      }

      const assignedBarcode = unregisteredBarcode;
      setUnregisteredBarcode(null);
      toast.success(
        `Barcode ${assignedBarcode} berhasil didaftarkan ke "${productToAssign.nama}" dan ditambahkan ke keranjang.`,
        "productAdded"
      );
    } catch (err: any) {
      toast.error(err.message || "Terjadi kesalahan saat menghubungkan barcode");
    } finally {
      setIsAssigning(false);
    }
  };

  const clearCart = () => {
    if (cart.length > 0) {
      setIsClearCartConfirmOpen(true);
    }
  };

  const confirmClearCart = () => {
    setCart([]);
    setDiskonPersen(0);
    setUangDiterima(0);
    setSelectedMember(null);
    initTransactionSession();
    setIsClearCartConfirmOpen(false);
  };

  const promoEval = evaluateCartPromos(
    cart.map((it) => ({
      produkId: it.produkId,
      kategoriId: products.find((p) => p.id === it.produkId)?.kategori?.id ?? null,
      satuanProdukId: it.satuanProdukId,
      nama: it.nama,
      hargaJual: it.hargaJual,
      qty: it.qty,
    })),
    promos
  );

  const subtotal = cart.reduce((sum, item) => sum + Math.round(item.qty * item.hargaJual), 0);
  const diskonNominal = Math.round((subtotal * diskonPersen) / 100);
  const subtotalSetelahDiskon = Math.max(0, subtotal - diskonNominal - promoEval.totalPromoDiscount);

  const hitungPembulatan = (val: number, aturan: string) => {
    if (aturan === "BULAT_100") {
      const sisa = val % 100;
      return sisa === 0 ? 0 : sisa >= 50 ? 100 - sisa : -sisa;
    }
    if (aturan === "BULAT_500") {
      const sisa = val % 500;
      return sisa === 0 ? 0 : sisa >= 250 ? 500 - sisa : -sisa;
    }
    return 0;
  };

  const pembulatan = hitungPembulatan(subtotalSetelahDiskon, storeInfo.pembulatan || "BULAT_0");
  const grandTotal = subtotalSetelahDiskon + pembulatan;
  const kembalian = uangDiterima >= grandTotal ? uangDiterima - grandTotal : 0;
  const isUangKurang = metodeBayar === "TUNAI" && uangDiterima < grandTotal;

  // Minta nominal QR dari server saat dialog pembayaran QRIS dinamis dibuka.
  // Nominal QR memakai `amount` dari server (bisa +offset), BUKAN grandTotal langsung.
  useEffect(() => {
    if (
      !isPayModalOpen ||
      metodeBayar !== "TRANSFER" ||
      qrisMode !== "DINAMIS" ||
      !isValidQrisPayload(storeInfo?.qrisPayload)
    ) {
      setQrisIntent(null);
      setQrisIntentStatus(null);
      setQrisIntentError(null);
      setQrisIntentLoading(false);
      return;
    }

    let active = true;
    let createdId: string | null = null;
    setQrisIntentLoading(true);
    setQrisIntent(null);
    setQrisIntentStatus(null);
    setQrisIntentError(null);

    fetch("/api/qris/intents", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ total: grandTotal }),
    })
      .then(async (res) => {
        const data = await res.json().catch(() => null);
        if (!res.ok) throw new Error(data?.error || "Gagal membuat intent QRIS");
        const intent = data as QrisIntentInfo;
        createdId = intent.id;
        if (!active) return;
        setQrisIntent(intent);
        setQrisIntentStatus("PENDING");
        setQrisSecondsLeft(secondsUntil(intent.expiresAt));
      })
      .catch((e) => {
        if (active) setQrisIntentError(e instanceof Error ? e.message : "Deteksi otomatis tidak tersedia");
      })
      .finally(() => {
        if (active) setQrisIntentLoading(false);
      });

    return () => {
      active = false;
      // Bebaskan nominal PENDING saat dialog ditutup / keranjang berubah.
      if (createdId) {
        fetch(`/api/qris/intents/${createdId}`, { method: "DELETE", keepalive: true }).catch(() => {});
      }
    };
  }, [isPayModalOpen, metodeBayar, qrisMode, grandTotal, storeInfo?.qrisPayload]);

  // Status perangkat notifikasi (heartbeat HP merchant).
  useEffect(() => {
    if (!isPayModalOpen || metodeBayar !== "TRANSFER" || qrisMode !== "DINAMIS") return;
    let active = true;
    fetch("/api/qris/device-status", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (active) setQrisDeviceOnline(Boolean(d?.online));
      })
      .catch(() => {
        if (active) setQrisDeviceOnline(false);
      });
    return () => {
      active = false;
    };
  }, [isPayModalOpen, metodeBayar, qrisMode]);

  // Hitung mundur masa berlaku intent.
  useEffect(() => {
    if (!qrisIntent) {
      setQrisSecondsLeft(0);
      return;
    }
    const tick = () => setQrisSecondsLeft(secondsUntil(qrisIntent.expiresAt));
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [qrisIntent]);

  useEffect(() => {
    let active = true;
    const rawPayload = storeInfo?.qrisPayload;
    if (!isPayModalOpen || metodeBayar !== "TRANSFER") {
      setQrisDataUrl(null);
      return;
    }

    const generateFromPayload = async (payloadStr: string, amount?: number) => {
      const targetPayload =
        amount !== undefined
          ? convertStaticQrisToDynamic(payloadStr, amount)
          : payloadStr.trim();

      const url = await QRCode.toDataURL(targetPayload, {
        width: 560,
        margin: 2,
        color: { dark: "#0F172A", light: "#FFFFFF" },
      });
      if (active) setQrisDataUrl(url);
    };

    if (qrisMode === "DINAMIS" && !qrisIntent && !qrisIntentError) {
      setQrisDataUrl(null);
      return;
    }

    if (isValidQrisPayload(rawPayload)) {
      generateFromPayload(
        rawPayload,
        qrisMode === "DINAMIS" ? qrisIntent?.amount ?? grandTotal : undefined
      ).catch(() => {
        if (active) setQrisDataUrl(null);
      });
    } else if (storeInfo?.qrisStaticImage) {
      // Fallback: jika baru foto QRIS yang tersimpan tanpa string payload, decode otomatis dari gambar
      (async () => {
        const tempId = `kasir-qris-decode-${Date.now()}`;
        const tempEl = document.createElement("div");
        tempEl.id = tempId;
        tempEl.style.display = "none";
        document.body.appendChild(tempEl);
        try {
          const blobRes = await fetch(storeInfo.qrisStaticImage);
          const blob = await blobRes.blob();
          const file = new File([blob], "qris.jpg", { type: blob.type || "image/jpeg" });
          const { Html5Qrcode } = await import("html5-qrcode");
          const scanner = new Html5Qrcode(tempId);
          const decoded = await scanner.scanFile(file, false);
          scanner.clear();
          if (decoded && isValidQrisPayload(decoded) && active) {
            setStoreInfo((prev: any) => ({ ...prev, qrisPayload: decoded.trim() }));
            await generateFromPayload(
              decoded.trim(),
              qrisMode === "DINAMIS" ? qrisIntent?.amount ?? grandTotal : undefined
            );
            return;
          }
        } catch {
          // ignore
        } finally {
          tempEl.remove();
        }
        if (active) setQrisDataUrl(null);
      })();
    } else {
      setQrisDataUrl(null);
    }

    return () => {
      active = false;
    };
  }, [
    isPayModalOpen,
    metodeBayar,
    qrisMode,
    grandTotal,
    qrisIntent?.amount,
    qrisIntentError,
    storeInfo?.qrisPayload,
    storeInfo?.qrisStaticImage,
  ]);

  // Status perangkat untuk Quick QRIS.
  useEffect(() => {
    if (!isQuickQrisOpen) return;
    let active = true;
    fetch("/api/qris/device-status", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (active) setQuickQrisDeviceOnline(Boolean(d?.online));
      })
      .catch(() => {
        if (active) setQuickQrisDeviceOnline(false);
      });
    return () => {
      active = false;
    };
  }, [isQuickQrisOpen]);

  useEffect(() => {
    let active = true;
    const rawPayload = storeInfo?.qrisPayload;
    const qrAmount = quickQrisIntent?.amount ?? quickQrisAmount;
    if (!isQuickQrisOpen || !quickQrisConfirmed || qrAmount <= 0 || !isValidQrisPayload(rawPayload)) {
      setQuickQrisDataUrl(null);
      return;
    }

    const dynamicPayload = convertStaticQrisToDynamic(rawPayload, qrAmount);
    QRCode.toDataURL(dynamicPayload, {
      width: 560,
      margin: 2,
      color: { dark: "#0F172A", light: "#FFFFFF" },
    })
      .then((url) => {
        if (active) setQuickQrisDataUrl(url);
      })
      .catch(() => {
        if (active) setQuickQrisDataUrl(null);
      });

    return () => {
      active = false;
    };
  }, [isQuickQrisOpen, quickQrisConfirmed, quickQrisIntent, quickQrisAmount, storeInfo?.qrisPayload]);

  useEffect(() => {
    if (!quickQrisIntent) {
      setQuickQrisSecondsLeft(0);
      return;
    }
    const tick = () => setQuickQrisSecondsLeft(secondsUntil(quickQrisIntent.expiresAt));
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [quickQrisIntent]);

  const resetQuickQrisState = () => {
    setIsQuickQrisOpen(false);
    setQuickQrisConfirmed(false);
    setQuickQrisAmount(0);
    setQuickQrisBuktiKey(null);
    setQuickQrisSecondsLeft(0);
    setQuickQrisSecondsTotal(0);
    setQuickQrisIntent(null);
    setQuickQrisIntentStatus(null);
    setQuickQrisIntentError(null);
    setQuickQrisCreating(false);
    quickQrisAutoDone.current = false;
  };

  const handleCreateQuickQrisIntent = async () => {
    if (quickQrisAmount <= 0) return;
    setQuickQrisCreating(true);
    setQuickQrisIntentError(null);
    setQuickQrisIntent(null);
    setQuickQrisIntentStatus(null);
    setQuickQrisBuktiKey(null);
    quickQrisAutoDone.current = false;
    try {
      const res = await fetch("/api/qris/intents", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ total: quickQrisAmount }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) throw new Error(data?.error || "Gagal membuat QRIS otomatis");
      const intent = data as QrisIntentInfo;
      setQuickQrisIntent(intent);
      setQuickQrisIntentStatus("PENDING");
      setQuickQrisSecondsLeft(secondsUntil(intent.expiresAt));
      setQuickQrisSecondsTotal(secondsUntil(intent.expiresAt));
      setQuickQrisConfirmed(true);
      playSound("info");
    } catch (err: any) {
      setQuickQrisIntentError(err?.message || "Gagal membuat QRIS otomatis");
      // Tetap tampilkan QR dari nominal manual agar konfirmasi manual dengan bukti bisa dipakai.
      setQuickQrisConfirmed(true);
      playSound("error");
    } finally {
      setQuickQrisCreating(false);
    }
  };

  const handleSaveQuickQris = async (qrisIntentId?: string) => {
    const amountToUse = quickQrisIntent?.baseTotal ?? quickQrisAmount;
    if (!qrisIntentId && (!quickQrisBuktiKey || amountToUse <= 0)) return;
    setQuickQrisSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/transactions/quick-qris", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          amount: amountToUse,
          buktiKey: quickQrisBuktiKey,
          ...(qrisIntentId ? { qrisIntentId } : {}),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal menyimpan transaksi Quick QRIS");

      setCompletedTrx(data.transaksi);
      resetQuickQrisState();
      setIsStrukOpen(true);
      playSound("paymentSuccess");
    } catch (err: any) {
      setError(err?.message || "Gagal menyimpan transaksi Quick QRIS");
      playSound("error");
    } finally {
      setQuickQrisSaving(false);
    }
  };

  // Polling status intent Quick QRIS. Saat PAID -> selesaikan transaksi otomatis.
  useEffect(() => {
    if (!isQuickQrisOpen || !quickQrisIntent || quickQrisIntentStatus !== "PENDING") return;
    let stopped = false;

    const poll = async () => {
      try {
        const res = await fetch(`/api/qris/intents/${quickQrisIntent.id}`, { cache: "no-store" });
        if (!res.ok || stopped) return;
        const data = await res.json();
        if (data.status === "PAID") {
          stopped = true;
          setQuickQrisIntentStatus("PAID");
          if (!quickQrisAutoDone.current) {
            quickQrisAutoDone.current = true;
            playSound("paymentSuccess");
            await handleSaveQuickQris(quickQrisIntent.id);
          }
        } else if (data.status === "EXPIRED" || data.status === "CANCELLED") {
          setQuickQrisIntentStatus(data.status);
        }
      } catch {
        // diamkan; polling berikutnya mencoba lagi
      }
    };

    const timer = setInterval(poll, 2500);
    return () => {
      stopped = true;
      clearInterval(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isQuickQrisOpen, quickQrisIntent, quickQrisIntentStatus]);

  const refillItems = cart.filter((it) => it.isRefill ?? isRefillProduct(it.nama));

  const openPaymentModal = () => {
    if (cart.length === 0) return;
    setUangDiterima(grandTotal);
    setRefillStatus("PENDING");
    setError(null);
    setIsPayModalOpen(true);
    playSound("click");
  };

  const handleCheckout = async (pin?: string, qrisIntentId?: string) => {
    if (cart.length === 0) return;
    if (refillItems.length > 0 && refillStatus === "PENDING") {
      setError("Harap konfirmasi apakah tabung gas / galon kosong sudah dikembalikan.");
      playSound("error");
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const payload = {
        idempotencyKey,
        memberId: metodeBayar === "KASBON" || selectedMember ? selectedMember?.id : null,
        items: cart.map((it) => ({
          produkId: it.produkId,
          satuanProdukId: it.satuanProdukId,
          nama: it.nama,
          harga: Number(it.hargaJual),
          qty: Number(it.qty),
          subtotal: Math.round(Number(it.qty) * Number(it.hargaJual)),
        })),
        diskon: diskonNominal,
        metodePembayaran: metodeBayar,
        uangDiterima: metodeBayar === "TUNAI" ? uangDiterima : grandTotal,
        pinOwner: pin || cachedPinOwner,
        buktiKey: metodeBayar === "TRANSFER" ? transferBuktiKey : null,
        qrisIntentId: qrisIntentId || null,
        refillDikembalikan: refillItems.length > 0 ? refillStatus : null,
      };

      const res = await fetch("/api/transactions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok) {
        if (data.error && data.error.includes("PIN Pemilik")) {
          setIsPinModalOpen(true);
          playSound("info");
          setSubmitting(false);
          return;
        }
        throw new Error(data.error || "Gagal memproses transaksi");
      }

      const isOfflineTrx =
        Boolean(data?.isOfflineQueued) || res.headers.get("X-Offline-Queued") === "true";

      const completed = isOfflineTrx
        ? {
            ...data.transaksi,
            subtotal: data.transaksi?.subtotal || subtotal,
            diskon: data.transaksi?.diskon ?? diskonNominal,
            pembulatan: data.transaksi?.pembulatan ?? pembulatan,
            total: data.transaksi?.total || grandTotal,
            items: cart.map((it) => ({
              produkId: it.produkId,
              satuanProdukId: it.satuanProdukId,
              namaSnapshot: it.nama,
              satuanSnapshot: it.namaSatuan,
              qty: it.qty,
              hargaSatuan: it.hargaJual,
              hargaJualSnapshot: it.hargaJual,
              subtotal: Math.round(it.qty * it.hargaJual),
            })),
            pembayaran: [
              {
                metode: metodeBayar,
                jumlah: grandTotal,
                uangDiterima: metodeBayar === "TUNAI" ? uangDiterima : grandTotal,
                kembalian: metodeBayar === "TUNAI" ? kembalian : 0,
              },
            ],
            ...(selectedMember
              ? { member: { id: selectedMember.id, nama: selectedMember.nama } }
              : {}),
          }
        : data.transaksi;

      setCompletedTrx(completed);
      setIsPayModalOpen(false);
      setIsMobileCartOpen(false);
      setIsStrukOpen(true);
      setCart([]);
      setTransferBuktiKey(null);
      setRefillStatus("PENDING");
      setDiskonPersen(0);
      setUangDiterima(0);
      setSelectedMember(null);
      setCachedPinOwner(undefined);
      initTransactionSession();
      loadInitialData();
      playSound("transactionSuccess");
    } catch (err: any) {
      setError(err.message);
      playSound("error");
    } finally {
      setSubmitting(false);
    }
  };

  // Polling status intent pada dialog pembayaran QRIS utama.
  useEffect(() => {
    if (!isPayModalOpen || !qrisIntent || qrisIntentStatus !== "PENDING") return;
    let stopped = false;
    let handled = false;

    const poll = async () => {
      try {
        const res = await fetch(`/api/qris/intents/${qrisIntent.id}`, { cache: "no-store" });
        if (!res.ok || stopped) return;
        const data = await res.json();
        if (data.status === "PAID") {
          stopped = true;
          setQrisIntentStatus("PAID");
          if (!handled) {
            handled = true;
            playSound("paymentSuccess");
            await handleCheckout(undefined, qrisIntent.id);
          }
        } else if (data.status === "EXPIRED" || data.status === "CANCELLED") {
          setQrisIntentStatus(data.status);
        }
      } catch {
        // diamkan; polling berikutnya mencoba lagi
      }
    };

    const timer = setInterval(poll, 2500);
    return () => {
      stopped = true;
      clearInterval(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isPayModalOpen, qrisIntent, qrisIntentStatus]);

  /* ─── RENDER ───────────────────────────────────────────────── */
  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    if (params.get("qris") === "1") {
      setQuickQrisAmount(0);
      setQuickQrisConfirmed(false);
      setQuickQrisIntent(null);
      setQuickQrisIntentStatus(null);
      setQuickQrisIntentError(null);
      setQuickQrisBuktiKey(null);
      setQuickQrisSecondsLeft(0);
      quickQrisAutoDone.current = false;
      setIsQuickQrisOpen(true);
    }
  }, []);

  return (
    <section className="flex h-full min-h-0 w-full flex-col overflow-hidden bg-white text-slate-900 lg:flex-row">
      <div className="flex min-h-0 min-w-0 flex-1 flex-col p-4">
        <div className="flex shrink-0 items-center gap-2">
          <label className="flex h-10 min-w-0 flex-1 items-center gap-2 rounded-xl bg-slate-50 pl-3 pr-1.5 focus-within:ring-1 focus-within:ring-slate-300">
            <Search className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
            <input
              ref={searchInputRef}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  const code = searchQuery.trim();
                  const found = products.find(
                    (x) =>
                      (x.barcode && x.barcode.trim() === code) ||
                      x.barcodes?.some((b) => b.code.trim() === code)
                  );
                  if (found) {
                    handleBarcodeScanned(code);
                    setSearchQuery("");
                  }
                }
              }}
              placeholder="Cari barang atau scan barcode"
              aria-label="Cari barang"
              name="cari-barang"
              type="text"
              inputMode="search"
              enterKeyHint="search"
              autoComplete="off"
              autoCorrect="off"
              autoCapitalize="off"
              spellCheck={false}
              data-lpignore="true"
              data-form-type="other"
              className="min-w-0 flex-1 appearance-none rounded-none border-0 bg-transparent text-sm shadow-none outline-none selection:bg-slate-200 placeholder:text-slate-400 [&:-webkit-autofill]:shadow-[inset_0_0_0_1000px_#f8fafc] [&:-webkit-autofill]:[-webkit-text-fill-color:#0f172a]"
            />
            {searchQuery && (
              <button
                type="button"
                aria-label="Hapus pencarian"
                onClick={() => setSearchQuery("")}
                className="rounded-md p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
            <button
              type="button"
              aria-label="Scan barcode"
              onClick={() => {
                setIsScannerOpen(true);
                playSound("click");
              }}
              className="rounded-md p-1 text-slate-500 hover:bg-slate-100"
            >
              <ScanLine className="h-[18px] w-[18px]" />
            </button>
          </label>
        </div>

        <div className="-mx-4 mt-3 flex shrink-0 gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {(
            [
              ["Semua", null],
              ["Favorit", favoriteIds.length || null],
              ...(hargaNaikCount > 0
                ? ([["Harga Naik", hargaNaikCount]] as [string, number | null][])
                : []),
              ...categories.map((c) => [c.nama, null] as [string, number | null]),
            ] as [string, number | null][]
          ).map(([cat, n2]) => (
            <button
              key={cat}
              type="button"
              onClick={() => {
                setSelectedCategory(cat);
                playSound("click");
              }}
              className={`shrink-0 whitespace-nowrap rounded-full border px-4 py-1.5 text-sm transition-colors ${
                selectedCategory === cat
                  ? "border-slate-900 bg-slate-900 text-white"
                  : "border-slate-200 text-slate-600 hover:bg-slate-50"
              }`}
            >
              {cat === "Favorit" ? "★ Favorit" : cat}
              {n2 != null && (
                <span
                  className={`ml-1.5 rounded-full px-1.5 text-xs ${
                    selectedCategory === cat ? "bg-white/20" : "bg-amber-100 text-amber-800"
                  }`}
                >
                  {n2}
                </span>
              )}
            </button>
          ))}
        </div>

        <div
          data-scroll
          className="mt-3 min-h-0 flex-1 overflow-y-auto pb-8 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {loadingProducts ? (
            <KasirGridSkeleton count={12} />
          ) : filteredProducts.length === 0 ? (
            <p className="py-16 text-center text-sm text-slate-400">Barang tidak ditemukan</p>
          ) : (
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-3 xl:grid-cols-4">
              {filteredProducts.map((p) => {
                const Icon = CATEGORY_ICONS[p.kategori?.nama ?? ""] ?? Package;
                const defaultSatuan =
                  p.satuanProduk.find((s) => s.isDefault) || p.satuanProduk[0];
                const harga = Number(defaultSatuan?.hargaJual) || 0;
                const unitName = defaultSatuan?.namaSatuan || p.satuanDasar || "pcs";
                const stok = Number(p.stokCache);
                const out = stok <= 0;
                const multi = (p.satuanProduk?.length || 0) > 1;
                const usedBase = getProductCartQtyInBaseUnit(cart, p.id);
                const sel = usedBase > 0;
                const isStokPas = usedBase >= stok;
                const lineIdx = cart.findIndex(
                  (c) =>
                    c.produkId === p.id &&
                    c.satuanProdukId === (defaultSatuan?.id || c.satuanProdukId)
                );
                const line = lineIdx >= 0 ? cart[lineIdx] : null;
                const fav = favoriteIds.includes(p.id);

                return (
                  <div
                    key={p.id}
                    role="button"
                    tabIndex={out ? -1 : 0}
                    onClick={() => {
                      if (out) return;
                      if (multi) openProductConfig(p);
                      else if (!isStokPas) handleQuickAdd({ stopPropagation: () => {} } as any, p);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        if (out) return;
                        if (multi) openProductConfig(p);
                        else if (!isStokPas)
                          handleQuickAdd({ stopPropagation: () => {} } as any, p);
                      }
                    }}
                    className={`relative flex min-w-0 cursor-pointer flex-col rounded-2xl border p-3 transition-all duration-200 ease-out active:scale-[0.98] ${
                      sel ? "border-slate-900" : "border-slate-100 hover:border-slate-300"
                    } ${out ? "opacity-50" : ""}`}
                  >
                    <div className="flex items-start justify-between">
                      <span className="text-slate-300" title={p.kategori?.nama || "Lainnya"}>
                        <Icon className="h-4 w-4" strokeWidth={1.5} />
                      </span>
                      <div className="flex items-center gap-1.5">
                        {sel && (
                          <span
                            key={formatDecimal(usedBase)}
                            className="flex h-5 min-w-5 animate-in items-center justify-center rounded-full bg-slate-900 px-1 text-[11px] font-medium leading-none text-white duration-200 fade-in zoom-in-50"
                          >
                            {formatDecimal(usedBase)}
                          </span>
                        )}
                        <button
                          type="button"
                          aria-label="Favorit"
                          aria-pressed={fav}
                          onClick={(e) => {
                            e.stopPropagation();
                            toggleFavorite(p.id);
                          }}
                          className={`text-base leading-none transition-colors duration-200 ${
                            fav ? "text-amber-400" : "text-slate-200 hover:text-amber-300"
                          }`}
                        >
                          ★
                        </button>
                      </div>
                    </div>

                    <p className="mt-2 break-words text-sm leading-snug">{p.nama}</p>
                    <p
                      className={`mt-1.5 text-base font-semibold ${
                        harga ? "" : "text-slate-300"
                      }`}
                    >
                      {harga ? formatRupiah(harga) : "Harga belum diatur"}
                    </p>
                    <div className="mt-2 flex min-h-8 flex-wrap items-center justify-between gap-1">
                      <div className="min-w-0">
                        <p className={`text-xs ${stok > 0 ? "text-slate-400" : "text-rose-400"}`}>
                          {stok > 0 ? `Stok ${formatDecimal(stok)}` : "Stok habis"}
                        </p>
                      </div>
                      {!out &&
                        harga > 0 &&
                        (line && !multi ? (
                          <div
                            onClick={(e) => e.stopPropagation()}
                            className="flex animate-in items-center rounded-full bg-slate-50 duration-150 fade-in zoom-in-95"
                          >
                            <button
                              type="button"
                              aria-label="Kurangi"
                              onClick={() => {
                                const step = line.qty % 1 !== 0 ? 0.25 : 1;
                                updateCartQty(lineIdx, line.qty - step);
                              }}
                              className="flex h-8 w-8 items-center justify-center rounded-full text-slate-600 hover:bg-slate-100"
                            >
                              −
                            </button>
                            <span className="min-w-5 text-center text-sm font-medium">
                              {formatDecimal(line.qty)}
                            </span>
                            <button
                              type="button"
                              aria-label="Tambah"
                              disabled={isStokPas}
                              onClick={() => {
                                const step = line.qty % 1 !== 0 ? 0.25 : 1;
                                updateCartQty(lineIdx, line.qty + step);
                              }}
                              className="flex h-8 w-8 items-center justify-center rounded-full text-slate-600 hover:bg-slate-100 disabled:text-slate-300"
                            >
                              +
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            aria-label={multi ? "Pilih satuan" : "Tambah"}
                            onClick={(e) => {
                              e.stopPropagation();
                              if (multi) openProductConfig(p);
                              else if (!isStokPas)
                                handleQuickAdd({ stopPropagation: () => {} } as any, p);
                            }}
                            className="flex h-8 w-8 items-center justify-center rounded-full border border-slate-200 text-slate-600 hover:bg-slate-50"
                          >
                            +
                          </button>
                        ))}
                    </div>
                    {!out && harga <= 0 && (
                      <span className="pointer-events-none absolute bottom-2 right-2 text-[11px] text-amber-700">
                        {unitName}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          )}

        </div>

        {/* Bar keranjang mobile: di luar area scroll supaya selalu terlihat */}
        {cart.length > 0 && (
          <button
            type="button"
            onClick={() => setIsMobileCartOpen(true)}
            className="mb-4 mt-3 flex h-12 w-full shrink-0 animate-in items-center justify-between gap-3 rounded-2xl bg-slate-900 px-4 text-sm font-medium text-white transition-transform duration-300 fade-in slide-in-from-bottom-2 active:scale-[0.98] lg:hidden"
          >
            <span className="min-w-0 truncate">Keranjang · {cart.length} item</span>
            <span className="shrink-0 tabular-nums">{formatRupiah(grandTotal)}</span>
          </button>
        )}
      </div>

      <aside
        className={`fixed inset-0 z-50 flex min-h-0 flex-col bg-white transition-[transform,visibility] duration-300 ease-[cubic-bezier(.32,.72,0,1)] motion-reduce:transition-none lg:visible lg:static lg:w-[22rem] lg:shrink-0 lg:translate-y-0 lg:border-l lg:border-slate-100 lg:transition-none ${
          isMobileCartOpen ? "visible translate-y-0" : "invisible translate-y-full"
        }`}
      >
        <div className="flex shrink-0 items-center justify-between px-4 pt-4 lg:hidden">
          <p className="text-base font-semibold">Keranjang</p>
          <button
            type="button"
            aria-label="Tutup"
            onClick={() => setIsMobileCartOpen(false)}
            className="text-2xl leading-none text-slate-400"
          >
            ×
          </button>
        </div>

        <div className="shrink-0 space-y-2 p-4">
          <div className="relative">
            <button
              type="button"
              aria-expanded={isCustomerModalOpen}
              aria-haspopup="listbox"
              onClick={() => {
                setIsCustomerModalOpen((v) => !v);
                setCustomerSearchQuery("");
              }}
              className="h-10 w-full min-w-0 rounded-lg border border-slate-200 bg-white px-3 text-left text-sm outline-none focus:border-slate-900"
            >
              <span className="flex items-center justify-between gap-2">
                <span className={`truncate ${selectedMember ? "" : "text-slate-400"}`}>
                  {selectedMember ? selectedMember.nama : "Pelanggan Umum"}
                </span>
                <ChevronDown
                  className={`h-4 w-4 shrink-0 text-slate-400 transition-transform ${
                    isCustomerModalOpen ? "rotate-180" : ""
                  }`}
                />
              </span>
            </button>

            {isCustomerModalOpen &&
              (() => {
                const query = customerSearchQuery.trim().toLowerCase();
                const filteredMembers = members.filter((m) => {
                  if (!query) return true;
                  const matchNama = m.nama.toLowerCase().includes(query);
                  const matchTelp = m.telepon ? m.telepon.toLowerCase().includes(query) : false;
                  return matchNama || matchTelp;
                });
                const showUmum =
                  !query || "pembeli umum".includes(query) || "umum".includes(query);

                return (
                  <div className="absolute left-0 right-0 top-[calc(100%+0.375rem)] z-50 rounded-xl border border-slate-200 bg-white p-3 shadow-xl">
                    <div className="mb-2 flex items-center justify-between">
                      <span className="text-sm font-medium">Pilih pelanggan</span>
                      <Link
                        href="/pelanggan"
                        className="text-xs text-slate-500 underline hover:text-slate-900"
                      >
                        Kelola
                      </Link>
                    </div>
                    <label className="flex h-9 items-center gap-2 rounded-lg bg-slate-50 px-2.5">
                      <Search className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
                      <input
                        value={customerSearchQuery}
                        onChange={(e) => setCustomerSearchQuery(e.target.value)}
                        placeholder="Cari nama atau no HP"
                        aria-label="Cari pelanggan"
                        autoFocus
                        className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-slate-400"
                      />
                    </label>
                    <div className="mt-2 max-h-56 overflow-y-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                      {showUmum && (
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedMember(null);
                            setIsCustomerModalOpen(false);
                            setCustomerSearchQuery("");
                          }}
                          className={`flex w-full items-center justify-between gap-3 border-b border-slate-100 py-2.5 text-left hover:bg-slate-50 ${
                            !selectedMember ? "font-medium" : ""
                          }`}
                        >
                          <span className="text-sm">Pembeli Umum</span>
                          {!selectedMember && (
                            <span className="text-xs text-slate-500">Dipilih</span>
                          )}
                        </button>
                      )}
                      {filteredMembers.map((m) => (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => {
                            setSelectedMember(m);
                            setIsCustomerModalOpen(false);
                            setCustomerSearchQuery("");
                          }}
                          className={`flex w-full items-center justify-between gap-3 border-b border-slate-100 py-2.5 text-left hover:bg-slate-50 ${
                            selectedMember?.id === m.id ? "font-medium" : ""
                          }`}
                        >
                          <span className="min-w-0">
                            <span className="block truncate text-sm">{m.nama}</span>
                            <span className="block text-xs text-slate-400">
                              {m.telepon ? `${m.telepon} · ` : ""}Utang{" "}
                              {formatRupiah(m.saldoUtangCache)}
                            </span>
                          </span>
                          {selectedMember?.id === m.id && (
                            <span className="shrink-0 text-xs text-slate-500">Dipilih</span>
                          )}
                        </button>
                      ))}
                      {!showUmum && filteredMembers.length === 0 && (
                        <p className="py-6 text-center text-sm text-slate-400">
                          Pelanggan tidak ditemukan
                        </p>
                      )}
                    </div>
                  </div>
                );
              })()}
          </div>

          <button
            type="button"
            onClick={() => {
              setIsScannerOpen(true);
              playSound("click");
            }}
            className="flex h-10 w-full items-center justify-center gap-2 rounded-xl border border-slate-200 text-sm text-slate-600 hover:bg-slate-50"
          >
            <Barcode className="h-4 w-4" />
            Scan barcode barang
          </button>
        </div>

        <div
          data-scroll
          className="min-h-0 flex-1 overflow-y-auto border-t border-slate-100 px-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {cart.length ? (
            cart.map((item, idx) => {
              const sat = item.availableSatuan?.find((s) => s.id === item.satuanProdukId);
              const faktor = sat?.faktorKeDasar ? Number(sat.faktorKeDasar) : 1;
              const otherBase = getProductCartQtyInBaseUnit(cart, item.produkId, idx);
              const isMaxForThis = (item.qty + 1) * faktor + otherBase > item.stokCache;
              const step = item.qty % 1 !== 0 ? 0.25 : 1;
              const promo = promoEval.itemPromos[`${item.produkId}:${item.satuanProdukId}`];

              return (
                <div key={idx} className="animate-in border-b border-slate-100 py-3 duration-200 fade-in slide-in-from-bottom-1">
                  <div className="flex items-start justify-between gap-3">
                    <p className="text-sm leading-snug">{item.nama}</p>
                    <p className="shrink-0 text-sm font-medium">
                      {formatRupiah(Math.round(item.qty * item.hargaJual))}
                    </p>
                  </div>
                  {item.note && (
                    <p className="mt-0.5 text-xs italic text-slate-400">{item.note}</p>
                  )}
                  <div className="mt-1.5 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-xs text-slate-400">
                        {formatRupiah(item.hargaJual)} / {item.namaSatuan}
                      </p>
                      <div className="mt-0.5 flex flex-wrap items-center gap-1">
                        {item.hargaNaik && (
                          <span className="inline-flex items-center gap-0.5 rounded-full bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-700">
                            <TrendingUp className="h-2.5 w-2.5" />
                            Harga Naik
                          </span>
                        )}
                        {promo && (
                          <span className="inline-flex items-center gap-0.5 rounded-full bg-emerald-50 px-1.5 py-0.5 text-[10px] font-bold text-emerald-700">
                            <Gift className="h-2.5 w-2.5" />
                            {promo.badgeText}
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        aria-label="Kurangi"
                        onClick={() => updateCartQty(idx, item.qty - step)}
                        className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50"
                      >
                        −
                      </button>
                      <QtyStepperInput
                        value={item.qty}
                        widthClass="w-8"
                        onCommit={(nextQty) => updateCartQty(idx, nextQty)}
                      />
                      <button
                        type="button"
                        aria-label="Tambah"
                        disabled={isMaxForThis}
                        onClick={() => updateCartQty(idx, item.qty + step)}
                        className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 disabled:opacity-30"
                      >
                        +
                      </button>
                    </div>
                  </div>
                </div>
              );
            })
          ) : (
            <div className="flex h-full flex-col items-center justify-center py-10 text-center text-slate-300">
              <ShoppingBag className="h-12 w-12" />
              <p className="mt-3 text-sm">Keranjang kosong</p>
              <p className="mt-1 text-xs">Pilih barang dari katalog untuk memulai transaksi</p>
            </div>
          )}
        </div>

        <div className="shrink-0 border-t border-slate-100 px-4 pb-10 pt-4">
          <div className="flex items-baseline justify-between text-sm text-slate-500">
            <span>Subtotal</span>
            <span>{formatRupiah(subtotal)}</span>
          </div>
          {promoEval.totalPromoDiscount > 0 && (
            <div className="mt-1 flex items-baseline justify-between text-sm text-emerald-600">
              <span>Diskon Promo</span>
              <span>-{formatRupiah(promoEval.totalPromoDiscount)}</span>
            </div>
          )}
          {promoEval.bonusItems.length > 0 && (
            <div className="mt-1 flex items-start justify-between gap-2 text-sm text-emerald-600">
              <span>Bonus Gratis</span>
              <span className="text-right">
                {promoEval.bonusItems
                  .map((b) => `+${formatDecimal(b.qty)} ${b.nama}`)
                  .join(", ")}
              </span>
            </div>
          )}
          {pembulatan !== 0 && (
            <div className="mt-1 flex items-baseline justify-between text-sm text-slate-500">
              <span>Pembulatan</span>
              <span>
                {pembulatan > 0 ? "+" : ""}
                {formatRupiah(pembulatan)}
              </span>
            </div>
          )}
          <div className="mt-2 flex items-baseline justify-between">
            <span className="text-sm font-medium">Total</span>
            <span className="text-2xl font-bold">{formatRupiah(grandTotal)}</span>
          </div>
          <div className="mt-3 flex gap-2">
            <button
              type="button"
              disabled={!cart.length}
              onClick={clearCart}
              className="h-11 rounded-xl px-4 text-sm text-slate-500 hover:bg-slate-50 disabled:text-slate-300"
            >
              Kosongkan
            </button>
            <button
              type="button"
              disabled={!cart.length}
              onClick={openPaymentModal}
              className="h-11 flex-1 rounded-xl bg-slate-900 text-sm font-semibold text-white hover:bg-slate-700 disabled:bg-slate-200 disabled:text-slate-400"
            >
              Bayar
            </button>
          </div>
        </div>
      </aside>

      {/* ═══ MODAL: Config Produk ═══════════════════════════════ */}
      {configProduct && (() => {
        const currentConfigSat = configProduct.satuanProduk.find((s) => s.id === configSatuanId) || configProduct.satuanProduk[0];
        const currentConfigFaktor = currentConfigSat?.faktorKeDasar ? Number(currentConfigSat.faktorKeDasar) : 1;
        const existingConfigIdx = cart.findIndex(
          (c) => c.produkId === configProduct.id && c.satuanProdukId === currentConfigSat?.id && c.note === configNote
        );
        const otherConfigBase = getProductCartQtyInBaseUnit(cart, configProduct.id, existingConfigIdx >= 0 ? existingConfigIdx : undefined);
        const remainingConfigBase = Math.max(0, Number(configProduct.stokCache) - otherConfigBase);
        const maxConfigAllowedQty = remainingConfigBase / currentConfigFaktor;
        const isConfigAtMax = configQty >= maxConfigAllowedQty;

        return (
          <Sheet variant="sheet" onClose={() => setConfigProduct(null)} label="Pilih satuan">
            <div className="flex min-h-0 flex-col overflow-y-auto px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-5 sm:px-6 sm:pt-6">
              <div className="flex items-start gap-3">
                <div className="min-w-0 flex-1">
                  <p className="break-words text-base font-semibold leading-snug">
                    {configProduct.nama}
                  </p>
                  <p className="mt-0.5 text-xs text-slate-400">
                    Sisa stok: {formatDecimal(remainingConfigBase)} {configProduct.satuanDasar}
                  </p>
                </div>
                <button
                  type="button"
                  aria-label="Tutup"
                  onClick={() => setConfigProduct(null)}
                  className="-mr-1 -mt-1 p-1 text-2xl leading-none text-slate-400 hover:text-slate-600"
                >
                  ×
                </button>
              </div>

              <p className="mt-5 text-xs text-slate-400">
                Satuan
              </p>
              <div className="mt-2 flex flex-wrap gap-2">
                {configProduct.satuanProduk.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setConfigSatuanId(s.id)}
                    className={`rounded-full border px-3.5 py-1.5 text-sm transition-all duration-150 active:scale-95 ${
                      configSatuanId === s.id
                        ? "border-slate-900 bg-slate-900 text-white"
                        : "border-slate-200 text-slate-600 hover:bg-slate-50"
                    }`}
                  >
                    {s.namaSatuan} · {formatRupiah(s.hargaJual)}
                  </button>
                ))}
              </div>
              {currentConfigFaktor !== 1 && (
                <p className="mt-2 text-xs text-slate-400">
                  {currentConfigFaktor > 1
                    ? `1 ${currentConfigSat?.namaSatuan} = ${formatDecimal(currentConfigFaktor)} ${configProduct.satuanDasar}`
                    : `1 ${configProduct.satuanDasar} = ${formatDecimal(1 / currentConfigFaktor)} ${currentConfigSat?.namaSatuan}`}
                </p>
              )}

              <div className="mt-5 flex items-center justify-between gap-2">
                <p className="text-xs text-slate-400">
                  Jumlah
                </p>
                <span className="text-xs text-slate-400">
                  Maks {formatDecimal(maxConfigAllowedQty)} {currentConfigSat?.namaSatuan}
                </span>
              </div>
              <div className="mt-2 flex flex-wrap items-center gap-3">
                <div className="flex items-center rounded-full bg-slate-50 p-0.5">
                  <button
                    type="button"
                    aria-label="Kurangi"
                    onClick={() =>
                      setConfigQty(Math.max(0.25, configQty - (configQty <= 1 ? 0.25 : 1)))
                    }
                    className="flex h-9 w-9 items-center justify-center rounded-full text-lg text-slate-600 hover:bg-white"
                  >
                    −
                  </button>
                  <NumberInput
                    min={0.25}
                    max={maxConfigAllowedQty}
                    emptyFallback={1}
                    value={configQty}
                    onChange={(val) => {
                      setConfigQty(Math.max(0.25, Math.min(val, maxConfigAllowedQty)));
                    }}
                    className="w-12 bg-transparent text-center text-base font-medium outline-none"
                  />
                  <button
                    type="button"
                    aria-label="Tambah"
                    onClick={() => {
                      if (!isConfigAtMax) {
                        setConfigQty(
                          Math.min(maxConfigAllowedQty, configQty + (configQty < 1 ? 0.25 : 1))
                        );
                      }
                    }}
                    disabled={isConfigAtMax}
                    className="flex h-9 w-9 items-center justify-center rounded-full text-lg text-slate-600 hover:bg-white disabled:text-slate-300 disabled:hover:bg-transparent"
                  >
                    +
                  </button>
                </div>
                <div className="flex gap-1.5">
                  {[0.25, 0.5, 1, 2, 5]
                    .filter((amt) => amt <= maxConfigAllowedQty)
                    .map((amt) => (
                      <button
                        key={amt}
                        type="button"
                        onClick={() => setConfigQty(amt)}
                        className={`rounded-lg border px-2.5 py-1 text-sm transition-all duration-150 active:scale-95 ${
                          configQty === amt
                            ? "border-slate-900 text-slate-900"
                            : "border-slate-200 text-slate-500 hover:bg-slate-50"
                        }`}
                      >
                        {formatDecimal(amt)}
                      </button>
                    ))}
                </div>
              </div>

              <p className="mt-5 text-xs text-slate-400">
                Catatan (opsional)
              </p>
              <input
                value={configNote}
                onChange={(e) => setConfigNote(e.target.value)}
                placeholder="Contoh: bungkus terpisah"
                aria-label="Catatan"
                className="mt-2 h-11 w-full rounded-xl bg-slate-50 px-3 text-sm outline-none placeholder:text-slate-400 focus:ring-1 focus:ring-slate-300"
              />

              <div className="mt-5 flex items-baseline justify-between text-sm">
                <span className="text-slate-500">Subtotal</span>
                <span className="font-semibold">
                  {formatRupiah(
                    Math.round(
                      (Number(currentConfigSat?.hargaJual) || 0) *
                        (configQty > maxConfigAllowedQty ? 0 : configQty)
                    )
                  )}
                </span>
              </div>

              <div className="mt-4 flex gap-2">
                <button
                  type="button"
                  onClick={() => setConfigProduct(null)}
                  className="h-11 rounded-xl px-5 text-sm text-slate-500 transition-colors hover:bg-slate-50"
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={handleAddConfiguredProduct}
                  disabled={maxConfigAllowedQty <= 0 || configQty > maxConfigAllowedQty}
                  className="h-11 flex-1 rounded-xl bg-slate-900 text-sm font-semibold text-white transition-all duration-150 hover:bg-slate-700 active:scale-[0.98] disabled:bg-slate-200 disabled:text-slate-400"
                >
                  Tambah ke Keranjang
                </button>
              </div>
            </div>
          </Sheet>
        );
      })()}



      {/* ═══ MODAL: Pembayaran ══════════════════════════════════ */}
      {isPayModalOpen && (() => {
        const hasValidPayload = isValidQrisPayload(storeInfo?.qrisPayload);
        const hasStaticImg = Boolean(storeInfo?.qrisStaticImage);
        const activeQrisImg =
          qrisMode === "DINAMIS"
            ? hasValidPayload
              ? qrisDataUrl
              : null
            : hasValidPayload
            ? qrisDataUrl
            : hasStaticImg
            ? storeInfo.qrisStaticImage
            : null;
        const quickCash = Array.from(
          new Set([
            grandTotal,
            Math.ceil(grandTotal / 5000) * 5000,
            Math.ceil(grandTotal / 10000) * 10000,
            Math.ceil(grandTotal / 50000) * 50000,
          ])
        )
          .filter((x) => x >= grandTotal)
          .slice(0, 4);
        const metodeLabel: Record<"TUNAI" | "TRANSFER" | "KASBON", string> = {
          TUNAI: "Tunai",
          TRANSFER: "QRIS",
          KASBON: "Kasbon",
        };
        const closePay = () => {
          setIsPayModalOpen(false);
          setKasbonMemberSearch("");
        };
        const qrisTimer = `${String(Math.floor(qrisSecondsLeft / 60)).padStart(2, "0")}:${String(
          qrisSecondsLeft % 60
        ).padStart(2, "0")}`;

        return (
          <div
            className="fixed inset-0 z-[55] flex items-center justify-center bg-black/30 p-3 sm:p-4"
            onClick={closePay}
            role="dialog"
            aria-label="Pembayaran"
          >
            {isQrisZoomed && (
              <div
                className="fixed inset-0 z-[70] flex flex-col items-center justify-center bg-white p-6"
                onClick={(e) => {
                  e.stopPropagation();
                  setIsQrisZoomed(false);
                }}
                role="dialog"
                aria-label="QRIS untuk konsumen"
              >
                <p className="text-xs text-slate-400">Total Tagihan</p>
                <p className="mt-1 text-3xl font-semibold tabular-nums">
                  {formatRupiah(qrisIntent?.amount ?? grandTotal)}
                </p>
                <div className="mt-5 w-full max-w-[min(20rem,70dvh)] rounded-3xl border border-slate-100 p-4">
                  {activeQrisImg ? (
                    <img
                      src={activeQrisImg}
                      alt="Kode QRIS"
                      className="block w-full"
                    />
                  ) : (
                    <QrCode className="block h-full w-full text-slate-900" />
                  )}
                </div>
                <p className="mt-5 text-xs text-slate-400">Ketuk di mana saja untuk menutup</p>
              </div>
            )}

            <div
              className="flex max-h-full w-full max-w-sm flex-col overflow-hidden rounded-2xl bg-white shadow-xl sm:max-w-md"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="min-h-0 flex-1 overflow-y-auto p-4 sm:p-5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                  <p className="text-sm text-slate-500">Total bayar</p>
                  <p className="text-xl font-bold sm:text-2xl">{formatRupiah(grandTotal)}</p>
                </div>

                <div className="mt-4 grid grid-cols-3 gap-1 rounded-xl bg-slate-100 p-1">
                  {(["TUNAI", "TRANSFER", "KASBON"] as const).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => {
                        setMetodeBayar(m);
                        playSound("click");
                      }}
                      className={`h-9 rounded-lg text-sm ${
                        metodeBayar === m
                          ? "bg-white font-medium shadow-sm"
                          : "text-slate-500"
                      }`}
                    >
                      {metodeLabel[m]}
                    </button>
                  ))}
                </div>

                {metodeBayar === "TUNAI" && (
                  <div className="mt-4">
                    <input
                      type="number"
                      inputMode="numeric"
                      value={uangDiterima || ""}
                      onChange={(e) =>
                        setUangDiterima(e.target.value ? parseInt(e.target.value, 10) || 0 : 0)
                      }
                      placeholder="Uang diterima"
                      aria-label="Uang diterima"
                      className="h-11 w-full min-w-0 border-0 border-b border-slate-200 text-base outline-none focus:border-slate-900 sm:h-10 sm:text-sm"
                    />
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {quickCash.map((x) => (
                        <button
                          key={x}
                          type="button"
                          onClick={() => setUangDiterima(x)}
                          className="rounded-full border border-slate-200 px-3 py-1 text-xs text-slate-600 hover:bg-slate-50"
                        >
                          {x === grandTotal ? "Uang pas" : formatRupiah(x)}
                        </button>
                      ))}
                    </div>
                    <p className="mt-3 flex justify-between text-sm">
                      <span className="text-slate-500">
                        {uangDiterima > 0 && uangDiterima < grandTotal ? "Kurang" : "Kembalian"}
                      </span>
                      <span
                        className={`font-medium ${
                          uangDiterima > 0 && uangDiterima < grandTotal ? "text-rose-600" : ""
                        }`}
                      >
                        {formatRupiah(
                          uangDiterima > 0 && uangDiterima < grandTotal
                            ? grandTotal - uangDiterima
                            : Math.max(0, uangDiterima - grandTotal)
                        )}
                      </span>
                    </p>
                  </div>
                )}

                {metodeBayar === "TRANSFER" && (
                  <div className="mt-4">
                    <div className="mx-auto grid w-fit grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1">
                      {(["DINAMIS", "STATIS"] as const).map((mode) => (
                        <button
                          key={mode}
                          type="button"
                          onClick={() => setQrisMode(mode)}
                          className={`h-8 rounded-lg px-3 text-xs sm:text-sm ${
                            qrisMode === mode
                              ? "bg-white font-medium shadow-sm"
                              : "text-slate-500"
                          }`}
                        >
                          {mode === "DINAMIS" ? "QRIS Dinamis" : "QRIS Statis"}
                        </button>
                      ))}
                    </div>

                    {qrisMode === "DINAMIS" && (
                      <div className="mt-3 space-y-2">
                        {qrisIntentLoading && (
                          <p className="text-xs text-slate-400">Menyiapkan nominal QRIS...</p>
                        )}
                        {qrisIntentStatus === "PAID" ? (
                          <p className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2.5 text-xs font-medium text-emerald-700">
                            Pembayaran diterima. Menyelesaikan transaksi otomatis...
                          </p>
                        ) : qrisIntent &&
                          qrisIntentStatus !== "EXPIRED" &&
                          qrisIntentStatus !== "CANCELLED" ? (
                          <div className="flex items-start justify-between gap-3 rounded-xl border border-slate-200 px-3 py-2.5">
                            <div className="min-w-0">
                              <p className="text-sm">
                                Nominal QR {formatRupiah(qrisIntent.amount)}
                              </p>
                              {qrisIntent.offset > 0 && (
                                <p className="text-xs text-slate-400">
                                  Termasuk +{formatRupiah(qrisIntent.offset)} agar nominal unik.
                                </p>
                              )}
                            </div>
                            <span
                              className={`shrink-0 text-sm tabular-nums ${
                                qrisSecondsLeft ? "text-slate-500" : "text-rose-600"
                              }`}
                            >
                              {qrisSecondsLeft ? qrisTimer : "Kedaluwarsa"}
                            </span>
                          </div>
                        ) : !qrisIntentLoading &&
                          (qrisIntentStatus === "EXPIRED" ||
                            qrisIntentStatus === "CANCELLED" ||
                            (qrisIntent && qrisSecondsLeft <= 0)) ? (
                          <p className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2.5 text-xs font-medium text-amber-700">
                            QR kedaluwarsa. Tutup dialog lalu buka lagi untuk membuat QR baru.
                          </p>
                        ) : null}
                        {qrisIntentError && (
                          <p className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2.5 text-xs text-amber-700">
                            Deteksi otomatis tidak aktif. Gunakan konfirmasi manual dengan bukti.
                          </p>
                        )}
                        {qrisDeviceOnline === false && (
                          <p className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2.5 text-xs text-amber-700">
                            Perangkat notifikasi offline. Pembayaran tidak terdeteksi otomatis;
                            gunakan konfirmasi manual dengan bukti.
                          </p>
                        )}
                      </div>
                    )}

                    <button
                      type="button"
                      aria-label="Perbesar QRIS"
                      onClick={() => setIsQrisZoomed(true)}
                      className={`mx-auto mt-3 block w-40 rounded-2xl border border-slate-100 p-3 sm:w-44 ${
                        qrisMode === "DINAMIS" && !qrisSecondsLeft && qrisIntent
                          ? "opacity-30"
                          : ""
                      }`}
                    >
                      {activeQrisImg ? (
                        <img
                          src={activeQrisImg}
                          alt={qrisMode === "DINAMIS" ? "QRIS Dinamis" : "QRIS Statis"}
                          className="block h-auto w-full"
                        />
                      ) : (
                        <QrCode className="block h-full w-full text-slate-900" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => setIsQrisZoomed(true)}
                      className="mx-auto mt-2 flex h-9 items-center gap-2 rounded-lg border border-slate-200 px-3 text-sm text-slate-600 hover:bg-slate-50"
                    >
                      <Maximize2 className="h-4 w-4" />
                      Perbesar QRIS untuk Konsumen
                    </button>

                    {qrisMode === "DINAMIS" && !hasValidPayload ? (
                      <p className="mt-3 text-center text-xs leading-relaxed text-amber-600">
                        Kode QRIS toko belum diatur untuk nominal otomatis.{" "}
                        <Link
                          href="/owner/pengaturan?tab=pembayaran"
                          className="font-semibold underline"
                        >
                          Atur di Pengaturan
                        </Link>{" "}
                        atau gunakan mode QRIS Statis.
                      </p>
                    ) : qrisMode === "STATIS" && !hasStaticImg && !hasValidPayload ? (
                      <p className="mt-3 text-center text-xs leading-relaxed text-amber-600">
                        Foto/kode QRIS Statis belum diupload.{" "}
                        <Link
                          href="/owner/pengaturan?tab=pembayaran"
                          className="font-semibold underline"
                        >
                          Upload di Pengaturan Toko
                        </Link>
                        .
                      </p>
                    ) : (
                      <p className="mt-3 text-center text-xs leading-relaxed text-slate-400">
                        {qrisMode === "DINAMIS"
                          ? "Nominal terisi otomatis saat konsumen scan via e-wallet atau mobile banking. Pembayaran tidak terdeteksi otomatis, jadi konfirmasi manual dengan bukti."
                          : "Konsumen scan kartu QRIS toko lalu memasukkan nominal tagihan secara manual."}
                      </p>
                    )}

                    <div className="mt-4 border-t border-slate-100 pt-3">
                      <p className="mb-2 text-xs text-slate-500">
                        Bukti Transfer / QRIS <span className="text-rose-500">*Wajib</span>
                      </p>
                      <BuktiTransaksiUploader
                        source="kasir"
                        initialKey={transferBuktiKey}
                        onUploaded={({ key }) => setTransferBuktiKey(key)}
                        compact
                      />
                    </div>
                  </div>
                )}

                {metodeBayar === "KASBON" && (
                  <div className="mt-4">
                    {selectedMember ? (
                      <div className="rounded-xl border border-slate-200 p-3">
                        <div className="flex items-center justify-between gap-3">
                          <div className="min-w-0">
                            <p className="truncate text-sm font-medium">{selectedMember.nama}</p>
                            <p className="text-xs text-slate-400">
                              Utang saat ini: {formatRupiah(selectedMember.saldoUtangCache || 0)}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => setSelectedMember(null)}
                            className="shrink-0 rounded-lg px-2 py-1 text-sm text-slate-500 hover:bg-slate-50 hover:text-slate-900"
                          >
                            Ganti
                          </button>
                        </div>
                        <p className="mt-2 flex justify-between gap-3 border-t border-slate-100 pt-2 text-xs text-slate-500">
                          <span>Utang setelah transaksi</span>
                          <span className="font-medium text-slate-900">
                            {formatRupiah((selectedMember.saldoUtangCache || 0) + grandTotal)}
                          </span>
                        </p>
                      </div>
                    ) : (
                      <div>
                        <p className="text-xs text-slate-400">
                          Kasbon hanya untuk pelanggan terdaftar.
                        </p>
                        <label className="mt-2 flex h-11 items-center gap-2 rounded-xl bg-slate-50 px-3 focus-within:ring-1 focus-within:ring-slate-300 sm:h-10">
                          <Search className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
                          <input
                            value={kasbonMemberSearch}
                            onChange={(e) => setKasbonMemberSearch(e.target.value)}
                            placeholder="Cari nama atau no HP"
                            aria-label="Cari pelanggan"
                            className="min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-slate-400 sm:text-sm"
                          />
                        </label>
                        <div className="mt-2 max-h-[38dvh] overflow-y-auto sm:max-h-60 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                          {(() => {
                            const q = kasbonMemberSearch.trim().toLowerCase();
                            const filtered = members
                              .filter(
                                (m) =>
                                  !q ||
                                  `${m.nama} ${m.telepon ?? ""}`.toLowerCase().includes(q)
                              )
                              .sort((a, b) => a.nama.localeCompare(b.nama));
                            return filtered.length ? (
                              filtered.map((c) => (
                                <button
                                  key={c.id}
                                  type="button"
                                  onClick={() => {
                                    setSelectedMember(c);
                                    setKasbonMemberSearch("");
                                  }}
                                  className="flex w-full items-center justify-between gap-3 border-b border-slate-100 py-2.5 text-left hover:bg-slate-50"
                                >
                                  <span className="min-w-0">
                                    <span className="block truncate text-sm">{c.nama}</span>
                                    <span className="block text-xs text-slate-400">
                                      Utang: {formatRupiah(c.saldoUtangCache || 0)}
                                    </span>
                                  </span>
                                  <span className="shrink-0 text-sm font-medium">Pilih</span>
                                </button>
                              ))
                            ) : (
                              <p className="py-6 text-center text-sm text-slate-400">
                                Pelanggan tidak ditemukan
                              </p>
                            );
                          })()}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {refillItems.length > 0 && (
                  <div className="mt-4 space-y-2.5 rounded-xl border border-amber-200 bg-amber-50/70 p-3">
                    <div>
                      <p className="text-xs font-medium text-amber-900">
                        Konfirmasi Tabung Gas / Galon Kosong *Wajib
                      </p>
                      <p className="mt-0.5 text-xs text-amber-700">
                        Apakah tabung gas / galon kosong untuk{" "}
                        <span className="font-semibold">
                          {refillItems
                            .map(
                              (it) =>
                                `${it.nama} (${formatDecimal(it.qty)} ${it.namaSatuan})`
                            )
                            .join(", ")}
                        </span>{" "}
                        sudah dikembalikan?
                      </p>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setRefillStatus("SUDAH")}
                        className={`h-9 rounded-lg border px-2 text-xs font-medium ${
                          refillStatus === "SUDAH"
                            ? "border-emerald-600 bg-emerald-600 text-white"
                            : "border-slate-200 bg-white text-slate-700 hover:border-emerald-400"
                        }`}
                      >
                        Sudah Dikembalikan
                      </button>
                      <button
                        type="button"
                        onClick={() => setRefillStatus("BELUM")}
                        className={`h-9 rounded-lg border px-2 text-xs font-medium ${
                          refillStatus === "BELUM"
                            ? "border-amber-600 bg-amber-600 text-white"
                            : "border-slate-200 bg-white text-slate-700 hover:border-amber-400"
                        }`}
                      >
                        Belum Dikembalikan
                      </button>
                    </div>
                    {refillStatus === "BELUM" && (
                      <p className="text-xs font-medium text-amber-800">
                        Pastikan dicatat / pelanggan mengembalikan tabung atau galon kosong.
                      </p>
                    )}
                  </div>
                )}

                {error && (
                  <div className="mt-4 flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700">
                    <AlertCircle className="h-4 w-4 shrink-0" />
                    <span>{error}</span>
                  </div>
                )}
              </div>

              <div className="flex shrink-0 gap-2 border-t border-slate-100 p-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:px-5">
                <button
                  type="button"
                  onClick={closePay}
                  className="h-11 flex-1 rounded-xl text-sm text-slate-500 hover:bg-slate-50"
                >
                  Batal
                </button>
                <button
                  type="button"
                  disabled={
                    submitting ||
                    isUangKurang ||
                    (metodeBayar === "KASBON" && !selectedMember) ||
                    (metodeBayar === "TRANSFER" &&
                      !transferBuktiKey &&
                      qrisIntentStatus !== "PAID") ||
                    (refillItems.length > 0 && refillStatus === "PENDING")
                  }
                  onClick={() =>
                    handleCheckout(
                      undefined,
                      qrisIntentStatus === "PAID" ? qrisIntent?.id : undefined
                    )
                  }
                  className="h-11 flex-[2] rounded-xl bg-slate-900 text-sm font-medium text-white hover:bg-slate-700 disabled:bg-slate-200 disabled:text-slate-400"
                >
                  {submitting ? "Memproses..." : "Konfirmasi"}
                </button>
              </div>
            </div>
          </div>
        );
      })()}
      {/* Modal Quick QRIS Dinamis (Nominal -> QRIS -> Simpan dengan Bukti) */}
      {isQuickQrisOpen && (() => {
        const quickQrisExpired =
          quickQrisIntentStatus === "EXPIRED" ||
          quickQrisIntentStatus === "CANCELLED" ||
          (Boolean(quickQrisIntent) && quickQrisSecondsLeft <= 0 && quickQrisIntentStatus !== "PAID");
        const canCloseQuickQris = !quickQrisSaving;
        const closeQuickQris = () => {
          if (!canCloseQuickQris) return;
          // Bebaskan nominal PENDING saat dialog ditutup (keepalive agar tetap terkirim).
          if (quickQrisIntent && quickQrisIntentStatus === "PENDING") {
            fetch(`/api/qris/intents/${quickQrisIntent.id}`, {
              method: "DELETE",
              keepalive: true,
            }).catch(() => {});
          }
          resetQuickQrisState();
        };

        // Keypad: tambah digit / hapus digit terakhir
        const MAX_QUICK_QRIS = 999_999_999;
        const pressQuickQrisKey = (key: string) => {
          setQuickQrisAmount((prev) => {
            if (key === "del") return Math.floor(prev / 10);
            const next = parseInt(`${prev || ""}${key}`, 10);
            return next > MAX_QUICK_QRIS ? prev : next;
          });
        };
        const merchantName =
          extractQrisMerchantName(storeInfo?.qrisPayload) ||
          storeInfo?.namaToko ||
          "Pembayaran QRIS";
        const displayAmount = quickQrisIntent?.amount ?? quickQrisAmount;
        const quickQrisTimer = `${String(Math.floor(quickQrisSecondsLeft / 60)).padStart(2, "0")}:${String(
          quickQrisSecondsLeft % 60
        ).padStart(2, "0")}`;
        const quickQrisProgress = Math.max(
          0,
          Math.min(100, (quickQrisSecondsLeft / Math.max(1, quickQrisSecondsTotal)) * 100)
        );

        const backToNominal = () => {
          if (quickQrisIntent && quickQrisIntentStatus === "PENDING") {
            fetch(`/api/qris/intents/${quickQrisIntent.id}`, {
              method: "DELETE",
              keepalive: true,
            }).catch(() => {});
          }
          setQuickQrisConfirmed(false);
          setQuickQrisIntent(null);
          setQuickQrisIntentStatus(null);
          setQuickQrisIntentError(null);
          setQuickQrisBuktiKey(null);
          setQuickQrisSecondsLeft(0);
          setQuickQrisSecondsTotal(0);
        };

        const republish = () => {
          setQuickQrisIntent(null);
          setQuickQrisIntentStatus(null);
          setQuickQrisConfirmed(false);
          quickQrisAutoDone.current = false;
          handleCreateQuickQrisIntent();
        };

        return (
          <Sheet
            variant="sheet"
            onClose={() => {
              if (canCloseQuickQris) closeQuickQris();
            }}
            label="Quick QRIS"
          >
            <div className="flex shrink-0 items-start justify-between gap-3 px-5 pt-5">
              <div className="min-w-0">
                <p className="text-xs text-slate-400">Quick QRIS</p>
                <h2 className="truncate text-base font-semibold">{merchantName}</h2>
              </div>
              <button
                type="button"
                disabled={!canCloseQuickQris}
                aria-label="Tutup"
                onClick={closeQuickQris}
                className="-mr-1 flex h-8 w-8 items-center justify-center text-2xl leading-none text-slate-400 hover:text-slate-700 disabled:opacity-40"
              >
                ×
              </button>
            </div>

            {quickQrisDeviceOnline === false && (
              <p className="mx-5 mt-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-700">
                Perangkat notifikasi offline. Pembayaran tidak terdeteksi otomatis; gunakan
                konfirmasi manual dengan bukti.
              </p>
            )}

            {!quickQrisConfirmed ? (
              <>
                <div className="min-h-0 flex-1 overflow-y-auto px-5 pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                  <div className="py-5 text-center">
                    <p className="text-[11px] uppercase tracking-widest text-slate-400">
                      Nominal
                    </p>
                    <p
                      className={`mt-1 text-4xl font-semibold tabular-nums ${
                        quickQrisAmount ? "text-slate-900" : "text-slate-300"
                      }`}
                    >
                      <span className="mr-1.5 text-lg font-normal text-slate-400">Rp</span>
                      {new Intl.NumberFormat("id-ID").format(quickQrisAmount)}
                    </p>
                  </div>

                  <div className="-mx-5 flex gap-2 overflow-x-auto px-5 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                    {[5000, 10000, 20000, 50000, 100000].map((addVal) => (
                      <button
                        key={addVal}
                        type="button"
                        onClick={() =>
                          setQuickQrisAmount((prev) => Math.min(MAX_QUICK_QRIS, prev + addVal))
                        }
                        className="shrink-0 rounded-full border border-slate-200 px-3.5 py-1.5 text-sm text-slate-600 hover:bg-slate-50"
                      >
                        +{addVal / 1000}rb
                      </button>
                    ))}
                  </div>

                  <div className="mt-2 grid grid-cols-3 gap-1">
                    {["1", "2", "3", "4", "5", "6", "7", "8", "9", "0", "000", "del"].map((k) => (
                      <button
                        key={k}
                        type="button"
                        aria-label={k === "del" ? "Hapus" : k}
                        onClick={() => pressQuickQrisKey(k)}
                        className="h-12 rounded-xl text-xl font-medium hover:bg-slate-50 active:bg-slate-100 sm:h-11"
                      >
                        {k === "del" ? "⌫" : k}
                      </button>
                    ))}
                  </div>

                  {!isValidQrisPayload(storeInfo?.qrisPayload) && (
                    <p className="mt-3 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-center text-xs leading-relaxed text-amber-700">
                      Kode QRIS Dinamis toko belum diatur.{" "}
                      <Link
                        href="/owner/pengaturan?tab=pembayaran"
                        className="font-semibold underline"
                      >
                        Atur di Pengaturan Pembayaran
                      </Link>
                      .
                    </p>
                  )}
                  {quickQrisIntentError && !quickQrisIntent && (
                    <p className="mt-3 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-center text-xs leading-relaxed text-amber-700">
                      Gagal menyiapkan QRIS otomatis: {quickQrisIntentError}. Coba lagi atau
                      gunakan konfirmasi manual.
                    </p>
                  )}
                </div>

                <div className="shrink-0 px-5 pb-5 pt-2">
                  <button
                    type="button"
                    disabled={
                      !quickQrisAmount ||
                      quickQrisCreating ||
                      !isValidQrisPayload(storeInfo?.qrisPayload)
                    }
                    onClick={() => handleCreateQuickQrisIntent()}
                    className="h-11 w-full rounded-xl bg-slate-900 text-sm font-medium text-white hover:bg-slate-700 disabled:bg-slate-200 disabled:text-slate-400"
                  >
                    {quickQrisCreating ? "Menyiapkan QRIS..." : "Tampilkan QRIS"}
                  </button>
                </div>
              </>
            ) : (
              <>
                <div className="min-h-0 flex-1 overflow-y-auto px-5 pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                  <div className="pt-4 text-center">
                    <p className="text-xs text-slate-400">Total Tagihan</p>
                    <p className="text-3xl font-semibold tabular-nums">
                      {formatRupiah(displayAmount)}
                    </p>
                    {quickQrisIntent && quickQrisIntent.offset > 0 && (
                      <p className="mt-1 text-xs text-slate-400">
                        Termasuk +{formatRupiah(quickQrisIntent.offset)} agar nominal unik.
                      </p>
                    )}
                  </div>

                  <div className="mx-auto mt-3 w-40 rounded-2xl border border-slate-100 p-3 sm:w-44">
                    {quickQrisDataUrl ? (
                      <img
                        src={quickQrisDataUrl}
                        alt="Kode QRIS"
                        className={`block h-auto w-full ${
                          quickQrisExpired ? "opacity-30" : ""
                        }`}
                      />
                    ) : (
                      <QrCode className="block h-full w-full animate-pulse text-slate-900" />
                    )}
                  </div>

                  <div className="mt-3 text-center">
                    <p
                      className={`text-xs ${
                        quickQrisIntentStatus === "PAID"
                          ? "font-medium text-emerald-600"
                          : quickQrisSecondsLeft
                          ? "text-slate-500"
                          : "text-rose-600"
                      }`}
                    >
                      {quickQrisIntentStatus === "PAID"
                        ? "Pembayaran diterima"
                        : quickQrisSecondsLeft
                        ? `Berlaku ${quickQrisTimer}`
                        : "Kedaluwarsa"}
                    </p>
                    <div className="mx-auto mt-1.5 h-0.5 max-w-[11rem] overflow-hidden rounded-full bg-slate-100">
                      <div
                        className={`h-full transition-[width] duration-1000 ease-linear ${
                          quickQrisIntentStatus === "PAID"
                            ? "bg-emerald-500"
                            : quickQrisExpired
                            ? "bg-rose-500"
                            : "bg-amber-500"
                        }`}
                        style={{ width: `${quickQrisProgress}%` }}
                      />
                    </div>
                    <p className="mt-2 text-xs text-slate-400">
                      Tunjukkan ke konsumen untuk langsung scan.
                    </p>
                    {quickQrisExpired && (
                      <button
                        type="button"
                        onClick={republish}
                        className="mt-2 h-9 rounded-lg border border-slate-200 px-4 text-sm text-slate-600 hover:bg-slate-50"
                      >
                        Buat ulang QR
                      </button>
                    )}
                  </div>

                  <div className="mt-4 border-t border-slate-100 pt-3">
                    <p className="mb-2 text-xs text-slate-400">
                      Cadangan: konfirmasi manual dengan bukti
                    </p>
                    <BuktiTransaksiUploader
                      source="quick-qris"
                      initialKey={quickQrisBuktiKey}
                      onUploaded={({ key }) => setQuickQrisBuktiKey(key)}
                      compact
                    />
                  </div>
                </div>

                <div className="flex shrink-0 gap-2 px-5 pb-5 pt-2">
                  <button
                    type="button"
                    disabled={quickQrisSaving}
                    onClick={backToNominal}
                    className="h-11 rounded-xl px-4 text-sm text-slate-500 hover:bg-slate-50 disabled:opacity-40"
                  >
                    Ubah
                  </button>
                  <button
                    type="button"
                    disabled={(!quickQrisBuktiKey && quickQrisIntentStatus !== "PAID") || quickQrisSaving}
                    onClick={() =>
                      handleSaveQuickQris(
                        quickQrisIntentStatus === "PAID" ? quickQrisIntent?.id : undefined
                      )
                    }
                    className="h-11 flex-1 rounded-xl bg-slate-900 text-sm font-medium text-white hover:bg-slate-700 disabled:bg-slate-200 disabled:text-slate-400"
                  >
                    {quickQrisSaving ? "Menyimpan ke Riwayat..." : "Selesai & Simpan dengan Bukti"}
                  </button>
                </div>
              </>
            )}
          </Sheet>
        );
      })()}
      {/* Live Barcode Scanner Modal untuk Produk Sembako Indonesia */}
      <BarcodeScannerModal
        isOpen={isScannerOpen}
        onClose={() => setIsScannerOpen(false)}
        onScanSuccess={handleBarcodeScanned}
      />

      {/* Struk Modal */}
      <StrukModal
        isOpen={isStrukOpen}
        onClose={() => setIsStrukOpen(false)}
        transaksi={completedTrx}
        storeInfo={storeInfo}
      />

      {/* Modal Pendaftaran Barcode Baru ke Produk yang Sudah Ada */}
      {unregisteredBarcode && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-3xl p-6 w-full max-w-lg shadow-2xl flex flex-col max-h-[85vh]">
            <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-100 dark:border-zinc-800">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="p-2 rounded-xl bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400">
                    <Barcode className="w-5 h-5" />
                  </span>
                  <h3 className="font-extrabold text-slate-900 dark:text-zinc-100 text-title">
                    Kode Belum Terdaftar
                  </h3>
                </div>
                <p className="text-caption text-slate-500 dark:text-zinc-400">
                  Kode <span className="font-mono font-bold text-slate-800 dark:text-zinc-200 bg-slate-100 dark:bg-zinc-800 px-2 py-0.5 rounded-md">{unregisteredBarcode}</span> belum terdaftar. Hubungkan ke produk mana?
                </p>
              </div>
              <button
                type="button"
                onClick={() => setUnregisteredBarcode(null)}
                className="p-1.5 rounded-full text-slate-400 hover:text-slate-600 dark:hover:text-zinc-200 hover:bg-slate-100 dark:hover:bg-zinc-800 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Pencarian Produk */}
            <div className="pt-3 pb-2">
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={assignSearch}
                  onChange={(e) => setAssignSearch(e.target.value)}
                  placeholder="Cari produk toko untuk barcode ini..."
                  className="w-full pl-10 pr-4 h-10 bg-slate-50 dark:bg-zinc-800/80 border border-slate-200 dark:border-zinc-700 rounded-xl text-caption font-medium text-slate-900 dark:text-zinc-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:border-transparent transition-all"
                  style={{ "--tw-ring-color": "var(--primary)" } as any}
                  autoFocus
                />
              </div>
            </div>

            {/* List Produk untuk Dihubungkan */}
            <div className="flex-1 overflow-y-auto space-y-1.5 py-2 pr-1 divide-y divide-slate-100 dark:divide-zinc-800/60">
              {products
                .filter((p) => {
                  if (!assignSearch.trim()) return true;
                  const q = assignSearch.toLowerCase();
                  return p.nama.toLowerCase().includes(q) || (p.barcode && p.barcode.toLowerCase().includes(q));
                })
                .slice(0, 30)
                .map((prod) => {
                  const defaultSatuan = prod.satuanProduk.find((s) => s.isDefault) || prod.satuanProduk[0];
                  const harga = defaultSatuan?.hargaJual || 0;
                  const hasBarcode = !!prod.barcode;

                  return (
                    <button
                      key={prod.id}
                      type="button"
                      disabled={isAssigning}
                      onClick={() => handleAssignBarcodeToProduct(prod)}
                      className="w-full text-left p-3 rounded-2xl hover:bg-slate-50 dark:hover:bg-zinc-800/60 transition-all flex items-center justify-between group disabled:opacity-50"
                    >
                      <div className="min-w-0 pr-3">
                        <div className="font-bold text-body text-slate-900 dark:text-zinc-100 group-hover:text-[#F0090F] dark:group-hover:text-red-400 transition-colors truncate">
                          {prod.nama}
                        </div>
                        <div className="flex items-center gap-2 mt-1 text-caption text-slate-500 dark:text-zinc-400">
                          <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                            {formatRupiah(harga)} / {defaultSatuan?.namaSatuan || prod.satuanDasar}
                          </span>
                          <span>•</span>
                          <span>Stok: {prod.stokCache} {prod.satuanDasar}</span>
                        </div>
                      </div>

                      <div className="shrink-0 flex items-center gap-2">
                        {hasBarcode ? (
                          <span className="text-micro px-2 py-0.5 rounded-full bg-slate-100 dark:bg-zinc-800 text-slate-500 dark:text-zinc-400 font-mono">
                            Ganti: {prod.barcode}
                          </span>
                        ) : (
                          <span className="text-micro px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 font-medium">
                            + Pasang Barcode
                          </span>
                        )}
                        <span
                          className="px-3 py-1.5 rounded-xl text-caption font-bold text-white shadow-sm transition-all"
                          style={{ background: "var(--primary)" }}
                        >
                          Hubungkan
                        </span>
                      </div>
                    </button>
                  );
                })}

              {products.filter((p) => {
                if (!assignSearch.trim()) return true;
                const q = assignSearch.toLowerCase();
                return p.nama.toLowerCase().includes(q) || (p.barcode && p.barcode.toLowerCase().includes(q));
              }).length === 0 && (
                <div className="py-8 text-center text-slate-400 text-caption">
                  Tidak ada produk yang cocok dengan pencarian "{assignSearch}".
                </div>
              )}
            </div>

            <div className="pt-3 border-t border-slate-100 dark:border-zinc-800 flex items-center justify-between gap-2">
              <a
                href={`/owner/produk?newBarcode=${encodeURIComponent(unregisteredBarcode)}`}
                className="h-9 px-3.5 rounded-xl bg-slate-100 dark:bg-zinc-800 hover:bg-slate-200 text-slate-800 dark:text-zinc-200 text-caption font-semibold inline-flex items-center gap-1.5"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Tambah / ajukan produk</span>
              </a>
              <button
                type="button"
                onClick={() => setUnregisteredBarcode(null)}
                className="h-10 px-5 rounded-xl border border-slate-200 dark:border-zinc-700 text-slate-600 dark:text-zinc-300 font-bold text-caption hover:bg-slate-50 dark:hover:bg-zinc-800"
              >
                Batal
              </button>
            </div>
          </div>
        </div>
      )}

      {/* PIN Modal */}
      <PinModal
        isOpen={isPinModalOpen}
        onClose={() => setIsPinModalOpen(false)}
        onSuccess={() => handleCheckout("verified")}
        title="Otorisasi PIN Pemilik"
        description={`Diskon sebesar ${formatRupiah(diskonNominal)} melebihi batas staf (${formatRupiah(storeInfo.batasDiskonStaff || 0)}). Masukkan PIN Pemilik Toko.`}
      />

      {/* Konfirmasi Kosongkan Keranjang */}
      <ConfirmModal
        isOpen={isClearCartConfirmOpen}
        title="Kosongkan Keranjang?"
        description="Semua barang di keranjang pesanan saat ini akan dihapus."
        confirmText="Ya, Kosongkan"
        cancelText="Batal"
        variant="danger"
        onConfirm={confirmClearCart}
        onCancel={() => setIsClearCartConfirmOpen(false)}
      />
    </section>
  );
}