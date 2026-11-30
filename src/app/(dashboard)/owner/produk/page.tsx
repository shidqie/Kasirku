"use client";

import { useCallback, useEffect, useMemo, useRef, useState, Suspense } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { TableSkeletonRows, DetailPageSkeleton } from "@/components/shared/Skeleton";
import { PopupAlert } from "@/components/shared/ToastProvider";
import {
  Package,
  Plus,
  Pencil,
  Trash2,
  Search,
  AlertCircle,
  CheckCircle,
  RefreshCw,
  X,
  Barcode,
  Camera,
  AlertTriangle,
  Ban,
  Tag,
  ListFilter,
  Save,
  FileText,
  TrendingUp,
  Download,
  Upload,
  MoreHorizontal,
  ChevronDown,
  ChevronRight,
  Layers,
  Split,
  Copy,
  History,
  Send,
  Inbox,
  Check,
  RotateCcw,
} from "lucide-react";
import { formatPriceRange, type GroupedDisplayItem } from "@/lib/product-grouping";
import {
  buildToolbarChipCounts,
  CHIP_BARU_UPDATE,
  CHIP_PENYESUAIAN_HARGA,
  parseToolbarFilters,
  TOOLBAR_TABS,
  TOOLBAR_PAGE_SIZE,
  type ProductTab,
  type ProductViewMode,
  type ToolbarChipCounts,
} from "@/lib/product-toolbar";
import { parseScan } from "@/lib/barcode";
import { detectBrandFromName } from "@/lib/brand-detector";
import { calculateMargin } from "@/lib/product-visibility";
import { hasPermission, hasAnyPermission } from "@/lib/auth/permissions";
import {
  VariantGroupFormModal,
  SplitProductModal,
  type EditableVariantGroup,
} from "@/components/produk/ProductVariantModals";
import {
  CreateProposalDrawer,
  ProposalReviewDrawer,
  type ProposalProductTarget,
} from "@/components/produk/ProductProposalDrawers";
import { formatRupiah, formatDecimal, formatDateTime } from "@/lib/formatters";
import { isRefillProduct } from "@/lib/refill";
import { formatProductCode } from "@/lib/codification";
import { downloadPriceListPdf, downloadPriceListCsv } from "@/lib/pdf-price-list";
import { downloadProductsCsv } from "@/lib/product-export";
import { Pagination } from "@/components/shared/Pagination";
import { Dropdown } from "@/components/shared/Dropdown";
import { NumberInput } from "@/components/shared/NumberInput";
import { DataTable, DataTableContainer, DataTableHeader, DataTableHead, DataTableBody, DataTableEmpty } from "@/components/shared/DataTable";
import { Heading, Text } from "@/components/shared/Type";
import { BarcodeScannerModal } from "@/components/kasir/BarcodeScannerModal";
import { HargaNaikModal } from "@/components/produk/HargaNaikModal";
import { ImportProdukModal } from "@/components/produk/ImportProdukModal";
import { ConfirmModal } from "@/components/shared/ConfirmModal";

interface SatuanInput {
  id?: string;
  namaSatuan: string;
  faktorKeDasar: number;
  hargaJual: number;
  hargaBeli?: number;
  isDefault: boolean;
  isDefaultBeli?: boolean;
}

interface ProductItem {
  id: string;
  sku?: string | null;
  nama: string;
  merek?: string | null;
  groupId?: string | null;
  variantName?: string | null;
  group?: { id: string; nama: string; brand?: string | null; kategoriId?: string | null; kategori?: { id: string; nama: string } | null } | null;
  barcode: string | null;
  barcodes?: { id: string; code: string; source: string }[];
  satuanDasar: string;
  stokMinimum: string | number;
  stokCache: string | number;
  stokKosong?: string | number;
  isRefill?: boolean;
  aktif: boolean;
  hargaNaik?: boolean;
  penyesuaianHarga?: boolean;
  isBaru?: boolean;
  isDiperbarui?: boolean;
  kategori: { id: string; nama: string } | null;
  satuanProduk: {
    id: string;
    namaSatuan: string;
    faktorKeDasar: string | number;
    hargaJual: number;
    hargaBeli?: number;
    isDefault: boolean;
    isDefaultBeli?: boolean;
  }[];
}

interface StockMutationItem {
  id: string;
  tipe: string;
  qtyDasar: string | number;
  refTipe?: string | null;
  catatan?: string | null;
  dibuatPada: string;
  user?: { nama: string; username: string } | null;
}

interface PriceHistoryItem {
  id: string;
  namaProduk: string;
  namaSatuan: string;
  jenisPerubahan: "HARGA_JUAL" | "HARGA_BELI" | string;
  hargaLama: number;
  hargaBaru: number;
  namaPengguna: string | null;
  keterangan: string | null;
  dibuatPada: string;
}

interface CategoryOption {
  id: string;
  nama: string;
}

interface UnitTemplate {
  id: string;
  label: string;
  satuanDasar: string;
  units: Array<{ namaSatuan: string; faktorKeDasar: number }>;
}

const UNIT_TEMPLATES: UnitTemplate[] = [
  {
    id: "pcs",
    label: "Pcs",
    satuanDasar: "pcs",
    units: [{ namaSatuan: "pcs", faktorKeDasar: 1 }],
  },
  {
    id: "pcs-pak-dus",
    label: "Pcs · Pak · Dus",
    satuanDasar: "pcs",
    units: [
      { namaSatuan: "pcs", faktorKeDasar: 1 },
      { namaSatuan: "pak", faktorKeDasar: 12 },
      { namaSatuan: "dus", faktorKeDasar: 24 },
    ],
  },
  {
    id: "sachet-renceng",
    label: "Sachet · Renceng",
    satuanDasar: "sachet",
    units: [
      { namaSatuan: "sachet", faktorKeDasar: 1 },
      { namaSatuan: "renceng", faktorKeDasar: 10 },
    ],
  },
  {
    id: "kg-eceran",
    label: "Kg · ½ · ¼",
    satuanDasar: "kg",
    units: [
      { namaSatuan: "kg", faktorKeDasar: 1 },
      { namaSatuan: "1/2 kg", faktorKeDasar: 0.5 },
      { namaSatuan: "1/4 kg", faktorKeDasar: 0.25 },
    ],
  },
  {
    id: "botol-dus",
    label: "Botol · Dus",
    satuanDasar: "botol",
    units: [
      { namaSatuan: "botol", faktorKeDasar: 1 },
      { namaSatuan: "dus", faktorKeDasar: 24 },
    ],
  },
  {
    id: "liter",
    label: "Liter · ½",
    satuanDasar: "liter",
    units: [
      { namaSatuan: "liter", faktorKeDasar: 1 },
      { namaSatuan: "1/2 liter", faktorKeDasar: 0.5 },
    ],
  },
];

function MerekCombobox({
  value,
  options,
  onChange,
}: {
  value: string;
  options: string[];
  onChange: (val: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, [open]);

  const trimmedQuery = query.trim();
  const normalizedQuery = trimmedQuery.toLowerCase();
  const filteredOptions = normalizedQuery
    ? options.filter((opt) => opt.toLowerCase().includes(normalizedQuery))
    : options;
  const hasExactMatch =
    trimmedQuery.length > 0 &&
    options.some((opt) => opt.toLowerCase() === normalizedQuery);

  const handleSelect = (nextValue: string) => {
    onChange(nextValue);
    setQuery("");
    setOpen(false);
  };

  return (
    <div ref={containerRef} className="relative w-full">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className={`w-full h-10 px-3 rounded-xl bg-white border text-caption font-medium flex items-center justify-between gap-2 transition-colors cursor-pointer ${
          open
            ? "border-slate-900 ring-2 ring-slate-900/10"
            : "border-slate-200 hover:border-slate-300"
        }`}
      >
        <span className={`truncate ${value ? "text-slate-900" : "text-slate-400"}`}>
          {value || "Otomatis dari nama"}
        </span>
        <ChevronDown
          className={`w-4 h-4 text-slate-400 shrink-0 transition-transform ${
            open ? "rotate-180 text-slate-700" : ""
          }`}
        />
      </button>

      {open && (
        <div className="absolute left-0 right-0 top-full mt-1.5 min-w-[220px] rounded-xl bg-white border border-slate-200 shadow-lg z-50 overflow-hidden">
          <div className="flex items-center gap-1.5 px-2.5 py-2 border-b border-slate-100 bg-slate-50/60">
            <Search className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            <input
              type="text"
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && trimmedQuery) {
                  e.preventDefault();
                  handleSelect(filteredOptions[0] && filteredOptions[0].toLowerCase() === normalizedQuery ? filteredOptions[0] : trimmedQuery);
                } else if (e.key === "Escape") {
                  setOpen(false);
                }
              }}
              placeholder="Cari atau ketik merek..."
              className="w-full text-caption text-slate-900 placeholder:text-slate-400 bg-transparent focus:outline-none"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery("")}
                className="text-slate-400 hover:text-slate-600 cursor-pointer"
                title="Bersihkan pencarian"
              >
                <X className="w-3 h-3" />
              </button>
            )}
          </div>

          <div className="max-h-48 overflow-y-auto py-1">
            {!trimmedQuery && (
              <button
                type="button"
                onClick={() => handleSelect("")}
                className={`w-full px-3 py-1.5 text-left text-caption flex items-center justify-between hover:bg-slate-50 cursor-pointer ${
                  !value ? "text-slate-900 font-semibold bg-slate-50/80" : "text-slate-500"
                }`}
              >
                <span>Otomatis dari nama</span>
                {!value && <Check className="w-3.5 h-3.5 text-slate-700" />}
              </button>
            )}

            {filteredOptions.map((opt) => {
              const isSelected = value.toLowerCase() === opt.toLowerCase();
              return (
                <button
                  key={opt}
                  type="button"
                  onClick={() => handleSelect(opt)}
                  className={`w-full px-3 py-1.5 text-left text-caption flex items-center justify-between hover:bg-slate-50 cursor-pointer ${
                    isSelected ? "text-slate-900 font-semibold bg-slate-50" : "text-slate-700"
                  }`}
                >
                  <span className="truncate">{opt}</span>
                  {isSelected && <Check className="w-3.5 h-3.5 text-slate-900 shrink-0" />}
                </button>
              );
            })}

            {trimmedQuery && !hasExactMatch && (
              <button
                type="button"
                onClick={() => handleSelect(trimmedQuery)}
                className="w-full px-3 py-1.5 text-left text-caption font-medium text-blue-600 hover:bg-blue-50/70 flex items-center gap-1.5 cursor-pointer border-t border-slate-100 mt-0.5 pt-2"
              >
                <Plus className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">Gunakan &ldquo;{trimmedQuery}&rdquo;</span>
              </button>
            )}

            {filteredOptions.length === 0 && !trimmedQuery && (
              <div className="px-3 py-2 text-caption text-slate-400 text-center">
                Belum ada daftar merek
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function TabProduk() {
  const [products, setProducts] = useState<ProductItem[]>([]);
  const [pageGroups, setPageGroups] = useState<GroupedDisplayItem<ProductItem>[]>([]);
  const [allMatched, setAllMatched] = useState<ProductItem[]>([]);
  const [searchMatchedGroupIds, setSearchMatchedGroupIds] = useState<string[]>([]);
  const [serverCounts, setServerCounts] = useState<ToolbarChipCounts | null>(null);
  const [totalRows, setTotalRows] = useState(0);
  const [categories, setCategories] = useState<CategoryOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchInput, setSearchInput] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isScannerOpen, setIsScannerOpen] = useState(false);
  const [scannerTarget, setScannerTarget] = useState<"SEARCH" | "FORM" | "EXTRA_BARCODE" | "VARIANT_ROW">("FORM");
  const [isMultiVariant, setIsMultiVariant] = useState(false);
  const [variantRows, setVariantRows] = useState<
    Array<{ nama: string; barcode: string; hargaJual: number; hargaBeli: number; stokAwal: number }>
  >([
    { nama: "", barcode: "", hargaJual: 0, hargaBeli: 0, stokAwal: 0 },
    { nama: "", barcode: "", hargaJual: 0, hargaBeli: 0, stokAwal: 0 },
  ]);
  const [variantScanIdx, setVariantScanIdx] = useState<number | null>(null);
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const filters = useMemo(() => parseToolbarFilters(searchParams), [searchParams]);
  const searchQuery = filters.q;
  const selectedKategori = filters.kategori;
  const viewMode = filters.mode === "grouped" ? "grouped" : "flat";
  const currentPage = filters.page;
  const pageSize = TOOLBAR_PAGE_SIZE;
  const [userAccess, setUserAccess] = useState<{ role: string; permissions?: string[] } | null>(null);
  const [pendingProposalCount, setPendingProposalCount] = useState(0);
  const [proposalDrawerOpen, setProposalDrawerOpen] = useState(false);
  const [proposalMode, setProposalMode] = useState<"PRODUK_BARU" | "UBAH_HARGA">("PRODUK_BARU");
  const [proposalTargetProduct, setProposalTargetProduct] = useState<ProposalProductTarget | null>(null);
  const [proposalInitialBarcode, setProposalInitialBarcode] = useState<string | null>(null);
  const [isReviewProposalOpen, setIsReviewProposalOpen] = useState(false);
  const [handledNewBarcode, setHandledNewBarcode] = useState<string | null>(null);
  const [costMeta, setCostMeta] = useState<{
    hargaBeliAktif: boolean;
    canViewHargaBeli: boolean;
    showCost: boolean;
  }>({ hargaBeliAktif: false, canViewHargaBeli: false, showCost: false });
  const [togglingHargaBeli, setTogglingHargaBeli] = useState(false);
  const [priceHistory, setPriceHistory] = useState<PriceHistoryItem[]>([]);
  const [loadingPriceHistory, setLoadingPriceHistory] = useState(false);
  const [stockMutations, setStockMutations] = useState<StockMutationItem[]>([]);
  const [loadingStockHistory, setLoadingStockHistory] = useState(false);
  const [detailHistoryTab, setDetailHistoryTab] = useState<"PRICE" | "STOCK">("PRICE");
  const [newExtraBarcode, setNewExtraBarcode] = useState("");
  const [addingExtraBarcode, setAddingExtraBarcode] = useState(false);
  const [isHargaNaikOpen, setIsHargaNaikOpen] = useState(false);
  const [isImportOpen, setIsImportOpen] = useState(false);
  const [isDownloadMenuOpen, setIsDownloadMenuOpen] = useState(false);
  const [downloadingPriceList, setDownloadingPriceList] = useState(false);
  const [unregisteredBarcode, setUnregisteredBarcode] = useState<string | null>(null);
  const [assignProducts, setAssignProducts] = useState<ProductItem[]>([]);
  const [assignSearch, setAssignSearch] = useState("");
  const [loadingAssignProducts, setLoadingAssignProducts] = useState(false);
  const [assigningProductId, setAssigningProductId] = useState<string | null>(null);
  const [replaceBarcodeTarget, setReplaceBarcodeTarget] = useState<ProductItem | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ProductItem | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [permanentDeleteTarget, setPermanentDeleteTarget] = useState<ProductItem | null>(null);
  const [permanentDeleting, setPermanentDeleting] = useState(false);
  const [restoringId, setRestoringId] = useState<string | null>(null);
  const [duplicatingId, setDuplicatingId] = useState<string | null>(null);
  const [scannerRowProductId, setScannerRowProductId] = useState<string | null>(null);
  const [editingProductId, setEditingProductId] = useState<string | null>(null);
  const [detailProduct, setDetailProduct] = useState<{ product: ProductItem; idBarang: string } | null>(null);
  const [isDrawerEditing, setIsDrawerEditing] = useState(false);
  const [savingInDrawer, setSavingInDrawer] = useState(false);
  const [nama, setNama] = useState("");
  const [merek, setMerek] = useState("");
  const [merekTouched, setMerekTouched] = useState(false);
  const [sku, setSku] = useState("");
  const [kategoriId, setKategoriId] = useState<string>("");
  const [barcode, setBarcode] = useState("");
  const [satuanDasar, setSatuanDasar] = useState("kg");
  const [stokMinimum, setStokMinimum] = useState<number>(0);
  const [stokKosong, setStokKosong] = useState<number>(0);
  const [isRefill, setIsRefill] = useState<boolean>(false);
  const [aktif, setAktif] = useState<boolean>(true);
  const [expandedGroupIds, setExpandedGroupIds] = useState<Record<string, boolean>>({});
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const pendingTabFocus = useRef<number | null>(null);
  const [isVariantGroupOpen, setIsVariantGroupOpen] = useState(false);
  const [editingGroup, setEditingGroup] = useState<EditableVariantGroup | null>(null);
  const [splitTarget, setSplitTarget] = useState<ProductItem | null>(null);
  const [satuanList, setSatuanList] = useState<SatuanInput[]>([
    { namaSatuan: "kg", faktorKeDasar: 1, hargaJual: 0, hargaBeli: 0, isDefault: true },
  ]);
  const [submitting, setSubmitting] = useState(false);

  /** Satu tempat mengubah filter; semuanya tercermin di URL sehingga bisa di-refresh/dibagikan. */
  const updateToolbar = useCallback(
    (
      patch: Partial<{
        q: string;
        kategori: string;
        tab: ProductTab;
        mode: ProductViewMode;
        page: number;
      }>,
      resetPage = true
    ) => {
      const params = new URLSearchParams(searchParams.toString());
      const apply = (key: string, value: string | undefined) => {
        if (value) params.set(key, value);
        else params.delete(key);
      };
      if (patch.q !== undefined) apply("q", patch.q.trim() || undefined);
      if (patch.kategori !== undefined) apply("kategori", patch.kategori || undefined);
      if (patch.tab !== undefined) apply("tab", patch.tab === "semua" ? undefined : patch.tab);
      if (patch.mode !== undefined) apply("mode", patch.mode === "grouped" ? undefined : patch.mode);
      if (patch.page !== undefined) {
        apply("page", patch.page > 1 ? String(patch.page) : undefined);
      } else if (resetPage) {
        params.delete("page");
      }
      const qs = params.toString();
      router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    },
    [pathname, router, searchParams]
  );

  const setSearchQuery = useCallback((value: string) => updateToolbar({ q: value }), [updateToolbar]);
  const setSelectedKategori = useCallback(
    (value: string) => updateToolbar({ kategori: value }),
    [updateToolbar]
  );
  const setFilterStok = useCallback(
    (value: ProductTab) => updateToolbar({ tab: value }),
    [updateToolbar]
  );
  const setViewMode = useCallback(
    (value: "flat" | "grouped") => updateToolbar({ mode: value === "grouped" ? "grouped" : "varian" }),
    [updateToolbar]
  );
  const setCurrentPage = useCallback(
    (value: number) => updateToolbar({ page: value }, false),
    [updateToolbar]
  );

  const fetchData = useCallback(async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams();
      params.set("q", filters.q);
      params.set("kategori", filters.kategori);
      params.set("tab", filters.tab);
      params.set("mode", filters.mode);
      params.set("page", String(filters.page));

      const [pRes, cRes] = await Promise.all([
        fetch(`/api/products?${params.toString()}`),
        fetch("/api/categories"),
      ]);

      const pData = await pRes.json();
      const cData = await cRes.json();

      if (pRes.ok) {
        setProducts(pData.products || []);
        setPageGroups(pData.grouped || []);
        setAllMatched(pData.allMatched || pData.products || []);
        setSearchMatchedGroupIds(pData.searchMatchedGroupIds || []);
        setServerCounts(pData.counts || null);
        setTotalRows(
          typeof pData.totalRows === "number" ? pData.totalRows : (pData.allMatched || []).length
        );
        // Halaman di luar rentang dibatasi server; sinkronkan kembali ke URL.
        if (typeof pData.page === "number" && pData.page !== filters.page) {
          setCurrentPage(pData.page);
        }
        if (pData.meta) setCostMeta(pData.meta);
      }
      if (cRes.ok) setCategories(cData.categories || []);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [filters.q, filters.kategori, filters.tab, filters.mode, filters.page]);

  const fetchProposalCount = () => {
    fetch("/api/proposals?status=MENUNGGU")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (typeof data?.pendingCount === "number") {
          setPendingProposalCount(data.pendingCount);
        }
      })
      .catch(() => {});
  };

  useEffect(() => {
    fetch("/api/auth/me")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.user) {
          setUserAccess(data.user);
          if (hasAnyPermission(data.user, ["pengajuan:approve", "pengajuan:create"])) {
            fetchProposalCount();
          }
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    const nb = searchParams.get("newBarcode");
    if (!nb || !userAccess || handledNewBarcode === nb) return;
    setHandledNewBarcode(nb);
    if (hasPermission(userAccess, "produk:manage")) {
      openCreateModal();
      setBarcode(nb);
    } else if (hasPermission(userAccess, "pengajuan:create")) {
      setProposalMode("PRODUK_BARU");
      setProposalTargetProduct(null);
      setProposalInitialBarcode(nb);
      setProposalDrawerOpen(true);
    }
  }, [searchParams, userAccess, handledNewBarcode]);

  useEffect(() => {
    const productId = detailProduct?.product?.id;
    if (!productId) {
      setPriceHistory([]);
      setStockMutations([]);
      return;
    }
    setLoadingPriceHistory(true);
    setLoadingStockHistory(true);
    Promise.all([
      fetch(`/api/products/${productId}/price-history`).then((r) => (r.ok ? r.json() : null)),
      fetch(`/api/stock/mutations?productId=${encodeURIComponent(productId)}`).then((r) =>
        r.ok ? r.json() : null
      ),
    ])
      .then(([priceData, stockData]) => {
        setPriceHistory(Array.isArray(priceData?.history) ? priceData.history : []);
        setStockMutations(Array.isArray(stockData?.mutations) ? stockData.mutations : []);
      })
      .catch(() => {
        setPriceHistory([]);
        setStockMutations([]);
      })
      .finally(() => {
        setLoadingPriceHistory(false);
        setLoadingStockHistory(false);
      });
  }, [detailProduct?.product?.id, costMeta.showCost]);

  const handleToggleHargaBeli = async () => {
    if (togglingHargaBeli) return;
    setTogglingHargaBeli(true);
    setError(null);
    try {
      const next = !costMeta.hargaBeliAktif;
      const res = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ aktifkanHargaBeli: next }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal mengubah pengaturan harga beli");
      setSuccess(data.message);
      setIsDownloadMenuOpen(false);
      await fetchData();
    } catch (err: any) {
      setError(err.message || "Gagal mengubah pengaturan harga beli");
    } finally {
      setTogglingHargaBeli(false);
    }
  };

  // Debounce pencarian 250ms sebelum menulis ke URL & memuat data.
  useEffect(() => {
    setSearchInput(filters.q);
  }, [filters.q]);

  useEffect(() => {
    if (searchInput === filters.q) return;
    const timer = window.setTimeout(() => setSearchQuery(searchInput), 250);
    return () => window.clearTimeout(timer);
  }, [searchInput, filters.q, setSearchQuery]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  // Saat mencari varian, grup induknya ikut terbuka.
  useEffect(() => {
    if (!filters.q || searchMatchedGroupIds.length === 0) return;
    setExpandedGroupIds((prev) => {
      const next = { ...prev };
      for (const id of searchMatchedGroupIds) next[id] = true;
      return next;
    });
  }, [filters.q, searchMatchedGroupIds]);

  useEffect(() => {
    if (pendingTabFocus.current === null) return;
    tabRefs.current[pendingTabFocus.current]?.focus();
    pendingTabFocus.current = null;
  }, [filters.tab]);

  const handleTabKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>, index: number) => {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    const next = (index + (event.key === "ArrowRight" ? 1 : -1) + TOOLBAR_TABS.length) % TOOLBAR_TABS.length;
    pendingTabFocus.current = next;
    setFilterStok(TOOLBAR_TABS[next].id);
  };

  const openCreateModal = () => {
    setEditingProductId(null);
    setIsMultiVariant(false);
    setVariantRows([
      { nama: "", barcode: "", hargaJual: 0, hargaBeli: 0, stokAwal: 0 },
      { nama: "", barcode: "", hargaJual: 0, hargaBeli: 0, stokAwal: 0 },
    ]);
    setVariantScanIdx(null);
    setNama("");
    setMerek("");
    setMerekTouched(false);
    setSku("");
    setKategoriId("");
    setBarcode("");
    setSatuanDasar("pcs");
    setStokMinimum(5);
    setAktif(true);
    setSatuanList([
      { namaSatuan: "pcs", faktorKeDasar: 1, hargaJual: 0, hargaBeli: 0, isDefault: true, isDefaultBeli: true },
    ]);
    setError(null);
    setIsModalOpen(true);
  };

  const openEditInDrawer = (p: ProductItem) => {
    setEditingProductId(p.id);
    setNama(p.nama);
    setMerek(p.merek || "");
    setMerekTouched(true);
    setSku(p.sku || "");
    setKategoriId(p.kategori?.id || "");
    setBarcode(p.barcode || "");
    setSatuanDasar(p.satuanDasar);
    setStokMinimum(Number(p.stokMinimum));
    setStokKosong(Number(p.stokKosong || 0));
    setIsRefill(p.isRefill ?? isRefillProduct(p.nama));
    setAktif(p.aktif !== false);
    const hasExplicitBuy = p.satuanProduk.some((s) => s.isDefaultBeli);
    const largestIdx = p.satuanProduk.reduce(
      (best, cur, i, arr) =>
        Number(cur.faktorKeDasar) > Number(arr[best].faktorKeDasar) ? i : best,
      0
    );
    setSatuanList(
      p.satuanProduk.map((s, idx) => ({
        id: s.id,
        namaSatuan: s.namaSatuan,
        faktorKeDasar: Number(s.faktorKeDasar),
        hargaJual: s.hargaJual,
        hargaBeli: s.hargaBeli ?? 0,
        isDefault: s.isDefault,
        isDefaultBeli: hasExplicitBuy ? Boolean(s.isDefaultBeli) : idx === largestIdx,
      }))
    );
    setError(null);
    setIsDrawerEditing(true);
  };

  const handleSaveFromDrawer = async () => {
    if (!detailProduct) return;
    const p = detailProduct.product;
    setSavingInDrawer(true);

    if (!nama.trim()) {
      setError("Nama produk tidak boleh kosong");
      setSavingInDrawer(false);
      return;
    }
    if (!satuanDasar.trim()) {
      setError("Satuan dasar tidak boleh kosong");
      setSavingInDrawer(false);
      return;
    }
    for (const s of satuanList) {
      if (!s.namaSatuan.trim()) {
        setError("Nama satuan tidak boleh kosong");
        setSavingInDrawer(false);
        return;
      }
      if (s.faktorKeDasar <= 0) {
        setError("Isi / faktor konversi harus lebih dari 0");
        setSavingInDrawer(false);
        return;
      }
    }

    try {
      const payload = {
        nama: nama.trim(),
        merek: merek.trim() || null,
        ...(sku.trim() ? { sku: sku.trim() } : {}),
        kategoriId: kategoriId || null,
        barcode: barcode.trim() || null,
        satuanDasar: satuanDasar.trim(),
        stokMinimum: Number(stokMinimum) || 0,
        isRefill,
        aktif,
        ...(isRefill ? { stokKosong: Number(stokKosong) || 0 } : {}),
        satuanList: satuanList.map((s) => ({
          ...(s.id ? { id: s.id } : {}),
          namaSatuan: s.namaSatuan,
          faktorKeDasar: Number(s.faktorKeDasar),
          hargaJual: Number(s.hargaJual) || 0,
          ...(costMeta.showCost ? { hargaBeli: Number(s.hargaBeli) || 0 } : {}),
          isDefault: Boolean(s.isDefault),
          isDefaultBeli: Boolean(s.isDefaultBeli),
        })),
      };

      const res = await fetch(`/api/products/${p.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal menyimpan produk");

      setSuccess(`Produk "${nama}" berhasil diperbarui`);
      setIsDrawerEditing(false);
      if (data.product) {
        setDetailProduct({ product: data.product, idBarang: data.product.sku || detailProduct.idBarang });
      }
      fetchData();
    } catch (err: any) {
      setError(err.message || "Gagal menyimpan produk");
    } finally {
      setSavingInDrawer(false);
    }
  };

  const openEditModal = (p: ProductItem) => {
    setEditingProductId(p.id);
    setNama(p.nama);
    setMerek(p.merek || "");
    setMerekTouched(true);
    setSku(p.sku || "");
    setKategoriId(p.kategori?.id || "");
    setBarcode(p.barcode || "");
    setSatuanDasar(p.satuanDasar);
    setStokMinimum(Number(p.stokMinimum));
    setStokKosong(Number(p.stokKosong || 0));
    setIsRefill(p.isRefill ?? isRefillProduct(p.nama));
    setAktif(p.aktif !== false);
    const hasExplicitBuy = p.satuanProduk.some((s) => s.isDefaultBeli);
    const largestIdx = p.satuanProduk.reduce(
      (best, cur, i, arr) =>
        Number(cur.faktorKeDasar) > Number(arr[best].faktorKeDasar) ? i : best,
      0
    );
    setSatuanList(
      p.satuanProduk.map((s, idx) => ({
        id: s.id,
        namaSatuan: s.namaSatuan,
        faktorKeDasar: Number(s.faktorKeDasar),
        hargaJual: s.hargaJual,
        hargaBeli: s.hargaBeli ?? 0,
        isDefault: s.isDefault,
        isDefaultBeli: hasExplicitBuy ? Boolean(s.isDefaultBeli) : idx === largestIdx,
      }))
    );
    setError(null);
    setIsModalOpen(true);
  };

  const handleAddSatuanRow = () => {
    setSatuanList([
      ...satuanList,
      { namaSatuan: "", faktorKeDasar: 1, hargaJual: 0, hargaBeli: 0, isDefault: false },
    ]);
  };

  const applyUnitTemplate = (tpl: UnitTemplate) => {
    const baseRow =
      satuanList.find((s) => Number(s.faktorKeDasar) === 1) || satuanList[0];
    const baseHargaJual = baseRow ? Number(baseRow.hargaJual) || 0 : 0;
    const baseHargaBeli = baseRow ? Number(baseRow.hargaBeli) || 0 : 0;

    setSatuanDasar(tpl.satuanDasar);
    const largestIdx = tpl.units.reduce(
      (best, cur, i, arr) => (cur.faktorKeDasar > arr[best].faktorKeDasar ? i : best),
      0
    );
    setSatuanList(
      tpl.units.map((u, idx) => {
        const existing = satuanList.find(
          (s) => s.namaSatuan.trim().toLowerCase() === u.namaSatuan.toLowerCase()
        );
        return {
          namaSatuan: u.namaSatuan,
          faktorKeDasar: u.faktorKeDasar,
          hargaJual: existing
            ? existing.hargaJual
            : baseHargaJual > 0
            ? Math.round(baseHargaJual * u.faktorKeDasar)
            : 0,
          hargaBeli: existing
            ? existing.hargaBeli
            : baseHargaBeli > 0
            ? Math.round(baseHargaBeli * u.faktorKeDasar)
            : 0,
          isDefault: idx === 0,
          isDefaultBeli: idx === largestIdx,
        };
      })
    );
  };

  const renderUnitTemplates = () => (
    <div className="grid grid-cols-3 gap-1.5 mb-2.5">
      {UNIT_TEMPLATES.map((tpl) => {
        const isActive =
          satuanDasar.trim().toLowerCase() === tpl.satuanDasar.toLowerCase() &&
          satuanList.length === tpl.units.length &&
          tpl.units.every(
            (u, i) =>
              satuanList[i]?.namaSatuan.trim().toLowerCase() === u.namaSatuan.toLowerCase() &&
              Number(satuanList[i]?.faktorKeDasar) === u.faktorKeDasar
          );
        return (
          <button
            key={tpl.id}
            type="button"
            onClick={() => applyUnitTemplate(tpl)}
            className={`px-2 py-1 rounded-lg text-caption font-medium text-center truncate transition-colors cursor-pointer border ${
              isActive
                ? "bg-slate-900 text-white border-slate-900 dark:bg-[#398FE5] dark:text-white dark:border-[#398FE5]"
                : "bg-slate-100/80 text-slate-600 border-transparent hover:bg-slate-200/70 hover:text-slate-900 dark:bg-[#182333] dark:text-[#AAB7C8] dark:border-[#344256] dark:hover:bg-[#283548] dark:hover:text-[#F1F5F9]"
            }`}
          >
            {tpl.label}
          </button>
        );
      })}
    </div>
  );

  const handleRemoveSatuanRow = (index: number) => {
    if (satuanList.length <= 1) return;
    const newList = satuanList.filter((_, i) => i !== index);
    if (!newList.some((s) => s.isDefault)) {
      newList[0].isDefault = true;
    }
    if (!newList.some((s) => s.isDefaultBeli)) {
      const largestIdx = newList.reduce(
        (best, cur, i, arr) =>
          Number(cur.faktorKeDasar) > Number(arr[best].faktorKeDasar) ? i : best,
        0
      );
      newList[largestIdx].isDefaultBeli = true;
    }
    setSatuanList(newList);
  };

  const handleSetDefaultSatuan = (index: number) => {
    setSatuanList(
      satuanList.map((s, i) => ({
        ...s,
        isDefault: i === index,
      }))
    );
  };

  const handleSetDefaultBeliSatuan = (index: number) => {
    setSatuanList(
      satuanList.map((s, i) => ({
        ...s,
        isDefaultBeli: i === index,
      }))
    );
  };

  const selectedSellIdx = Math.max(
    0,
    satuanList.findIndex((s) => s.isDefault)
  );
  const selectedBuyIdx = (() => {
    const explicit = satuanList.findIndex((s) => s.isDefaultBeli);
    if (explicit >= 0) return explicit;
    return satuanList.reduce(
      (best, cur, i, arr) =>
        Number(cur.faktorKeDasar) > Number(arr[best].faktorKeDasar) ? i : best,
      0
    );
  })();

  const renderStructuredProductFormFields = ({
    mode,
    product,
    onCancel,
    isSubmitting,
  }: {
    mode: "CREATE" | "EDIT";
    product?: ProductItem;
    onCancel: () => void;
    isSubmitting: boolean;
  }) => {
    const buyUnit = satuanList[selectedBuyIdx] || satuanList[0];
    const baseUnitLabel = satuanDasar.trim() || "pcs";
    const availableStock = product ? Number(product.stokCache) : 0;
    const minStock = Number(stokMinimum) || 0;
    const stockBadge =
      availableStock <= 0
        ? { label: "Habis", cls: "text-rose-600 bg-rose-50 border border-rose-200" }
        : availableStock <= minStock
        ? { label: "Menipis", cls: "text-amber-600 bg-amber-50 border border-amber-200" }
        : { label: "Aman", cls: "text-emerald-600 bg-emerald-50 border border-emerald-200" };

    return (
      <>
        {/* INFORMASI PRODUK */}
        <section className="space-y-3">
          <Text as="h4" size="caption" weight="bold" className="uppercase tracking-wider">
            Informasi Produk
          </Text>

          <div className="space-y-3">
            <div>
              <label className="block text-caption font-semibold text-slate-700 dark:text-[#CBD5E1] mb-1.5">
                Nama Produk <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                value={nama}
                onChange={(e) => {
                  const val = e.target.value;
                  setNama(val);
                  if (mode === "CREATE" && !merekTouched) {
                    setMerek(detectBrandFromName(val) || "");
                  }
                }}
                placeholder="Contoh: Indomie Goreng Original 85g"
                className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-white text-body font-medium text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-slate-900 focus:ring-2 focus:ring-slate-900/10 transition-all"
              />
              {nama.trim().length > 0 && nama.trim().length < 2 ? (
                <p className="text-caption text-rose-500 mt-1">Nama produk minimal 2 karakter.</p>
              ) : (
                <p className="text-caption text-slate-400 mt-1">
                  Nama yang akan tampil di kasir dan struk belanja.
                </p>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-caption font-semibold text-slate-700 dark:text-[#CBD5E1]">Merek</label>
                  {!merek.trim() && detectBrandFromName(nama) && (
                    <button
                      type="button"
                      onClick={() => setMerek(detectBrandFromName(nama) || "")}
                      className="text-micro font-semibold text-blue-600 hover:underline cursor-pointer"
                      title={`Isi otomatis: ${detectBrandFromName(nama)}`}
                    >
                      Isi: {detectBrandFromName(nama)}
                    </button>
                  )}
                </div>
                <MerekCombobox
                  value={merek}
                  options={merekOptions}
                  onChange={(val) => {
                    setMerek(val);
                    setMerekTouched(true);
                  }}
                />
              </div>

              <div>
                <label className="block text-caption font-semibold text-slate-700 dark:text-[#CBD5E1] mb-1.5">
                  Kategori Produk
                </label>
                <Dropdown
                  variant="box"
                  ariaLabel="Pilih kategori produk"
                  value={kategoriId}
                  onChange={setKategoriId}
                  placeholder="Pilih kategori"
                  searchPlaceholder="Cari kategori..."
                  className="w-full"
                  options={[
                    { value: "", label: "-- Pilih Kategori --" },
                    ...categories.map((c) => ({ value: c.id, label: c.nama })),
                  ]}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-caption font-semibold text-slate-700 dark:text-[#CBD5E1] mb-1.5">
                  Barcode Produk
                </label>
                <div className="relative flex items-center">
                  <input
                    type="text"
                    value={barcode}
                    onChange={(e) => setBarcode(e.target.value)}
                    placeholder="Ketik / scan barcode"
                    className="w-full h-10 pl-3 pr-9 rounded-xl border border-slate-200 bg-white text-caption font-mono font-medium text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-slate-900 focus:ring-2 focus:ring-slate-900/10 transition-all"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      setScannerTarget("FORM");
                      setIsScannerOpen(true);
                    }}
                    className="absolute right-2 p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer transition-colors"
                    title="Scan barcode dengan kamera"
                  >
                    <Camera className="w-4 h-4" />
                  </button>
                </div>
                <p className="text-caption text-slate-400 mt-1">
                  Opsional — boleh dikosongkan. Input manual atau tekan ikon kamera untuk scan.
                </p>
              </div>

              <div>
                <label className="block text-caption font-semibold text-slate-700 dark:text-[#CBD5E1] mb-1.5">
                  Kode Produk (SKU otomatis)
                </label>
                <input
                  type="text"
                  value={sku}
                  onChange={(e) => setSku(e.target.value)}
                  placeholder="Otomatis (PRD-...)"
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-slate-50/70 text-caption font-mono font-medium text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:border-slate-900 focus:ring-2 focus:ring-slate-900/10 transition-all"
                />
                <p className="text-caption text-slate-400 mt-1">
                  Kosongkan agar dibuat otomatis oleh sistem.
                </p>
              </div>
            </div>

            <div className="flex items-center justify-between px-3 py-2.5 rounded-xl border border-slate-200 bg-slate-50/60">
              <div>
                <div className="text-caption font-semibold text-slate-800">Status Produk</div>
                <div className="text-caption text-slate-500">
                  {aktif ? "Aktif & tampil di kasir" : "Nonaktif (tidak tampil di kasir)"}
                </div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={aktif}
                onClick={() => setAktif(!aktif)}
                className="inline-flex items-center gap-2 cursor-pointer"
              >
                <span
                  className={`w-11 h-6 rounded-full transition-colors relative inline-flex items-center ${
                    aktif ? "bg-emerald-500" : "bg-slate-300"
                  }`}
                >
                  <span
                    className={`w-5 h-5 bg-white rounded-full shadow-sm transition-transform ${
                      aktif ? "translate-x-5" : "translate-x-0.5"
                    }`}
                  />
                </span>
              </button>
            </div>
          </div>
        </section>

        {/* PENGATURAN SATUAN PRODUK */}
        <section className="space-y-4 pt-6 border-t border-slate-200 dark:border-[#344256]">
          <div className="flex items-center justify-between gap-2">
            <Text as="h4" size="caption" weight="bold" className="uppercase tracking-wider">
              Pengaturan Satuan Produk
            </Text>
          </div>

          <div>
            <div className="text-caption font-medium text-slate-500 mb-1.5">
              Pilih cepat pola satuan
            </div>
            {renderUnitTemplates()}
          </div>

          {/* Satuan Stok */}
          <div className="p-3 rounded-xl border border-slate-200 bg-slate-50/40 space-y-2">
            <div className="text-caption font-bold text-slate-700 dark:text-[#CBD5E1]">
              Satuan Stok
            </div>
            <div>
              <label className="block text-caption font-medium text-slate-600 mb-1">
                Stok dihitung menggunakan <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                list="preset-satuan-dasar"
                value={satuanDasar}
                onChange={(e) => setSatuanDasar(e.target.value)}
                placeholder="Contoh: Pcs, Dus, Pack, Kg, Liter"
                className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-white text-caption font-medium text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-slate-900 focus:ring-2 focus:ring-slate-900/10 transition-all"
              />
              <p className="text-caption text-slate-400 mt-1">
                Contoh: Pcs, Dus, Pack, Kg, Liter. Menjadi patokan hitungan stok.
              </p>
            </div>
          </div>

          {/* Satuan Pembelian */}
          <div className="p-3 rounded-xl border border-slate-200 bg-slate-50/40 space-y-2.5">
            <div className="text-caption font-bold text-slate-700 dark:text-[#CBD5E1]">
              Satuan Pembelian
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-caption font-medium text-slate-600 mb-1">
                  Biasanya membeli produk dalam bentuk
                </label>
                <Dropdown
                  variant="box"
                  searchable={false}
                  ariaLabel="Pilih satuan pembelian"
                  value={String(selectedBuyIdx)}
                  onChange={(val) => handleSetDefaultBeliSatuan(Number(val))}
                  className="w-full"
                  options={satuanList.map((s, idx) => ({
                    value: String(idx),
                    label: s.namaSatuan || `Satuan ${idx + 1}`,
                  }))}
                />
              </div>

              {buyUnit && (
                <div>
                  <label className="block text-caption font-medium text-slate-600 mb-1">
                    Isi dalam 1 Kemasan ({buyUnit.namaSatuan || baseUnitLabel})
                  </label>
                  <div className="relative flex items-center">
                    <NumberInput
                      min={0.001}
                      emptyFallback={1}
                      value={buyUnit.faktorKeDasar}
                      onChange={(val) => {
                        const updated = [...satuanList];
                        updated[selectedBuyIdx].faktorKeDasar = val;
                        setSatuanList(updated);
                      }}
                      className="w-full h-10 pl-3 pr-12 rounded-xl border border-slate-200 bg-white text-caption font-mono font-semibold text-slate-900 focus:outline-none focus:border-slate-900 focus:ring-2 focus:ring-slate-900/10 transition-all"
                    />
                    <span className="absolute right-3 text-caption text-slate-400 pointer-events-none">
                      {baseUnitLabel}
                    </span>
                  </div>
                </div>
              )}
            </div>
            {buyUnit && (
              <p className="text-caption text-blue-600 dark:text-blue-400 font-medium">
                Pratinjau: 1 {buyUnit.namaSatuan || baseUnitLabel} berisi{" "}
                {formatDecimal(Number(buyUnit.faktorKeDasar) || 1)} {baseUnitLabel}.
              </p>
            )}
          </div>

          {/* Satuan Penjualan */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="text-caption font-bold text-slate-700 dark:text-[#CBD5E1]">
                Satuan Penjualan
              </div>
              <button
                type="button"
                onClick={handleAddSatuanRow}
                className="text-caption font-semibold text-[#F0090F] hover:underline flex items-center gap-1 cursor-pointer focus:outline-none"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Tambah satuan</span>
              </button>
            </div>

            <div>
              <label className="block text-caption font-medium text-slate-600 mb-1">
                Satuan yang bisa dijual (utama)
              </label>
              <Dropdown
                variant="box"
                searchable={false}
                ariaLabel="Pilih satuan penjualan utama"
                value={String(selectedSellIdx)}
                onChange={(val) => handleSetDefaultSatuan(Number(val))}
                className="w-full"
                options={satuanList.map((s, idx) => ({
                  value: String(idx),
                  label: s.namaSatuan || `Satuan ${idx + 1}`,
                }))}
              />
            </div>

            <div className="rounded-xl border border-slate-200 overflow-hidden bg-white">
              <table className="w-full text-left text-caption border-collapse">
                <thead className="text-slate-500 border-b border-slate-200 bg-slate-50">
                  <tr className="divide-x divide-slate-200">
                    <th className="py-2 px-2.5 font-semibold">Satuan</th>
                    <th className="py-2 px-2 font-semibold text-center w-20">
                      Isi ({baseUnitLabel})
                    </th>
                    <th className="py-2 px-2.5 font-semibold text-right">Konversi</th>
                    {satuanList.length > 1 && <th className="py-2 px-1 w-7" />}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 text-slate-600">
                  {satuanList.map((s, idx) => {
                    const faktor = Number(s.faktorKeDasar) || 1;
                    const unitName = s.namaSatuan.trim() || baseUnitLabel;
                    return (
                      <tr key={idx} className="divide-x divide-slate-200">
                        <td className="p-0">
                          <input
                            type="text"
                            required
                            list="preset-multi-satuan"
                            value={s.namaSatuan}
                            onChange={(e) => {
                              const updated = [...satuanList];
                              updated[idx].namaSatuan = e.target.value;
                              setSatuanList(updated);
                            }}
                            placeholder="pcs, dus..."
                            className="w-full h-9 px-2.5 bg-transparent text-caption font-medium text-slate-900 focus:outline-none focus:bg-blue-50/40"
                          />
                        </td>
                        <td className="p-0">
                          <NumberInput
                            min={0.001}
                            emptyFallback={1}
                            required
                            value={s.faktorKeDasar}
                            onChange={(val) => {
                              const updated = [...satuanList];
                              updated[idx].faktorKeDasar = val;
                              setSatuanList(updated);
                            }}
                            className="w-full h-9 text-center px-1.5 bg-transparent text-caption font-mono text-slate-900 focus:outline-none focus:bg-blue-50/40"
                          />
                        </td>
                        <td className="py-2 px-2.5 text-right text-caption font-mono text-slate-500 whitespace-nowrap">
                          1 {unitName} = {formatDecimal(faktor)} {baseUnitLabel}
                        </td>
                        {satuanList.length > 1 && (
                          <td className="p-0 text-center">
                            <button
                              type="button"
                              onClick={() => handleRemoveSatuanRow(idx)}
                              className="w-full h-9 flex items-center justify-center text-slate-400 hover:text-rose-600 hover:bg-rose-50/60 transition-colors cursor-pointer focus:outline-none"
                              title="Hapus baris satuan ini"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </section>

        {/* PENGATURAN HARGA */}
        <section className="space-y-3 pt-6 border-t border-slate-200 dark:border-[#344256]">
          <div className="flex items-center justify-between gap-2">
            <Text as="h4" size="caption" weight="bold" className="uppercase tracking-wider">
              Pengaturan Harga
            </Text>
            {canToggleCost && (
              <button
                type="button"
                disabled={togglingHargaBeli}
                onClick={handleToggleHargaBeli}
                className="inline-flex items-center gap-1.5 text-caption font-medium text-slate-500 hover:text-slate-900 cursor-pointer disabled:opacity-50"
                title="Aktifkan atau nonaktifkan pencatatan harga beli secara global"
              >
                <span
                  className={`w-7 h-4 rounded-full transition-colors relative inline-flex items-center ${
                    costMeta.hargaBeliAktif ? "bg-emerald-500" : "bg-slate-200"
                  }`}
                >
                  <span
                    className={`w-3 h-3 bg-white rounded-full shadow transition-transform ${
                      costMeta.hargaBeliAktif ? "translate-x-3.5" : "translate-x-0.5"
                    }`}
                  />
                </span>
                <span>Harga beli {costMeta.hargaBeliAktif ? "Aktif" : "Nonaktif"}</span>
              </button>
            )}
          </div>

          {costMeta.showCost && buyUnit && (
            <div className="flex items-center justify-between px-3 py-2.5 rounded-xl border border-slate-200 bg-slate-50/70 gap-3">
              <span className="text-slate-600 text-caption">
                Harga beli per{" "}
                <strong className="text-slate-900">{buyUnit.namaSatuan || baseUnitLabel}</strong>
              </span>
              <div className="flex items-center gap-1.5 bg-white border border-slate-200 rounded-lg px-2.5 h-9 focus-within:border-slate-900">
                <span className="text-caption text-slate-400">Rp</span>
                <input
                  type="text"
                  inputMode="numeric"
                  placeholder="0"
                  value={buyUnit.hargaBeli ? buyUnit.hargaBeli.toLocaleString("id-ID") : ""}
                  onChange={(e) => {
                    const digits = e.target.value.replace(/\D/g, "");
                    const updated = [...satuanList];
                    updated[selectedBuyIdx].hargaBeli = digits ? parseInt(digits, 10) : 0;
                    setSatuanList(updated);
                  }}
                  className="text-caption font-semibold bg-transparent text-slate-900 w-24 text-right focus:outline-none tabular-nums"
                />
              </div>
            </div>
          )}

          <div className="rounded-xl border border-slate-200 overflow-hidden bg-white">
            <table className="w-full text-left text-caption border-collapse">
              <thead className="text-slate-500 border-b border-slate-200 bg-slate-50">
                <tr className="divide-x divide-slate-200">
                  <th className="py-2 px-2.5 font-semibold">Satuan</th>
                  <th className="py-2 px-2.5 font-semibold text-right">Harga Jual</th>
                  {costMeta.showCost && (
                    <th className="py-2 px-2.5 font-semibold text-right">Harga Beli</th>
                  )}
                  <th className="py-2 px-2.5 font-semibold text-right whitespace-nowrap">
                    Per {baseUnitLabel}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-slate-600">
                {satuanList.map((s, idx) => {
                  const faktor = Number(s.faktorKeDasar) || 1;
                  const perDasar = Math.round((Number(s.hargaJual) || 0) / faktor);
                  const margin = calculateMargin(Number(s.hargaJual) || 0, Number(s.hargaBeli ?? 0));
                  return (
                    <tr key={idx} className="divide-x divide-slate-200">
                      <td className="py-2 px-2.5 font-medium text-slate-900 capitalize whitespace-nowrap">
                        <div className="flex items-center gap-1 flex-wrap">
                          <span>{s.namaSatuan || `Satuan ${idx + 1}`}</span>
                          {idx === selectedSellIdx && (
                            <span className="px-1 py-0.5 rounded bg-blue-50 text-blue-600 text-micro font-bold">
                              Jual
                            </span>
                          )}
                          {idx === selectedBuyIdx && (
                            <span className="px-1 py-0.5 rounded bg-amber-50 text-amber-700 text-micro font-bold">
                              Beli
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="p-0">
                        <input
                          type="text"
                          inputMode="numeric"
                          placeholder="0"
                          value={s.hargaJual ? s.hargaJual.toLocaleString("id-ID") : ""}
                          onChange={(e) => {
                            const digits = e.target.value.replace(/\D/g, "");
                            const updated = [...satuanList];
                            updated[idx].hargaJual = digits ? parseInt(digits, 10) : 0;
                            setSatuanList(updated);
                          }}
                          className="w-full h-9 px-2.5 bg-transparent text-caption font-semibold text-right text-slate-900 focus:outline-none focus:bg-blue-50/40 tabular-nums"
                        />
                      </td>
                      {costMeta.showCost && (
                        <td className="p-0">
                          <input
                            type="text"
                            inputMode="numeric"
                            placeholder="0"
                            value={s.hargaBeli ? s.hargaBeli.toLocaleString("id-ID") : ""}
                            onChange={(e) => {
                              const digits = e.target.value.replace(/\D/g, "");
                              const updated = [...satuanList];
                              updated[idx].hargaBeli = digits ? parseInt(digits, 10) : 0;
                              setSatuanList(updated);
                            }}
                            className="w-full h-9 px-2.5 bg-transparent text-caption font-medium text-right text-slate-700 focus:outline-none focus:bg-blue-50/40 tabular-nums"
                          />
                        </td>
                      )}
                      <td className="py-2 px-2.5 text-right text-caption whitespace-nowrap tabular-nums">
                        <div className="font-semibold text-slate-700">
                          {formatRupiah(perDasar)}
                        </div>
                        {costMeta.showCost && Number(s.hargaBeli) > 0 && (
                          <div
                            className={`text-micro font-semibold ${
                              margin.nominal >= 0 ? "text-emerald-600" : "text-rose-600"
                            }`}
                          >
                            {margin.percent !== null ? `Margin ${margin.percent}%` : formatRupiah(margin.nominal)}
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p className="text-caption text-slate-400">
            Harga jual boleh dikosongkan. Produk tetap bisa disimpan dengan harga Rp 0 dan akan muncul pada filter <span className="font-semibold text-slate-500">Tanpa harga</span> sampai harga diisi.
          </p>
        </section>

        {/* PENGATURAN STOK */}
        <section className="space-y-3 pt-6 border-t border-slate-200 dark:border-[#344256]">
          <Text as="h4" size="caption" weight="bold" className="uppercase tracking-wider">
            Pengaturan Stok
          </Text>

          <div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-caption font-semibold text-slate-700 dark:text-[#CBD5E1] mb-1.5">
                  Jumlah Stok Minimum
                </label>
                <div className="relative flex items-center">
                  <NumberInput
                    min={0}
                    emptyFallback={0}
                    value={stokMinimum}
                    onChange={setStokMinimum}
                    className="w-full h-10 pl-3 pr-12 rounded-xl border border-slate-200 bg-white text-caption font-mono font-semibold text-slate-900 focus:outline-none focus:border-slate-900 focus:ring-2 focus:ring-slate-900/10 transition-all tabular-nums"
                  />
                  <span className="absolute right-3 text-caption text-slate-400 pointer-events-none">
                    {baseUnitLabel}
                  </span>
                </div>
              </div>

              <div>
                <label className="block text-caption font-semibold text-slate-700 dark:text-[#CBD5E1] mb-1.5">
                  Satuan Stok
                </label>
                <div className="h-10 px-3 rounded-xl border border-slate-200 bg-slate-50/70 flex items-center text-caption font-semibold text-slate-700 capitalize">
                  {baseUnitLabel}
                </div>
              </div>
            </div>
            <p className="text-caption text-slate-400 mt-1.5">
              Sistem akan memberikan peringatan ketika stok mencapai batas minimum.
            </p>
          </div>

          {mode === "EDIT" && product && (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between px-3 py-2.5 rounded-xl border border-slate-200 bg-slate-50/60">
                <span className="text-slate-600 text-caption font-medium">
                  {isRefill ? "Stok terisi tersedia" : "Stok tersedia"}
                </span>
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-slate-900 text-caption tabular-nums">
                    {formatDecimal(availableStock)} {product.satuanDasar}
                  </span>
                  <span className={`text-micro font-semibold px-2 py-0.5 rounded-full ${stockBadge.cls}`}>
                    {stockBadge.label}
                  </span>
                </div>
              </div>

              <div className="flex items-center justify-between px-3 py-2.5 rounded-xl border border-slate-200 bg-slate-50/60">
                <span className="text-slate-600 text-caption font-medium">Mode Isi Ulang (Galon)</span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={isRefill}
                  onClick={() => setIsRefill(!isRefill)}
                  className={`w-11 h-6 rounded-full transition-colors relative inline-flex items-center cursor-pointer ${
                    isRefill ? "bg-blue-500" : "bg-slate-300"
                  }`}
                >
                  <span
                    className={`w-5 h-5 bg-white rounded-full shadow-sm transition-transform ${
                      isRefill ? "translate-x-5" : "translate-x-0.5"
                    }`}
                  />
                </button>
              </div>

              {isRefill && (
                <div>
                  <label className="block text-caption font-medium text-slate-600 mb-1.5">
                    Stok kosong
                  </label>
                  <NumberInput
                    min={0}
                    emptyFallback={0}
                    value={stokKosong}
                    onChange={setStokKosong}
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-white text-caption font-mono font-semibold text-slate-900 focus:outline-none focus:border-slate-900 focus:ring-2 focus:ring-slate-900/10 transition-all tabular-nums"
                  />
                </div>
              )}
            </div>
          )}
        </section>

        {/* 5. TOMBOL AKSI */}
        <div className="pt-4 border-t border-slate-100 flex items-center gap-2.5">
          <button
            type="button"
            onClick={onCancel}
            className="flex-1 h-11 rounded-xl font-bold text-caption text-slate-700 bg-slate-100 hover:bg-slate-200 border border-slate-200 transition-all flex items-center justify-center active:scale-95 cursor-pointer"
          >
            Batal
          </button>
          <button
            type="submit"
            disabled={isSubmitting}
            className="flex-[2] h-11 rounded-xl font-bold text-caption text-white transition-all shadow-sm flex items-center justify-center gap-2 active:scale-95 disabled:opacity-50 cursor-pointer"
            style={{ background: "var(--primary)" }}
          >
            <Save className="w-4 h-4" />
            <span>{isSubmitting ? "Menyimpan..." : "Simpan Produk"}</span>
          </button>
        </div>
      </>
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    setSuccess(null);

    if (!editingProductId && isMultiVariant) {
      const filledRows = variantRows.filter(
        (r) =>
          r.nama.trim() !== "" ||
          r.barcode.trim() !== "" ||
          r.hargaJual > 0 ||
          r.stokAwal > 0
      );

      if (filledRows.length === 0) {
        setError("Minimal isi 1 baris varian produk");
        setSubmitting(false);
        return;
      }

      for (let i = 0; i < filledRows.length; i++) {
        if (!filledRows[i].nama.trim()) {
          setError(`Nama produk pada baris #${i + 1} wajib diisi`);
          setSubmitting(false);
          return;
        }
      }

      const groupName = nama.trim();
      if (groupName.length < 2) {
        setError("Nama induk / merek produk minimal 2 karakter");
        setSubmitting(false);
        return;
      }

      try {
        const cleanSatuan = satuanDasar.trim() || "pcs";
        const res = await fetch("/api/product-groups", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            nama: groupName,
            brand: detectBrandFromName(groupName) || groupName,
            kategoriId: kategoriId || null,
            variants: filledRows.map((r) => ({
              variantName: r.nama.trim(),
              barcode: r.barcode.trim() || null,
              satuanDasar: cleanSatuan,
              stokMinimum: Number(stokMinimum) || 0,
              stokAwal: Number(r.stokAwal) || 0,
              satuanList: [
                {
                  namaSatuan: cleanSatuan,
                  faktorKeDasar: 1,
                  hargaJual: Number(r.hargaJual) || 0,
                  ...(costMeta.showCost ? { hargaBeli: Number(r.hargaBeli) || 0 } : {}),
                  isDefault: true,
                },
              ],
            })),
          }),
        });

        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Gagal menyimpan varian produk");

        setSuccess(data.message || `${filledRows.length} varian "${groupName}" berhasil disimpan`);
        setIsModalOpen(false);
        fetchData();
      } catch (err: any) {
        setError(err.message);
      } finally {
        setSubmitting(false);
      }
      return;
    }

    for (const s of satuanList) {
      if (!s.namaSatuan) {
        setError("Nama satuan tidak boleh kosong");
        setSubmitting(false);
        return;
      }
      if (s.faktorKeDasar <= 0) {
        setError("Faktor konversi harus lebih dari 0");
        setSubmitting(false);
        return;
      }
    }

    try {
      const payload = {
        ...(sku.trim() ? { sku: sku.trim() } : {}),
        nama,
        merek: merek.trim() || null,
        kategoriId: kategoriId || null,
        barcode: barcode.trim() || null,
        satuanDasar,
        stokMinimum: Number(stokMinimum),
        aktif,
        satuanList: satuanList.map((s) => ({
          ...(s.id ? { id: s.id } : {}),
          namaSatuan: s.namaSatuan,
          faktorKeDasar: Number(s.faktorKeDasar),
          hargaJual: Number(s.hargaJual) || 0,
          ...(costMeta.showCost ? { hargaBeli: Number(s.hargaBeli) || 0 } : {}),
          isDefault: Boolean(s.isDefault),
          isDefaultBeli: Boolean(s.isDefaultBeli),
        })),
      };

      const url = editingProductId ? `/api/products/${editingProductId}` : "/api/products";
      const method = editingProductId ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal menyimpan produk");

      setSuccess(`Produk "${nama}" berhasil disimpan`);
      setIsModalOpen(false);
      fetchData();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleDuplicate = async (p: ProductItem) => {
    if (duplicatingId) return;
    setDuplicatingId(p.id);
    setError("");
    try {
      const res = await fetch(`/api/products/${p.id}/duplicate`, {
        method: "POST",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal menduplikat produk");

      setSuccess(data.message || `Produk "${p.nama}" berhasil diduplikat dengan SKU baru`);
      await fetchData();
    } catch (err: any) {
      setError(err.message || "Gagal menduplikat produk");
    } finally {
      setDuplicatingId(null);
    }
  };

  const handleDelete = (p: ProductItem) => {
    setDeleteTarget(p);
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/products/${deleteTarget.id}`, { method: "DELETE" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal menghapus produk");

      setSuccess(
        data.message || `Produk "${deleteTarget.nama}" diarsipkan (dinonaktifkan)`
      );
      if (detailProduct?.product.id === deleteTarget.id) {
        setDetailProduct(null);
        setIsDrawerEditing(false);
      }
      setDeleteTarget(null);
      fetchData();
    } catch (err: any) {
      setError(err.message);
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  const handleRestore = async (p: ProductItem) => {
    setRestoringId(p.id);
    try {
      const res = await fetch(`/api/products/${p.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ aktif: true }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal mengaktifkan produk");
      setSuccess(`Produk "${p.nama}" berhasil diaktifkan kembali.`);
      if (detailProduct?.product.id === p.id) setDetailProduct(null);
      fetchData();
    } catch (err: any) {
      setError(err.message || "Gagal mengaktifkan produk");
    } finally {
      setRestoringId(null);
    }
  };

  const confirmPermanentDelete = async () => {
    if (!permanentDeleteTarget) return;
    setPermanentDeleting(true);
    try {
      const res = await fetch(
        `/api/products/${permanentDeleteTarget.id}?permanent=true`,
        { method: "DELETE" }
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal menghapus produk permanen");

      setSuccess(data.message || `Produk "${permanentDeleteTarget.nama}" berhasil dihapus permanen.`);
      if (detailProduct?.product.id === permanentDeleteTarget.id) {
        setDetailProduct(null);
        setIsDrawerEditing(false);
      }
      setPermanentDeleteTarget(null);
      fetchData();
    } catch (err: any) {
      setError(err.message || "Gagal menghapus produk permanen");
      setPermanentDeleteTarget(null);
    } finally {
      setPermanentDeleting(false);
    }
  };

  const activeProducts = allMatched.filter(
    (p) => p.aktif !== false && !p.nama.startsWith("[Dihapus] ")
  );
  // Hitungan chip berasal dari agregat server, bukan dari tab/pencarian aktif.
  const counts = serverCounts ?? buildToolbarChipCounts(allMatched);
  const archivedCount = counts.nonaktif;

  const canManageProduct = Boolean(userAccess && hasPermission(userAccess, "produk:manage"));
  const canEditPrice = Boolean(
    userAccess && hasAnyPermission(userAccess, ["produk:manage", "produk:price", "satuan:manage"])
  );
  const canToggleCost =
    userAccess?.role === "OWNER" || (userAccess ? hasPermission(userAccess, "settings:manage") : false);
  const canPropose = Boolean(userAccess && hasPermission(userAccess, "pengajuan:create"));
  const canApproveProposal = Boolean(userAccess && hasPermission(userAccess, "pengajuan:approve"));

  const merekOptions = Array.from(
    new Set(
      activeProducts
        .map((p) => (p.merek || p.group?.brand)?.trim())
        .filter((v): v is string => Boolean(v))
    )
  ).sort((a, b) => a.localeCompare(b, "id"));

  // Server sudah mengirim produk yang lolos seluruh filter (AND) untuk diekspor.
  const filteredProducts = allMatched;

  return (
    <div className="w-full flex flex-col lg:flex-1 lg:min-h-0 lg:overflow-hidden select-none">
      {/* Header & Filter Fixed at Top */}
      <div className="shrink-0">
        <div className="pb-6 border-b border-slate-200 dark:border-zinc-800 flex items-center justify-between gap-4">
          <div className="min-w-0">
            <div className="flex items-center gap-2.5 flex-wrap">
              <Heading level={2} size="display">Daftar Produk &amp; Harga</Heading>
              {!loading && (
                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-caption font-semibold bg-slate-100 dark:bg-zinc-800 text-slate-700 dark:text-zinc-300 tabular-nums">
                  {counts.semua.toLocaleString("id-ID")} produk
                </span>
              )}
            </div>
            <Text as="p" size="caption" tone="muted" className="mt-1">
              {costMeta.showCost
                ? "Kelola produk sembako, SKU, multi-satuan, harga jual/beli, dan stok minimum."
                : "Kelola produk sembako, SKU, multi-satuan, harga jual, dan ketersediaan stok."}
            </Text>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {canManageProduct && (
              <button
                onClick={openCreateModal}
                className="h-10 px-3.5 sm:px-4 bg-slate-900 hover:bg-slate-800 dark:bg-white dark:hover:bg-zinc-200 active:scale-95 text-white dark:text-zinc-900 font-semibold rounded-xl transition-all flex items-center gap-1.5 text-caption cursor-pointer"
              >
                <span className="hidden sm:inline">Tambah produk</span>
                <span className="sm:hidden">Tambah</span>
              </button>
            )}
            {!canManageProduct && canPropose && (
              <button
                onClick={() => {
                  setProposalMode("PRODUK_BARU");
                  setProposalTargetProduct(null);
                  setProposalInitialBarcode(null);
                  setProposalDrawerOpen(true);
                }}
                className="h-10 px-3.5 sm:px-4 bg-slate-900 hover:bg-slate-800 dark:bg-white dark:hover:bg-zinc-200 active:scale-95 text-white dark:text-zinc-900 font-semibold rounded-xl transition-all flex items-center gap-1.5 text-caption cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Ajukan produk baru</span>
                <span className="sm:hidden">Ajukan</span>
              </button>
            )}
            {(canApproveProposal || canPropose) && (
              <button
                type="button"
                onClick={() => setIsReviewProposalOpen(true)}
                className="h-10 px-3 bg-white dark:bg-zinc-900 hover:bg-slate-50 dark:hover:bg-zinc-800 text-slate-700 dark:text-zinc-200 border border-slate-200 dark:border-zinc-700 active:scale-95 font-semibold rounded-xl transition-all flex items-center gap-1.5 text-caption cursor-pointer"
                title={canApproveProposal ? "Tinjau pengajuan kasir" : "Lihat status pengajuan saya"}
              >
                <Inbox className="w-3.5 h-3.5 shrink-0" />
                <span className="hidden sm:inline">Pengajuan</span>
                {pendingProposalCount > 0 && (
                  <span className="px-1.5 py-0.5 rounded-full bg-amber-100 text-amber-800 text-micro font-bold tabular-nums">
                    {pendingProposalCount}
                  </span>
                )}
              </button>
            )}
            {canManageProduct && (
              <button
                type="button"
                onClick={() => setIsImportOpen(true)}
                className="h-10 w-10 sm:w-auto sm:px-3.5 bg-white dark:bg-zinc-900 hover:bg-slate-50 dark:hover:bg-zinc-800 text-slate-700 dark:text-zinc-200 border border-slate-200 dark:border-zinc-700 active:scale-95 font-semibold rounded-xl transition-all flex items-center justify-center gap-1.5 text-caption cursor-pointer"
                title="Import data barang dari CSV"
              >
                <Upload className="w-4 h-4 shrink-0 text-blue-600" />
                <span className="hidden sm:inline">Import</span>
              </button>
            )}
            <button
              type="button"
              disabled={filteredProducts.length === 0}
              onClick={() => downloadProductsCsv(filteredProducts, costMeta.showCost)}
              className="h-10 w-10 sm:w-auto sm:px-3.5 bg-white dark:bg-zinc-900 hover:bg-slate-50 dark:hover:bg-zinc-800 text-slate-700 dark:text-zinc-200 border border-slate-200 dark:border-zinc-700 active:scale-95 font-semibold rounded-xl transition-all flex items-center justify-center gap-1.5 text-caption cursor-pointer disabled:opacity-40"
              title="Export data barang sesuai filter aktif ke CSV"
            >
              <Download className="w-4 h-4 shrink-0 text-emerald-600" />
              <span className="hidden sm:inline">Export</span>
            </button>
            <button
              onClick={() => {
                setScannerTarget("SEARCH");
                setIsScannerOpen(true);
              }}
              className="h-10 w-10 sm:w-auto sm:px-3.5 bg-white dark:bg-zinc-900 hover:bg-slate-50 dark:hover:bg-zinc-800 text-slate-700 dark:text-zinc-200 border border-slate-200 dark:border-zinc-700 active:scale-95 font-semibold rounded-xl transition-all flex items-center justify-center gap-1.5 text-caption cursor-pointer"
              title="Scan barcode produk untuk mencari barang"
            >
              <Barcode className="w-4 h-4 shrink-0" />
              <span className="hidden sm:inline">Scan barcode</span>
            </button>
            <div className="relative">
              <button
                type="button"
                onClick={() => setIsDownloadMenuOpen((prev) => !prev)}
                className="h-10 w-10 bg-white dark:bg-zinc-900 hover:bg-slate-50 dark:hover:bg-zinc-800 text-slate-600 dark:text-zinc-300 border border-slate-200 dark:border-zinc-700 active:scale-95 rounded-xl transition-all flex items-center justify-center cursor-pointer"
                title="Menu lainnya"
                aria-label="Menu lainnya"
              >
                <MoreHorizontal className="w-4 h-4" />
              </button>

              {isDownloadMenuOpen && (
                <>
                  <div
                    className="fixed inset-0 z-30"
                    onClick={() => setIsDownloadMenuOpen(false)}
                  />
                  <div className="absolute right-0 mt-1.5 w-60 rounded-xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 shadow-lg py-1.5 z-40">
                    {canManageProduct && (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            setIsDownloadMenuOpen(false);
                            setIsVariantGroupOpen(true);
                          }}
                          className="w-full px-3.5 py-2 text-left text-caption font-semibold text-slate-700 dark:text-zinc-200 hover:bg-slate-50 dark:hover:bg-zinc-800 flex items-center gap-2.5 cursor-pointer"
                        >
                          <Layers className="w-3.5 h-3.5 text-violet-600" />
                          <span>Tambah Produk Bervarian</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setIsDownloadMenuOpen(false);
                            setIsImportOpen(true);
                          }}
                          className="w-full px-3.5 py-2 text-left text-caption font-semibold text-slate-700 dark:text-zinc-200 hover:bg-slate-50 dark:hover:bg-zinc-800 flex items-center gap-2.5 cursor-pointer"
                        >
                          <Upload className="w-3.5 h-3.5 text-blue-600" />
                          <span>Import Data (.csv)</span>
                        </button>
                        <button
                          type="button"
                          disabled={filteredProducts.length === 0}
                          onClick={() => {
                            setIsDownloadMenuOpen(false);
                            downloadProductsCsv(filteredProducts, costMeta.showCost);
                          }}
                          className="w-full px-3.5 py-2 text-left text-caption font-semibold text-slate-700 dark:text-zinc-200 hover:bg-slate-50 dark:hover:bg-zinc-800 disabled:opacity-40 flex items-center gap-2.5 cursor-pointer"
                          title="Sesuai filter aktif"
                        >
                          <Download className="w-3.5 h-3.5 text-emerald-600" />
                          <span>Export Data Barang (.csv)</span>
                        </button>
                      </>
                    )}
                    <button
                      type="button"
                      disabled={downloadingPriceList || products.length === 0}
                      onClick={async () => {
                        setIsDownloadMenuOpen(false);
                        setDownloadingPriceList(true);
                        try {
                          await downloadPriceListPdf(products);
                        } finally {
                          setDownloadingPriceList(false);
                        }
                      }}
                      className="w-full px-3.5 py-2 text-left text-caption font-semibold text-slate-700 dark:text-zinc-200 hover:bg-slate-50 dark:hover:bg-zinc-800 disabled:opacity-40 flex items-center gap-2.5 cursor-pointer"
                    >
                      <FileText className="w-3.5 h-3.5 text-rose-500" />
                      <span>{downloadingPriceList ? "Menyiapkan PDF..." : "Download Harga (PDF)"}</span>
                    </button>
                    <button
                      type="button"
                      disabled={products.length === 0}
                      onClick={() => {
                        setIsDownloadMenuOpen(false);
                        downloadPriceListCsv(products, costMeta.showCost);
                      }}
                      className="w-full px-3.5 py-2 text-left text-caption font-semibold text-slate-700 dark:text-zinc-200 hover:bg-slate-50 dark:hover:bg-zinc-800 disabled:opacity-40 flex items-center gap-2.5 cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5 text-slate-500" />
                      <span>Download Harga (.csv)</span>
                    </button>
                    {(canManageProduct || canToggleCost) && (
                      <div className="my-1 border-t border-slate-100 dark:border-zinc-800" />
                    )}
                    {canManageProduct && (
                      <button
                        type="button"
                        onClick={() => {
                          setIsDownloadMenuOpen(false);
                          setIsHargaNaikOpen(true);
                        }}
                        className="w-full px-3.5 py-2 text-left text-caption font-semibold text-amber-700 dark:text-amber-300 hover:bg-amber-50/70 dark:hover:bg-amber-950/30 flex items-center gap-2.5 cursor-pointer"
                      >
                        <TrendingUp className="w-3.5 h-3.5" />
                        <span>Harga Naik</span>
                      </button>
                    )}
                    {canToggleCost && (
                      <button
                        type="button"
                        disabled={togglingHargaBeli}
                        onClick={handleToggleHargaBeli}
                        className="w-full px-3.5 py-2 text-left text-caption font-semibold text-slate-700 dark:text-zinc-200 hover:bg-slate-50 dark:hover:bg-zinc-800 flex items-center justify-between gap-2 cursor-pointer"
                      >
                        <span>Pencatatan Harga Beli</span>
                        <span
                          className={`px-1.5 py-0.5 rounded-full text-micro font-bold ${
                            costMeta.hargaBeliAktif
                              ? "bg-emerald-50 text-emerald-700"
                              : "bg-slate-100 text-slate-500"
                          }`}
                        >
                          {togglingHargaBeli ? "..." : costMeta.hargaBeliAktif ? "Aktif" : "Nonaktif"}
                        </span>
                      </button>
                    )}
                  </div>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Baris 1: pencarian tanpa kotak + muat ulang */}
        <div className="pt-4 flex items-center justify-between gap-4">
          <div className="relative w-full sm:max-w-xs">
            <Search className="absolute left-0 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
            <input
              type="text"
              placeholder="Cari nama, merek, SKU, atau barcode"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              aria-label="Cari produk"
              className="w-full pl-6 pr-6 h-9 bg-transparent border-b border-slate-200 dark:border-zinc-700 text-body text-slate-900 dark:text-zinc-100 placeholder-slate-400 dark:placeholder-zinc-500 focus:outline-none focus:border-slate-900 dark:focus:border-white focus-visible:ring-0 transition-colors"
            />
            {searchInput && (
              <button
                type="button"
                onClick={() => {
                  setSearchInput("");
                  setSearchQuery("");
                }}
                className="absolute right-0 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-zinc-200 p-0.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 rounded"
                title="Hapus pencarian"
                aria-label="Hapus pencarian"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
          <button
            type="button"
            onClick={fetchData}
            className="h-8 w-8 rounded-lg text-slate-400 dark:text-zinc-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-zinc-800 flex items-center justify-center transition-colors active:scale-95 shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900"
            title="Muat ulang"
            aria-label="Muat ulang"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin text-blue-500" : ""}`} />
          </button>
        </div>

        {/* Baris 2: chip filter — satu baris, digeser ke samping tanpa scrollbar */}
        <div className="mt-3 flex items-center gap-2 overflow-x-auto no-scrollbar py-1">
          {[
            { value: "", label: "Semua", count: counts.semua, accent: "default" as const },
            {
              value: CHIP_PENYESUAIAN_HARGA,
              label: "Penyesuaian Harga",
              count: counts.penyesuaianHarga,
              accent: "violet" as const,
            },
            {
              value: CHIP_BARU_UPDATE,
              label: "Baru / Update",
              count: counts.baruUpdate,
              accent: "blue" as const,
            },
            ...categories.map((c) => ({
              value: c.id,
              label: c.nama,
              count: counts.categories[c.id] || 0,
              accent: "default" as const,
            })),
          ]
            .filter((chip) => chip.value === "" || chip.count > 0)
            .map((chip) => {
              const isSelected = selectedKategori === chip.value;
              const style = isSelected
                ? chip.accent === "violet"
                  ? "bg-[#6d28d9] border-[#6d28d9] text-white"
                  : chip.accent === "blue"
                  ? "bg-[#2563eb] border-[#2563eb] text-white"
                  : "bg-[#111827] border-[#111827] text-white dark:bg-white dark:border-white dark:text-zinc-900"
                : chip.accent === "violet"
                ? "bg-[#f5f3ff] border-[#ddd6fe] text-[#6d28d9] hover:bg-[#ede9fe]"
                : chip.accent === "blue"
                ? "bg-[#eff6ff] border-[#bfdbfe] text-[#2563eb] hover:bg-[#dbeafe]"
                : "bg-white border-slate-200 text-[#374151] hover:border-slate-400 dark:bg-zinc-900 dark:border-zinc-700 dark:text-zinc-300";
              const countStyle = isSelected
                ? "text-white/70 dark:text-zinc-900/60"
                : chip.accent === "violet"
                ? "text-[#6d28d9]/70"
                : chip.accent === "blue"
                ? "text-[#2563eb]/70"
                : "text-slate-400 dark:text-zinc-500";
              return (
                <button
                  key={chip.value}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => setSelectedKategori(chip.value)}
                  className={`shrink-0 h-[34px] px-3.5 rounded-full border whitespace-nowrap text-body font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-2 dark:focus-visible:ring-white ${style}`}
                >
                  <span>{chip.label}</span>
                  <span className={`text-micro tabular-nums ${countStyle}`}>{chip.count}</span>
                </button>
              );
            })}
        </div>

        {/* Baris 3: tab + mode tampilan */}
        <div className="mt-0 border-b border-slate-200 dark:border-zinc-800">
          <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
            <div
              role="tablist"
              aria-label="Filter status produk"
              className="flex items-center overflow-x-auto no-scrollbar"
            >
              {TOOLBAR_TABS.map((tab, idx) => {
                const isSelected = filters.tab === tab.id;
                return (
                  <button
                    key={tab.id}
                    ref={(el) => {
                      tabRefs.current[idx] = el;
                    }}
                    type="button"
                    role="tab"
                    aria-selected={isSelected}
                    tabIndex={isSelected ? 0 : -1}
                    onKeyDown={(event) => handleTabKeyDown(event, idx)}
                    onClick={() => setFilterStok(tab.id)}
                    className={`py-2.5 pr-5 -mb-px border-b-2 whitespace-nowrap text-body transition-colors cursor-pointer shrink-0 rounded-t-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 dark:focus-visible:ring-white ${
                      isSelected
                        ? "border-slate-900 text-slate-900 font-semibold dark:border-white dark:text-white"
                        : "border-transparent text-slate-500 dark:text-zinc-400 hover:text-slate-800 dark:hover:text-zinc-200 font-medium"
                    }`}
                  >
                    {tab.label}
                    {tab.id === "nonaktif" ? ` (${archivedCount})` : ""}
                  </button>
                );
              })}
            </div>
            <div className="flex items-center gap-2.5 pb-2 sm:pb-0 text-caption">
              <div className="inline-flex items-center gap-1.5">
                <button
                  type="button"
                  aria-pressed={viewMode === "grouped"}
                  onClick={() => setViewMode("grouped")}
                  className={`py-2.5 transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 rounded-sm dark:focus-visible:ring-white ${
                    viewMode === "grouped"
                      ? "text-slate-900 dark:text-white font-semibold"
                      : "text-slate-400 dark:text-zinc-500 hover:text-slate-700 dark:hover:text-zinc-300 font-normal"
                  }`}
                >
                  Dikelompokkan
                </button>
                <span className="text-slate-300 dark:text-zinc-700 select-none">/</span>
                <button
                  type="button"
                  aria-pressed={viewMode === "flat"}
                  onClick={() => setViewMode("flat")}
                  className={`py-2.5 transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 rounded-sm dark:focus-visible:ring-white ${
                    viewMode === "flat"
                      ? "text-slate-900 dark:text-white font-semibold"
                      : "text-slate-400 dark:text-zinc-500 hover:text-slate-700 dark:hover:text-zinc-300 font-normal"
                  }`}
                >
                  Per varian
                </button>
              </div>
              {!loading && (
                <span className="text-slate-400 dark:text-zinc-500 tabular-nums whitespace-nowrap">
                  · {Math.min(currentPage * pageSize, totalRows)}/{totalRows}
                </span>
              )}
            </div>
          </div>
        </div>

        <PopupAlert type="error" message={error} onClear={() => setError(null)} />
        <PopupAlert type="success" message={success} onClear={() => setSuccess(null)} />
      </div>

      {/* Tabel Produk Minimalist (Scrollable Internal, Sticky Header) */}
      <DataTableContainer>
        <DataTable>
            <DataTableHeader>
              <tr>
                <DataTableHead>Nama Barang</DataTableHead>
                <DataTableHead>Barcode</DataTableHead>
                <DataTableHead>Merek</DataTableHead>
                <DataTableHead>Kategori</DataTableHead>
                {costMeta.showCost && <DataTableHead align="right">Harga Beli</DataTableHead>}
                <DataTableHead align="right">Harga Jual</DataTableHead>
                <DataTableHead align="right">Stok</DataTableHead>
                <DataTableHead align="center">Aksi</DataTableHead>
              </tr>
            </DataTableHeader>
            <DataTableBody>
              {loading ? (
                <TableSkeletonRows rows={8} cols={costMeta.showCost ? 8 : 7} />
              ) : filteredProducts.length === 0 ? (
                <DataTableEmpty colSpan={costMeta.showCost ? 8 : 7}>
                  Tidak ada produk yang cocok.
                </DataTableEmpty>
              ) : (
                (() => {
                  const renderProductRow = (
                    p: ProductItem,
                    idBarang: string,
                    isVariantChild = false
                  ) => {
                    const stok = Number(p.stokCache);
                    const min = Number(p.stokMinimum);
                    const isHabis = stok <= 0;
                    const isMenipis = stok > 0 && stok <= min;
                    const isLowStock = stok <= min;

                    const satuanEceran = p.satuanProduk.reduce((prev, cur) =>
                      Number(cur.faktorKeDasar) <= Number(prev.faktorKeDasar) ? cur : prev,
                      p.satuanProduk[0]
                    );
                    const satuanGrosir = p.satuanProduk.length > 1
                      ? p.satuanProduk.reduce((prev, cur) =>
                          Number(cur.faktorKeDasar) > Number(prev.faktorKeDasar) ? cur : prev,
                          p.satuanProduk[0]
                        )
                      : null;
                    const hargaEceran = satuanEceran?.hargaJual || 0;
                    const hargaBeliEceran = satuanEceran?.hargaBeli;
                    const margin = calculateMargin(hargaEceran, hargaBeliEceran);
                    const konversiStokDisplay = satuanGrosir && Number(satuanGrosir.faktorKeDasar) > 1
                      ? Math.floor(stok / Number(satuanGrosir.faktorKeDasar))
                      : null;
                    const displaySku = p.sku || idBarang;
                    const displayBarcode = p.barcode || p.barcodes?.[0]?.code || "";

                    return (
                      <tr
                        key={p.id}
                        className={`transition-colors duration-150 ${
                          isVariantChild
                            ? "bg-slate-50/50 dark:bg-zinc-900/40 hover:bg-slate-100/70 dark:hover:bg-zinc-800/60"
                            : "hover:bg-slate-50/90 dark:hover:bg-zinc-800/60"
                        }`}
                      >
                        <td className="py-3.5 px-4 min-w-[180px]">
                          <div className={`flex flex-col gap-0.5 ${isVariantChild ? "pl-4" : ""}`}>
                            <span className="text-micro font-mono text-slate-400 dark:text-zinc-500">
                              {displaySku}
                            </span>
                            <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="font-semibold text-slate-900 dark:text-zinc-100 text-body leading-tight">
                              {isVariantChild && p.variantName ? p.variantName : p.nama}
                            </span>
                            {!isVariantChild && p.variantName && (
                              <span className="px-1.5 py-0.5 rounded-full bg-slate-100 dark:bg-zinc-800 text-slate-600 dark:text-zinc-300 text-micro font-semibold">
                                {p.variantName}
                              </span>
                            )}
                            {p.hargaNaik && (
                              <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300 text-micro font-bold whitespace-nowrap">
                                <TrendingUp className="w-2.5 h-2.5" />
                                <span>Harga Naik</span>
                              </span>
                            )}
                            {p.penyesuaianHarga && (
                              <span className="inline-flex items-center px-1.5 py-0.5 rounded-full bg-violet-100 text-violet-700 dark:bg-violet-950/60 dark:text-violet-300 text-micro font-bold whitespace-nowrap">
                                Penyesuaian Harga
                              </span>
                            )}
                            {p.isBaru && (
                              <span className="inline-flex items-center px-1.5 py-0.5 rounded-full bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 text-micro font-bold whitespace-nowrap">
                                Baru
                              </span>
                            )}
                            {!p.isBaru && p.isDiperbarui && (
                              <span className="inline-flex items-center px-1.5 py-0.5 rounded-full bg-blue-100 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300 text-micro font-bold whitespace-nowrap">
                                Update
                              </span>
                            )}
                            {p.aktif === false && (
                              <span className="inline-flex items-center px-1.5 py-0.5 rounded-full bg-slate-200 text-slate-600 dark:bg-zinc-800 dark:text-zinc-400 text-micro font-bold whitespace-nowrap">
                                Nonaktif
                              </span>
                            )}
                            </div>
                          </div>
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <span className={`text-caption font-mono ${displayBarcode ? "text-slate-600 dark:text-zinc-300" : "text-slate-300 dark:text-zinc-600"}`}>
                            {displayBarcode || "-"}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          {(p.merek || p.group?.brand) ? (
                            <span className="text-caption font-medium text-slate-700 dark:text-zinc-300">
                              {p.merek || p.group?.brand}
                            </span>
                          ) : (
                            <span className="text-caption text-slate-300 dark:text-zinc-600">-</span>
                          )}
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <span className="text-caption text-slate-600 dark:text-zinc-300">
                            {p.kategori?.nama || <span className="text-slate-400 italic">Umum</span>}
                          </span>
                        </td>
                        {costMeta.showCost && (
                          <td className="py-3.5 px-4 text-right whitespace-nowrap">
                            <div className="flex flex-col items-end">
                              <span className="text-caption font-medium text-slate-700 dark:text-zinc-300 tabular-nums">
                                {typeof hargaBeliEceran === "number" ? formatRupiah(hargaBeliEceran) : "-"}
                              </span>
                              {typeof hargaBeliEceran === "number" && hargaBeliEceran > 0 && (
                                <span
                                  className={`text-micro font-semibold tabular-nums ${
                                    margin.nominal >= 0 ? "text-emerald-600" : "text-rose-600"
                                  }`}
                                >
                                  {margin.nominal >= 0 ? "+" : ""}
                                  {formatRupiah(margin.nominal)}
                                  {margin.percent !== null ? ` (${margin.percent}%)` : ""}
                                </span>
                              )}
                            </div>
                          </td>
                        )}
                        <td className="py-3.5 px-4 text-right whitespace-nowrap">
                          <div className="flex flex-col items-end">
                            <span className="text-body font-semibold text-slate-900 dark:text-zinc-100 tabular-nums">
                              {formatRupiah(hargaEceran)}
                            </span>
                            {satuanGrosir && (
                              <span className="text-micro text-slate-400 tabular-nums">
                                {satuanGrosir.namaSatuan}: {formatRupiah(satuanGrosir.hargaJual)}
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="py-3.5 px-4 text-right whitespace-nowrap">
                          <div className="inline-flex items-center justify-end gap-1.5">
                            {isLowStock && (
                              <span
                                className={`inline-block w-2 h-2 rounded-full shrink-0 ${
                                  isHabis ? "bg-rose-500" : "bg-amber-500"
                                }`}
                                title={isHabis ? "Stok habis" : "Stok menipis"}
                              />
                            )}
                            <span className={`text-body font-semibold tabular-nums ${
                              isHabis ? "text-rose-600" : isMenipis ? "text-amber-600" : "text-slate-900 dark:text-zinc-100"
                            }`}>
                              {(p.isRefill ?? isRefillProduct(p.nama)) ? `Terisi: ${formatDecimal(stok)}` : formatDecimal(stok)}
                            </span>
                          </div>
                          {(p.isRefill ?? isRefillProduct(p.nama)) && (
                            <div className="text-caption text-slate-400 dark:text-zinc-500 tabular-nums mt-0.5 space-y-0.5">
                              <div>
                                Kosong: <span className="font-semibold text-slate-600 dark:text-zinc-300">{formatDecimal(Number(p.stokKosong ?? 0))}</span>
                              </div>
                              <div className="text-micro font-semibold text-blue-600 dark:text-blue-400">
                                Total: {formatDecimal(stok + Number(p.stokKosong ?? 0))} Stok
                              </div>
                            </div>
                          )}
                          {konversiStokDisplay !== null && (
                            <div className="text-micro text-slate-400 font-normal mt-0.5">
                              ≈ {konversiStokDisplay} {satuanGrosir?.namaSatuan}
                            </div>
                          )}
                        </td>
                        <td className="py-3 px-3 text-center whitespace-nowrap">
                          <div className="inline-flex items-center justify-center gap-0.5">
                            <button
                              onClick={() => setDetailProduct({ product: p, idBarang: displaySku })}
                              className="w-7 h-7 rounded-lg text-slate-400 hover:text-blue-600 hover:bg-blue-50 transition-colors inline-flex items-center justify-center active:scale-95 cursor-pointer"
                              title="Detail produk"
                              aria-label="Detail produk"
                            >
                              <FileText className="w-3.5 h-3.5" />
                            </button>
                            {canEditPrice && (
                              <button
                                onClick={() => {
                                  setDetailProduct({ product: p, idBarang: displaySku });
                                  openEditInDrawer(p);
                                }}
                                className="w-7 h-7 rounded-lg text-slate-400 hover:text-amber-600 hover:bg-amber-50 transition-colors inline-flex items-center justify-center active:scale-95 cursor-pointer"
                                title="Edit produk & harga"
                                aria-label="Edit produk"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                            )}
                            {!canEditPrice && canPropose && (
                              <button
                                onClick={() => {
                                  setProposalMode("UBAH_HARGA");
                                  setProposalTargetProduct(p);
                                  setProposalInitialBarcode(null);
                                  setProposalDrawerOpen(true);
                                }}
                                className="w-7 h-7 rounded-lg text-slate-400 hover:text-amber-600 hover:bg-amber-50 transition-colors inline-flex items-center justify-center active:scale-95 cursor-pointer"
                                title="Ajukan perubahan harga"
                                aria-label="Ajukan perubahan harga"
                              >
                                <Tag className="w-3.5 h-3.5" />
                              </button>
                            )}
                            {canManageProduct && filters.tab === "nonaktif" ? (
                              <>
                                <button
                                  onClick={() => handleRestore(p)}
                                  disabled={restoringId === p.id}
                                  className="w-7 h-7 rounded-lg text-slate-400 hover:text-emerald-600 hover:bg-emerald-50 transition-colors inline-flex items-center justify-center active:scale-95 cursor-pointer disabled:opacity-40"
                                  title="Aktifkan kembali produk"
                                  aria-label="Aktifkan kembali produk"
                                >
                                  <RotateCcw className={`w-3.5 h-3.5 ${restoringId === p.id ? "animate-spin" : ""}`} />
                                </button>
                                <button
                                  onClick={() => setPermanentDeleteTarget(p)}
                                  className="w-7 h-7 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors inline-flex items-center justify-center active:scale-95 cursor-pointer"
                                  title="Hapus permanen produk"
                                  aria-label="Hapus permanen produk"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </>
                            ) : canManageProduct ? (
                              <>
                                <button
                                  onClick={() => handleDuplicate(p)}
                                  disabled={duplicatingId === p.id}
                                  className="w-7 h-7 rounded-lg text-slate-400 hover:text-emerald-600 hover:bg-emerald-50 transition-colors inline-flex items-center justify-center active:scale-95 cursor-pointer disabled:opacity-40"
                                  title="Duplikat produk dengan SKU baru"
                                  aria-label="Duplikat produk"
                                >
                                  <Copy className={`w-3.5 h-3.5 ${duplicatingId === p.id ? "animate-pulse" : ""}`} />
                                </button>
                                <button
                                  onClick={() => handleDelete(p)}
                                  className="w-7 h-7 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors inline-flex items-center justify-center active:scale-95 cursor-pointer"
                                  title="Hapus produk"
                                  aria-label="Hapus produk"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </>
                            ) : null}
                          </div>
                        </td>
                      </tr>
                    );
                  };

                  if (viewMode === "flat") {
                    // Server sudah mengirim tepat satu halaman mode Per varian.
                    return products.map((p, idx) => {
                      const globalIdx = (currentPage - 1) * pageSize + idx + 1;
                      return renderProductRow(p, formatProductCode(p.kategori?.nama, globalIdx), false);
                    });
                  }

                  // Server sudah mengirim grup yang lolos filter untuk halaman ini.
                  return pageGroups.map((entry, idx) => {
                    const globalIdx = (currentPage - 1) * pageSize + idx + 1;
                    if (entry.type === "standalone") {
                      return [
                        renderProductRow(
                          entry.product,
                          formatProductCode(entry.product.kategori?.nama, globalIdx),
                          false
                        ),
                      ];
                    }

                    const isExpanded = Boolean(expandedGroupIds[entry.group.id]);
                    const catName =
                      entry.group.kategori?.nama ||
                      entry.variants[0]?.kategori?.nama ||
                      "Umum";

                    const parentRow = (
                      <tr
                        key={`group-${entry.group.id}`}
                        onClick={() =>
                          setExpandedGroupIds((prev) => ({
                            ...prev,
                            [entry.group.id]: !prev[entry.group.id],
                          }))
                        }
                        className="hover:bg-slate-50/90 dark:hover:bg-zinc-800/60 transition-colors cursor-pointer"
                      >
                        <td className="py-3.5 px-4 min-w-[180px]">
                          <div className="flex flex-col gap-0.5">
                            <span className="inline-flex items-center gap-1.5 text-micro font-mono text-slate-400 dark:text-zinc-500">
                              {isExpanded ? (
                                <ChevronDown className="w-3.5 h-3.5 text-slate-500" />
                              ) : (
                                <ChevronRight className="w-3.5 h-3.5 text-slate-500" />
                              )}
                              GRP-{String(globalIdx).padStart(3, "0")}
                            </span>
                            <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-bold text-slate-900 dark:text-zinc-100 text-body">
                              {entry.group.nama}
                            </span>
                            <span className="px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 dark:bg-blue-950/40 dark:text-blue-300 text-micro font-bold">
                              {entry.variantCount} varian
                            </span>
                            {entry.hasLowStock && (
                              <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300 text-micro font-bold">
                                {entry.hasOutOfStock ? "Ada yg habis" : "Stok menipis"}
                              </span>
                            )}
                            </div>
                          </div>
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          {(() => {
                            const codes = entry.variants
                              .map((v) => v.barcode || v.barcodes?.[0]?.code)
                              .filter((c): c is string => Boolean(c));
                            return codes.length ? (
                              <span className="text-caption font-mono text-slate-600 dark:text-zinc-300">
                                {codes[0]}
                                {codes.length > 1 ? ` +${codes.length - 1}` : ""}
                              </span>
                            ) : (
                              <span className="text-caption text-slate-300 dark:text-zinc-600">-</span>
                            );
                          })()}
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          {(entry.group.brand || entry.variants[0]?.merek) ? (
                            <span className="text-caption font-medium text-slate-700 dark:text-zinc-300">
                              {entry.group.brand || entry.variants[0]?.merek}
                            </span>
                          ) : (
                            <span className="text-caption text-slate-300 dark:text-zinc-600">-</span>
                          )}
                        </td>
                        <td className="py-3.5 px-4 text-caption text-slate-500 dark:text-zinc-400 whitespace-nowrap">
                          {catName}
                        </td>
                        {costMeta.showCost && (() => {
                          const buyPrices = entry.variants
                            .map((v) => {
                              const def =
                                v.satuanProduk.find((s) => s.isDefault) || v.satuanProduk[0];
                              return def?.hargaBeli;
                            })
                            .filter((n): n is number => typeof n === "number");
                          const minBuy = buyPrices.length ? Math.min(...buyPrices) : 0;
                          const maxBuy = buyPrices.length ? Math.max(...buyPrices) : 0;
                          return (
                            <td className="py-3.5 px-4 text-right whitespace-nowrap text-caption text-slate-600 tabular-nums">
                              {buyPrices.length > 0 ? formatPriceRange(minBuy, maxBuy) : "-"}
                            </td>
                          );
                        })()}
                        <td className="py-3.5 px-4 text-right whitespace-nowrap">
                          <span className="font-bold text-slate-900 dark:text-zinc-100 text-body tabular-nums">
                            {formatPriceRange(entry.minPrice, entry.maxPrice)}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-right whitespace-nowrap">
                          <span className="text-body font-semibold tabular-nums text-slate-900 dark:text-zinc-100">
                            {formatDecimal(entry.totalStok)}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-center whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              className="h-7 px-2.5 rounded-lg font-semibold text-slate-600 dark:text-zinc-300 hover:bg-slate-100 dark:hover:bg-zinc-800 text-caption inline-flex items-center gap-1 cursor-pointer"
                            >
                              {isExpanded ? "Tutup" : "Lihat varian"}
                            </button>
                            {canManageProduct && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setEditingGroup({
                                    id: entry.group.id,
                                    nama: entry.group.nama,
                                    brand: entry.group.brand,
                                    kategoriId: entry.group.kategoriId,
                                    variants: entry.variants.map((v) => ({
                                      id: v.id,
                                      variantName: v.variantName,
                                      barcode: v.barcode,
                                      satuanDasar: v.satuanDasar,
                                      stokMinimum: v.stokMinimum,
                                      satuanProduk: v.satuanProduk,
                                    })),
                                  });
                                }}
                                className="h-7 px-2.5 rounded-lg font-semibold text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/40 text-caption inline-flex items-center gap-1 cursor-pointer"
                                title="Edit nama grup dan seluruh varian"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                                Edit varian
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );

                    if (!isExpanded) return [parentRow];

                    const childRows = entry.variants.map((v, vIdx) =>
                      renderProductRow(
                        v,
                        formatProductCode(v.kategori?.nama, vIdx + 1),
                        true
                      )
                    );
                    return [parentRow, ...childRows];
                  });
                })()
              )}
            </DataTableBody>
          </DataTable>
      </DataTableContainer>

      {totalRows > 0 && (
        <div className="shrink-0 flex items-center justify-between gap-3 border-t border-slate-200 dark:border-zinc-800 bg-white dark:bg-[#121214]">
          <Pagination
            currentPage={currentPage}
            totalItems={totalRows}
            pageSize={pageSize}
            onPageChange={setCurrentPage}
          />
          <span className="text-caption text-slate-500 dark:text-zinc-400 tabular-nums pr-1">
            Total <strong className="text-slate-800 dark:text-zinc-200">{totalRows.toLocaleString("id-ID")}</strong> baris · {pageSize}/hal
          </span>
        </div>
      )}

      {/* Drawer Detail / Edit / Hapus Produk (Global Minimalist Style) */}
      {detailProduct && (() => {
        const p = detailProduct.product;
        const stok = Number(p.stokCache);
        const min = Number(p.stokMinimum);
        const isHabis = stok <= 0;
        const isMenipis = stok > 0 && stok <= min;
        const statusStok = isHabis ? "Habis" : isMenipis ? "Menipis" : "Aman";
        const statusColor = isHabis
          ? "text-rose-600 bg-rose-50 border border-rose-200"
          : isMenipis
          ? "text-amber-600 bg-amber-50 border border-amber-200"
          : "text-emerald-600 bg-emerald-50 border border-emerald-200";
        const defaultUnit = p.satuanProduk.find((s) => s.isDefault) || p.satuanProduk[0];

        return (
          <div
            className="fixed inset-0 z-50 overflow-hidden bg-black/40 backdrop-blur-xs flex justify-end drawer-backdrop"
            onClick={() => {
              setDetailProduct(null);
              setIsDrawerEditing(false);
            }}
          >
            <div
              className="w-full max-w-md h-full bg-white text-slate-900 shadow-xl flex flex-col border-l border-slate-100 select-text drawer-panel"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Header: Minimalist */}
              <div className="flex items-start justify-between px-6 py-5 border-b border-slate-100 shrink-0">
                <div className="pr-3 flex-1 min-w-0">
                  <span className="text-caption font-mono text-slate-400 block tracking-wider">
                    {isDrawerEditing ? `EDIT PRODUK · ${detailProduct.idBarang}` : detailProduct.idBarang}
                  </span>
                  <h3 className="text-title font-bold text-slate-900 mt-0.5 leading-snug truncate">
                    {isDrawerEditing ? nama.trim() || p.nama : p.nama}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    if (isDrawerEditing) {
                      setIsDrawerEditing(false);
                    } else {
                      setDetailProduct(null);
                    }
                  }}
                  className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg hover:bg-slate-100 transition-colors shrink-0 cursor-pointer"
                  title={isDrawerEditing ? "Batal" : "Tutup"}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Body Minimalist */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (isDrawerEditing) handleSaveFromDrawer();
                }}
                className="flex-1 overflow-y-auto px-6 py-5 space-y-5 text-body"
              >
                {isDrawerEditing ? (
                  renderStructuredProductFormFields({
                    mode: "EDIT",
                    product: p,
                    onCancel: () => setIsDrawerEditing(false),
                    isSubmitting: savingInDrawer,
                  })
                ) : (
                  <>
                {/* 1. Barcode */}
                <div className="flex items-center justify-between py-2 border-b border-slate-100">
                  <span className="text-slate-400 text-caption">Barcode</span>
                  <span className="font-medium text-slate-900 text-caption font-mono text-right">
                    {p.barcode || "-"}
                  </span>
                </div>

                {/* 2. Section: Harga Produk */}
                <div>
                  <div className="flex items-center justify-between mb-2.5 gap-2">
                    <div className="flex items-center gap-3">
                      <h4 className="text-caption font-semibold uppercase tracking-wider text-slate-400">
                        Harga Produk
                      </h4>
                      {canToggleCost && (
                        <button
                          type="button"
                          disabled={togglingHargaBeli}
                          onClick={handleToggleHargaBeli}
                          className="inline-flex items-center gap-1.5 text-caption font-medium text-slate-500 hover:text-slate-900 cursor-pointer disabled:opacity-50"
                          title="Aktifkan atau nonaktifkan pencatatan harga beli secara global"
                        >
                          <span
                            className={`w-7 h-4 rounded-full transition-colors relative inline-flex items-center ${
                              costMeta.hargaBeliAktif ? "bg-emerald-500" : "bg-slate-200"
                            }`}
                          >
                            <span
                              className={`w-3 h-3 bg-white rounded-full shadow transition-transform ${
                                costMeta.hargaBeliAktif ? "translate-x-3.5" : "translate-x-0.5"
                              }`}
                            />
                          </span>
                          <span>Harga beli {costMeta.hargaBeliAktif ? "Aktif" : "Nonaktif"}</span>
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="rounded-xl border border-slate-200 overflow-hidden bg-white">
                    <table className="w-full text-left text-caption border-collapse">
                      <thead className="text-slate-500 border-b border-slate-200 bg-slate-50">
                        <tr className="divide-x divide-slate-200">
                          <th className="py-2 px-3 font-semibold">Satuan</th>
                          <th className="py-2 px-2 font-semibold text-center">Konversi</th>
                          {costMeta.showCost && (
                            <th className="py-2 px-2.5 font-semibold text-right">Beli</th>
                          )}
                          <th className="py-2 px-2.5 font-semibold text-right">Jual</th>
                          <th className="py-2 px-2.5 font-semibold text-right">
                            {costMeta.showCost ? "Margin" : `Per ${p.satuanDasar}`}
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200 text-slate-600">
                        {p.satuanProduk.map((s, idx) => {
                          const faktor = Number(s.faktorKeDasar) || 1;
                          const hargaPerDasar = Math.round(s.hargaJual / faktor);
                          const margin = calculateMargin(s.hargaJual, s.hargaBeli);
                          const hasExplicitBuy = p.satuanProduk.some((u) => u.isDefaultBeli);
                          const largestIdx = p.satuanProduk.reduce(
                            (best, cur, i, arr) =>
                              Number(cur.faktorKeDasar) > Number(arr[best].faktorKeDasar) ? i : best,
                            0
                          );
                          const isBeli = hasExplicitBuy ? Boolean(s.isDefaultBeli) : idx === largestIdx;
                          return (
                            <tr key={s.id} className="divide-x divide-slate-200">
                              <td className="py-2 px-3 font-medium text-slate-900">
                                <div className="flex items-center gap-1.5 flex-wrap">
                                  <span className="capitalize">{s.namaSatuan}</span>
                                  {s.isDefault && (
                                    <span className="px-1.5 py-0.5 rounded bg-blue-50 text-blue-600 text-micro font-bold">
                                      Jual
                                    </span>
                                  )}
                                  {isBeli && (
                                    <span className="px-1.5 py-0.5 rounded bg-amber-50 text-amber-700 text-micro font-bold">
                                      Beli
                                    </span>
                                  )}
                                </div>
                              </td>
                              <td className="py-2 px-2 text-center text-slate-600 font-mono text-caption whitespace-nowrap">
                                1 = {formatDecimal(faktor)} {p.satuanDasar}
                              </td>
                              {costMeta.showCost && (
                                <td className="py-2 px-2.5 text-right text-slate-600 whitespace-nowrap tabular-nums">
                                  {typeof s.hargaBeli === "number" ? formatRupiah(s.hargaBeli) : "-"}
                                </td>
                              )}
                              <td className="py-2 px-2.5 text-right font-semibold text-slate-900 whitespace-nowrap tabular-nums">
                                {formatRupiah(s.hargaJual)}
                              </td>
                              <td className="py-2 px-2.5 text-right whitespace-nowrap tabular-nums">
                                {costMeta.showCost ? (
                                  <span
                                    className={`font-semibold ${
                                      margin.nominal >= 0 ? "text-emerald-600" : "text-rose-600"
                                    }`}
                                  >
                                    {margin.percent !== null
                                      ? `${margin.percent}%`
                                      : formatRupiah(margin.nominal)}
                                  </span>
                                ) : (
                                  <span className="text-slate-500">{formatRupiah(hargaPerDasar)}</span>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* 3. Info List Properti Produk */}
                <div className="divide-y divide-slate-100 dark:divide-zinc-800">
                  <div className="flex items-center justify-between py-2.5">
                    <span className="text-slate-400 text-caption">Status produk</span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-micro font-semibold ${
                        p.aktif !== false
                          ? "bg-emerald-50 text-emerald-700"
                          : "bg-slate-100 text-slate-500"
                      }`}
                    >
                      {p.aktif !== false ? "Aktif" : "Nonaktif (Arsip)"}
                    </span>
                  </div>

                  <div className="flex items-center justify-between py-2.5">
                    <span className="text-slate-400 text-caption">Mode Isi Ulang (Galon)</span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-micro font-semibold ${
                        (p.isRefill ?? isRefillProduct(p.nama))
                          ? "bg-blue-50 text-blue-600 dark:bg-blue-950/40 dark:text-blue-400"
                          : "bg-slate-100 text-slate-500 dark:bg-zinc-800 dark:text-zinc-400"
                      }`}
                    >
                      {(p.isRefill ?? isRefillProduct(p.nama)) ? "Aktif" : "Nonaktif"}
                    </span>
                  </div>

                  <div className="flex items-center justify-between py-2.5">
                    <span className="text-slate-400 text-caption">
                      {(p.isRefill ?? isRefillProduct(p.nama)) ? "Stok terisi" : "Stok saat ini"}
                    </span>
                    <span className="font-semibold text-slate-900 dark:text-zinc-100 text-caption text-right">
                      {formatDecimal(stok)} {p.satuanDasar}
                    </span>
                  </div>

                  {(p.isRefill ?? isRefillProduct(p.nama)) && (
                    <>
                      <div className="flex items-center justify-between py-2.5">
                        <span className="text-slate-400 text-caption">Stok kosong</span>
                        <span className="font-semibold text-slate-700 dark:text-zinc-300 text-caption text-right">
                          {formatDecimal(Number(p.stokKosong ?? 0))} {p.satuanDasar}
                        </span>
                      </div>
                      <div className="flex items-center justify-between py-2.5">
                        <span className="text-slate-400 text-caption">Total stok (Terisi + Kosong)</span>
                        <span className="font-bold text-blue-600 dark:text-blue-400 text-caption text-right tabular-nums">
                          {formatDecimal(stok + Number(p.stokKosong ?? 0))} {p.satuanDasar}
                        </span>
                      </div>
                    </>
                  )}

                  <div className="flex items-center justify-between py-2.5">
                    <span className="text-slate-400 text-caption">Stok minimum</span>
                    <span className="font-medium text-slate-900 text-caption text-right">
                      {formatDecimal(min)} {p.satuanDasar}
                    </span>
                  </div>

                  <div className="flex items-center justify-between py-2.5">
                    <span className="text-slate-400 text-caption">Merek</span>
                    <span className="font-medium text-slate-900 text-caption text-right">
                      {p.merek || p.group?.brand || "-"}
                    </span>
                  </div>

                  <div className="flex items-center justify-between py-2.5">
                    <span className="text-slate-400 text-caption">Satuan dasar</span>
                    <span className="font-medium text-slate-900 text-caption capitalize text-right">
                      {p.satuanDasar}
                    </span>
                  </div>

                  <div className="flex items-center justify-between py-2.5">
                    <span className="text-slate-400 text-caption">Satuan pembelian</span>
                    <span className="font-medium text-slate-900 text-caption capitalize text-right">
                      {(() => {
                        const buyU =
                          p.satuanProduk.find((u) => u.isDefaultBeli) ||
                          p.satuanProduk.reduce<typeof p.satuanProduk[0] | undefined>(
                            (best, cur) =>
                              !best || Number(cur.faktorKeDasar) > Number(best.faktorKeDasar)
                                ? cur
                                : best,
                            undefined
                          );
                        return buyU
                          ? `${buyU.namaSatuan} (${formatDecimal(Number(buyU.faktorKeDasar))} ${p.satuanDasar})`
                          : p.satuanDasar;
                      })()}
                    </span>
                  </div>

                  <div className="flex items-center justify-between py-2.5">
                    <span className="text-slate-400 text-caption">Satuan penjualan utama</span>
                    <span className="font-medium text-slate-900 text-caption capitalize text-right">
                      {defaultUnit?.namaSatuan || p.satuanDasar}
                    </span>
                  </div>

                  <div className="flex items-center justify-between py-2.5">
                    <span className="text-slate-400 text-caption">Kategori</span>
                    <span className="font-medium text-slate-900 text-caption text-right">
                      {p.kategori?.nama || "Umum"}
                    </span>
                  </div>

                  <div className="flex items-center justify-between py-2.5">
                    <span className="text-slate-400 text-caption">Status stok</span>
                    <span className={`text-caption font-semibold px-2.5 py-0.5 rounded-full ${statusColor}`}>
                      {statusStok}
                    </span>
                  </div>
                </div>

                {/* 2b. Daftar Semua Kode / Barcode Produk */}
                {!isDrawerEditing && (
                  <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-zinc-800">
                  <div className="flex items-center justify-between">
                    <span className="text-caption font-bold uppercase tracking-wider text-slate-400">
                      Daftar Kode / Barcode ({p.barcodes?.length || (p.barcode ? 1 : 0)})
                    </span>
                  </div>

                  <div className="space-y-1.5">
                    {(p.barcodes && p.barcodes.length > 0
                      ? p.barcodes
                      : p.barcode
                      ? [{ id: "main", code: p.barcode, source: "manual" }]
                      : []
                    ).map((b) => {
                      const isPrimary = b.code === p.barcode;
                      return (
                        <div
                          key={b.id}
                          className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl border border-slate-200/80 dark:border-zinc-800 bg-slate-50/60 dark:bg-zinc-800/40 text-caption"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="font-mono font-semibold text-slate-900 dark:text-zinc-100 truncate">
                              {b.code}
                            </span>
                            {isPrimary && (
                              <span className="px-1.5 py-0.5 rounded-full bg-blue-50 text-blue-600 dark:bg-blue-950/40 dark:text-blue-400 text-micro font-bold shrink-0">
                                Utama
                              </span>
                            )}
                          </div>
                          {canManageProduct && b.id !== "main" && (
                            <div className="flex items-center gap-1 shrink-0">
                              {!isPrimary && (
                                <button
                                  type="button"
                                  onClick={async () => {
                                    const res = await fetch(`/api/products/${p.id}/barcodes`, {
                                      method: "PATCH",
                                      headers: { "Content-Type": "application/json" },
                                      body: JSON.stringify({ barcodeId: b.id }),
                                    });
                                    const d = await res.json();
                                    if (!res.ok) {
                                      setError(d.error || "Gagal menjadikan utama");
                                      return;
                                    }
                                    if (d.product) setDetailProduct({ product: d.product, idBarang: detailProduct.idBarang });
                                    setSuccess(d.message);
                                    fetchData();
                                  }}
                                  className="px-2 py-0.5 rounded-lg text-micro font-semibold text-blue-600 hover:bg-blue-50 cursor-pointer"
                                >
                                  Jadikan Utama
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={async () => {
                                  const res = await fetch(`/api/products/${p.id}/barcodes?barcodeId=${encodeURIComponent(b.id)}`, {
                                    method: "DELETE",
                                  });
                                  const d = await res.json();
                                  if (!res.ok) {
                                    setError(d.error || "Gagal menghapus kode");
                                    return;
                                  }
                                  if (d.product) setDetailProduct({ product: d.product, idBarang: detailProduct.idBarang });
                                  setSuccess(d.message);
                                  fetchData();
                                }}
                                className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer"
                                title="Hapus kode"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>

                  {/* Tambah kode tambahan (ketik atau scan) */}
                  {canManageProduct && (
                    <div className="flex items-center gap-1.5 pt-1">
                      <input
                        type="text"
                        value={newExtraBarcode}
                        onChange={(e) => setNewExtraBarcode(e.target.value)}
                        placeholder="Tambah kode / barcode lain..."
                        className="flex-1 h-8 px-2.5 rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-caption font-mono"
                      />
                      <button
                        type="button"
                        disabled={addingExtraBarcode || !newExtraBarcode.trim()}
                        onClick={async () => {
                          const parsed = parseScan(newExtraBarcode);
                          const codeToAdd = parsed.type === "product" ? parsed.code : newExtraBarcode.trim();
                          const srcToAdd = parsed.type === "product" ? parsed.source : "manual";
                          setAddingExtraBarcode(true);
                          try {
                            const res = await fetch(`/api/products/${p.id}/barcodes`, {
                              method: "POST",
                              headers: { "Content-Type": "application/json" },
                              body: JSON.stringify({ code: codeToAdd, source: srcToAdd }),
                            });
                            const d = await res.json();
                            if (!res.ok) {
                              setError(d.error || "Gagal menambahkan kode");
                              return;
                            }
                            if (d.product) setDetailProduct({ product: d.product, idBarang: detailProduct.idBarang });
                            setNewExtraBarcode("");
                            setSuccess(d.message);
                            fetchData();
                          } finally {
                            setAddingExtraBarcode(false);
                          }
                        }}
                        className="h-8 px-2.5 rounded-lg bg-slate-900 dark:bg-white text-white dark:text-zinc-900 text-caption font-semibold disabled:opacity-40 cursor-pointer"
                      >
                        Tambah
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setScannerTarget("EXTRA_BARCODE");
                          setIsScannerOpen(true);
                        }}
                        className="h-8 px-2.5 rounded-lg border border-slate-200 dark:border-zinc-700 text-slate-700 dark:text-zinc-200 text-caption font-semibold inline-flex items-center gap-1 cursor-pointer"
                        title="Scan kode tambahan"
                      >
                        <Barcode className="w-3.5 h-3.5" />
                        <span>Scan</span>
                      </button>
                    </div>
                  )}
                  </div>
                )}

                {/* 2c. Riwayat Perubahan Harga & Mutasi Stok */}
                {!isDrawerEditing && (
                  <div className="space-y-2.5 pt-2 border-t border-slate-100 dark:border-zinc-800">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-caption font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                        <History className="w-3.5 h-3.5" />
                        <span>Riwayat Produk</span>
                      </span>
                      <div className="inline-flex items-center gap-2 text-caption">
                        <button
                          type="button"
                          onClick={() => setDetailHistoryTab("PRICE")}
                          className={`cursor-pointer ${
                            detailHistoryTab === "PRICE"
                              ? "text-slate-900 font-semibold"
                              : "text-slate-400 hover:text-slate-700"
                          }`}
                        >
                          Harga ({priceHistory.length})
                        </button>
                        <span className="text-slate-300">/</span>
                        <button
                          type="button"
                          onClick={() => setDetailHistoryTab("STOCK")}
                          className={`cursor-pointer ${
                            detailHistoryTab === "STOCK"
                              ? "text-slate-900 font-semibold"
                              : "text-slate-400 hover:text-slate-700"
                          }`}
                        >
                          Stok ({stockMutations.length})
                        </button>
                      </div>
                    </div>

                    {detailHistoryTab === "PRICE" ? (
                      loadingPriceHistory ? (
                        <p className="text-caption text-slate-400">Memuat riwayat harga...</p>
                      ) : priceHistory.length === 0 ? (
                        <p className="text-caption text-slate-400 italic">Belum ada perubahan harga tercatat.</p>
                      ) : (
                        <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
                          {priceHistory.map((h) => (
                            <div
                              key={h.id}
                              className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl border border-slate-200/80 dark:border-zinc-800 bg-slate-50/50 dark:bg-zinc-800/30 text-caption"
                            >
                              <div className="min-w-0">
                                <div className="flex items-center gap-1.5 flex-wrap">
                                  <span
                                    className={`px-1.5 py-0.5 rounded-full text-micro font-bold ${
                                      h.jenisPerubahan === "HARGA_BELI"
                                        ? "bg-amber-50 text-amber-700"
                                        : "bg-blue-50 text-blue-700"
                                    }`}
                                  >
                                    {h.jenisPerubahan === "HARGA_BELI" ? "Harga Beli" : "Harga Jual"}
                                  </span>
                                  <span className="font-medium text-slate-700 dark:text-zinc-200 capitalize">
                                    {h.namaSatuan}
                                  </span>
                                </div>
                                <div className="text-micro text-slate-400 mt-0.5 truncate">
                                  {formatDateTime(h.dibuatPada)}
                                  {h.namaPengguna ? ` · ${h.namaPengguna}` : ""}
                                </div>
                              </div>
                              <div className="text-right whitespace-nowrap shrink-0 tabular-nums">
                                <span className="text-slate-400 line-through text-caption mr-1.5">
                                  {formatRupiah(h.hargaLama)}
                                </span>
                                <span className="font-bold text-slate-900 dark:text-zinc-100">
                                  {formatRupiah(h.hargaBaru)}
                                </span>
                              </div>
                            </div>
                          ))}
                        </div>
                      )
                    ) : loadingStockHistory ? (
                      <p className="text-caption text-slate-400">Memuat riwayat stok...</p>
                    ) : stockMutations.length === 0 ? (
                      <p className="text-caption text-slate-400 italic">Belum ada mutasi stok tercatat.</p>
                    ) : (
                      <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
                        {stockMutations.map((m) => {
                          const qty = Number(m.qtyDasar);
                          const isPositive = qty > 0;
                          return (
                            <div
                              key={m.id}
                              className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl border border-slate-200/80 dark:border-zinc-800 bg-slate-50/50 dark:bg-zinc-800/30 text-caption"
                            >
                              <div className="min-w-0">
                                <div className="flex items-center gap-1.5 flex-wrap">
                                  <span
                                    className={`px-1.5 py-0.5 rounded-full text-micro font-bold ${
                                      m.tipe === "MASUK"
                                        ? "bg-emerald-50 text-emerald-700"
                                        : m.tipe === "JUAL"
                                        ? "bg-blue-50 text-blue-700"
                                        : "bg-amber-50 text-amber-700"
                                    }`}
                                  >
                                    {m.tipe}
                                  </span>
                                  {m.catatan && (
                                    <span className="text-slate-600 dark:text-zinc-300 truncate max-w-[180px]">
                                      {m.catatan}
                                    </span>
                                  )}
                                </div>
                                <div className="text-micro text-slate-400 mt-0.5 truncate">
                                  {formatDateTime(m.dibuatPada)}
                                  {m.user?.nama ? ` · ${m.user.nama}` : ""}
                                </div>
                              </div>
                              <div
                                className={`text-right whitespace-nowrap shrink-0 font-bold tabular-nums ${
                                  isPositive ? "text-emerald-600" : "text-rose-600"
                                }`}
                              >
                                {isPositive ? "+" : ""}
                                {formatDecimal(qty)} {p.satuanDasar}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}

                {/* 3. Tombol Aksi (Detail/Read menampilkan Pecah Varian jika belum berkelompok; Edit menampilkan Batal + Simpan) */}
                {!isDrawerEditing && !p.groupId && canManageProduct && (
                  <div className="pt-2">
                    <button
                      type="button"
                      onClick={() => setSplitTarget(p)}
                      className="w-full h-10 rounded-xl border border-violet-200 dark:border-violet-800/60 bg-violet-50/70 dark:bg-violet-950/30 hover:bg-violet-100/70 text-violet-700 dark:text-violet-300 font-semibold text-caption flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <Split className="w-3.5 h-3.5" />
                      <span>Pecah produk jadi beberapa varian</span>
                    </button>
                  </div>
                )}
                {!isDrawerEditing && !canEditPrice && canPropose && (
                  <div className="pt-2">
                    <button
                      type="button"
                      onClick={() => {
                        setProposalMode("UBAH_HARGA");
                        setProposalTargetProduct(p);
                        setProposalInitialBarcode(null);
                        setProposalDrawerOpen(true);
                      }}
                      className="w-full h-10 rounded-xl border border-amber-200 dark:border-amber-800/60 bg-amber-50/70 dark:bg-amber-950/30 hover:bg-amber-100/70 text-amber-800 dark:text-amber-200 font-semibold text-caption flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <Tag className="w-3.5 h-3.5" />
                      <span>Ajukan perubahan harga produk ini</span>
                    </button>
                  </div>
                )}
                  </>
                )}
              </form>
            </div>
          </div>
        );
      })()}

      {isModalOpen && (
        <div
          className="fixed inset-0 z-50 overflow-hidden bg-black/40 backdrop-blur-xs flex justify-end drawer-backdrop"
          onClick={() => setIsModalOpen(false)}
        >
          <div
            className={`w-full ${!editingProductId && isMultiVariant ? "max-w-lg" : "max-w-md"} h-full bg-white text-slate-900 shadow-xl flex flex-col border-l border-slate-100 select-text drawer-panel transition-all`}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header Minimalist */}
            <div className="flex items-start justify-between px-6 py-5 border-b border-slate-100 shrink-0">
              <div className="pr-3 flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2 mb-0.5">
                  <span className="text-caption font-mono text-slate-400 tracking-wider">
                    {editingProductId ? "EDIT PRODUK" : "PRODUK BARU"}
                  </span>
                  {!editingProductId && (
                    <div className="inline-flex items-center gap-3 text-caption font-semibold">
                      <button
                        type="button"
                        onClick={() => setIsMultiVariant(false)}
                        className={`pb-0.5 transition-colors cursor-pointer ${
                          !isMultiVariant
                            ? "text-slate-900 border-b border-slate-900"
                            : "text-slate-400 hover:text-slate-700"
                        }`}
                      >
                        1 Produk
                      </button>
                      <button
                        type="button"
                        onClick={() => setIsMultiVariant(true)}
                        className={`pb-0.5 transition-colors cursor-pointer ${
                          isMultiVariant
                            ? "text-slate-900 border-b border-slate-900"
                            : "text-slate-400 hover:text-slate-700"
                        }`}
                      >
                        Multi Varian
                      </button>
                    </div>
                  )}
                </div>
                {!editingProductId && isMultiVariant ? (
                  <input
                    type="text"
                    required
                    value={nama}
                    onChange={(e) => setNama(e.target.value)}
                    placeholder="Nama Induk / Merek (mis. Cimory)..."
                    className="w-full mt-0.5 py-1 font-bold text-title text-slate-900 bg-transparent border-b border-slate-200 focus:outline-none focus:border-slate-900 transition-colors"
                  />
                ) : (
                  <h3 className="text-title font-bold text-slate-900 mt-0.5 leading-snug truncate">
                    {nama.trim() || (editingProductId ? "Edit Produk" : "Tambah Produk Baru")}
                  </h3>
                )}
              </div>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg hover:bg-slate-100 transition-colors shrink-0 cursor-pointer"
                title="Batal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto px-6 py-5 space-y-5 text-body">
              {!editingProductId && isMultiVariant ? (
                <>
                  <div>
                    <div className="flex items-center justify-between mb-2.5">
                      <h4 className="text-caption font-semibold uppercase tracking-wider text-slate-400">
                        Daftar Produk
                      </h4>
                      <button
                        type="button"
                        onClick={() =>
                          setVariantRows((prev) => [
                            ...prev,
                            { nama: "", barcode: "", hargaJual: 0, hargaBeli: 0, stokAwal: 0 },
                          ])
                        }
                        className="text-caption font-semibold text-[#F0090F] hover:underline flex items-center gap-1 cursor-pointer focus:outline-none"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Tambah baris</span>
                      </button>
                    </div>

                    <div className="rounded-xl border border-slate-200 overflow-hidden bg-white">
                      <table className="w-full text-left text-caption border-collapse">
                        <thead className="text-slate-500 border-b border-slate-200 bg-slate-50/70">
                          <tr className="divide-x divide-slate-200">
                            <th className="py-2 px-2.5 font-semibold">Nama</th>
                            <th className="py-2 px-2.5 font-semibold w-28">Barcode</th>
                            {costMeta.showCost && (
                              <th className="py-2 px-2 font-semibold text-right w-20">Beli</th>
                            )}
                            <th className="py-2 px-2 font-semibold text-right w-20">Jual</th>
                            <th className="py-2 px-2 font-semibold text-right w-14">Stok</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200 text-slate-700">
                          {variantRows.map((row, idx) => (
                            <tr key={idx} className="group divide-x divide-slate-200">
                              <td className="p-0">
                                <input
                                  type="text"
                                  value={row.nama}
                                  onChange={(e) => {
                                    const val = e.target.value;
                                    setVariantRows((prev) =>
                                      prev.map((r, i) => (i === idx ? { ...r, nama: val } : r))
                                    );
                                  }}
                                  placeholder="Nama produk..."
                                  className="w-full h-9 px-2.5 bg-transparent text-caption font-medium text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-blue-50/30"
                                />
                              </td>
                              <td className="p-0 relative">
                                <div className="flex items-center h-9">
                                  <input
                                    type="text"
                                    value={row.barcode}
                                    onChange={(e) => {
                                      const val = e.target.value;
                                      setVariantRows((prev) =>
                                        prev.map((r, i) => (i === idx ? { ...r, barcode: val } : r))
                                      );
                                    }}
                                    onKeyDown={(e) => {
                                      if (e.key === "Enter") {
                                        e.preventDefault();
                                        if (idx === variantRows.length - 1) {
                                          setVariantRows((prev) => [
                                            ...prev,
                                            { nama: "", barcode: "", hargaJual: 0, hargaBeli: 0, stokAwal: 0 },
                                          ]);
                                        }
                                      }
                                    }}
                                    placeholder="scan barcode"
                                    className="w-full h-full px-2 bg-transparent text-caption font-mono text-slate-900 placeholder:text-rose-500/80 focus:outline-none focus:ring-1 focus:ring-inset focus:ring-rose-500 focus:bg-rose-50/20"
                                  />
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setVariantScanIdx(idx);
                                      setScannerTarget("VARIANT_ROW");
                                      setIsScannerOpen(true);
                                    }}
                                    className="absolute right-1 p-1 text-slate-300 hover:text-slate-600 opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity cursor-pointer"
                                    title="Scan kamera"
                                  >
                                    <Camera className="w-3 h-3" />
                                  </button>
                                </div>
                              </td>
                              {costMeta.showCost && (
                                <td className="p-0">
                                  <input
                                    type="text"
                                    inputMode="numeric"
                                    placeholder="0"
                                    value={row.hargaBeli ? row.hargaBeli.toLocaleString("id-ID") : ""}
                                    onChange={(e) => {
                                      const digits = e.target.value.replace(/\D/g, "");
                                      const num = digits ? parseInt(digits, 10) : 0;
                                      setVariantRows((prev) =>
                                        prev.map((r, i) => (i === idx ? { ...r, hargaBeli: num } : r))
                                      );
                                    }}
                                    className="w-full h-9 px-2 bg-transparent text-caption font-medium text-right text-slate-700 placeholder:text-slate-400 focus:outline-none focus:bg-blue-50/30 tabular-nums"
                                  />
                                </td>
                              )}
                              <td className="p-0">
                                <input
                                  type="text"
                                  inputMode="numeric"
                                  placeholder="0"
                                  value={row.hargaJual ? row.hargaJual.toLocaleString("id-ID") : ""}
                                  onChange={(e) => {
                                    const digits = e.target.value.replace(/\D/g, "");
                                    const num = digits ? parseInt(digits, 10) : 0;
                                    setVariantRows((prev) =>
                                      prev.map((r, i) => (i === idx ? { ...r, hargaJual: num } : r))
                                    );
                                  }}
                                  className="w-full h-9 px-2 bg-transparent text-caption font-semibold text-right text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-blue-50/30 tabular-nums"
                                />
                              </td>
                              <td className="p-0 relative">
                                <NumberInput
                                  min={0}
                                  emptyFallback={0}
                                  value={row.stokAwal}
                                  onChange={(val) =>
                                    setVariantRows((prev) =>
                                      prev.map((r, i) => (i === idx ? { ...r, stokAwal: val } : r))
                                    )
                                  }
                                  className="w-full h-9 px-2.5 bg-transparent text-caption font-semibold text-right text-slate-900 focus:outline-none focus:bg-blue-50/30 tabular-nums"
                                />
                                {variantRows.length > 1 && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setVariantRows((prev) => prev.filter((_, i) => i !== idx))
                                    }
                                    className="absolute left-0.5 top-1/2 -translate-y-1/2 p-0.5 text-slate-300 hover:text-rose-600 opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
                                    title="Hapus baris"
                                  >
                                    <X className="w-3 h-3" />
                                  </button>
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  <div className="divide-y divide-slate-100">
                    <div className="flex items-center justify-between py-2.5">
                      <span className="text-slate-400 text-caption">Stok minimum</span>
                      <NumberInput
                        min={0}
                        emptyFallback={0}
                        value={stokMinimum}
                        onChange={setStokMinimum}
                        className="text-caption font-medium py-0.5 bg-transparent border-b border-slate-200 text-slate-900 w-20 text-right focus:outline-none focus:border-slate-900"
                      />
                    </div>
                    <div className="flex items-center justify-between py-2.5">
                      <span className="text-slate-400 text-caption">Satuan dasar</span>
                      <input
                        type="text"
                        required
                        list="preset-satuan-dasar"
                        value={satuanDasar}
                        onChange={(e) => setSatuanDasar(e.target.value)}
                        placeholder="Satuan dasar"
                        className="text-caption font-medium py-0.5 bg-transparent border-b border-slate-200 text-slate-900 w-28 text-right focus:outline-none focus:border-slate-900"
                      />
                    </div>
                    <div className="flex items-center justify-between py-2.5">
                      <span className="text-slate-400 text-caption">Kategori</span>
                      <div className="flex justify-end">
                        <Dropdown
                          variant="underline"
                          ariaLabel="Pilih kategori produk"
                          value={kategoriId}
                          onChange={setKategoriId}
                          placeholder="-- Pilih Kategori --"
                          searchPlaceholder="Cari kategori..."
                          align="right"
                          className="!w-auto"
                          options={[
                            { value: "", label: "-- Pilih Kategori --" },
                            ...categories.map((c) => ({ value: c.id, label: c.nama })),
                          ]}
                        />
                      </div>
                    </div>
                  </div>

                  <div className="pt-3 flex items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => setIsModalOpen(false)}
                      className="flex-1 h-11 rounded-xl font-bold text-caption text-slate-700 bg-slate-100 hover:bg-slate-200 border border-slate-200 transition-all flex items-center justify-center active:scale-95 cursor-pointer"
                    >
                      Batal
                    </button>
                    <button
                      type="submit"
                      disabled={submitting}
                      className="flex-[2] h-11 rounded-xl font-bold text-caption text-white transition-all shadow-sm flex items-center justify-center gap-2 active:scale-95 disabled:opacity-50 cursor-pointer"
                      style={{ background: "var(--primary)" }}
                    >
                      <Save className="w-4 h-4" />
                      <span>
                        {submitting
                          ? "Menyimpan..."
                          : `Simpan ${variantRows.filter((r) => r.nama.trim()).length || variantRows.length} Varian`}
                      </span>
                    </button>
                  </div>
                </>
              ) : (
                renderStructuredProductFormFields({
                  mode: editingProductId ? "EDIT" : "CREATE",
                  onCancel: () => setIsModalOpen(false),
                  isSubmitting: submitting,
                })
              )}
            </form>
          </div>
        </div>
      )}

      {/* Live Barcode Scanner Modal untuk Master Produk */}
      <BarcodeScannerModal
        isOpen={isScannerOpen}
        onClose={() => {
          setIsScannerOpen(false);
          setScannerRowProductId(null);
        }}
        onScanSuccess={async (scannedCode) => {
          const cleanCode = scannedCode.trim();
          if (scannerRowProductId) {
            // Pasang / Update barcode langsung dari baris tabel ke database
            try {
              const res = await fetch(`/api/products/${scannerRowProductId}/barcode`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ barcode: cleanCode }),
              });
              const data = await res.json();
              if (!res.ok) {
                setError(data.error || "Gagal menyimpan barcode");
                return;
              }
              setSuccess(`Barcode ${cleanCode} berhasil disimpan ke produk!`);
              setIsScannerOpen(false);
              setScannerRowProductId(null);
              fetchData();
            } catch (err: any) {
              setError(err.message || "Gagal menghubungi server");
            }
          } else if (scannerTarget === "EXTRA_BARCODE" && detailProduct) {
            setIsScannerOpen(false);
            const parsed = parseScan(cleanCode);
            if (parsed.type === "ignore") return;
            try {
              const res = await fetch(`/api/products/${detailProduct.product.id}/barcodes`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ code: parsed.code, source: parsed.source }),
              });
              const d = await res.json();
              if (!res.ok) {
                setError(d.error || "Gagal menambahkan kode");
                return;
              }
              if (d.product) setDetailProduct({ product: d.product, idBarang: detailProduct.idBarang });
              setSuccess(d.message);
              fetchData();
            } catch (err: any) {
              setError(err?.message || "Gagal menambahkan kode");
            }
          } else if (scannerTarget === "VARIANT_ROW" && variantScanIdx !== null) {
            const parsed = parseScan(cleanCode);
            const finalCode = parsed.type === "product" ? parsed.code : cleanCode;
            setVariantRows((prev) =>
              prev.map((r, i) => (i === variantScanIdx ? { ...r, barcode: finalCode } : r))
            );
            setVariantScanIdx(null);
            setIsScannerOpen(false);
          } else if (scannerTarget === "FORM") {
            setBarcode(cleanCode);
            setIsScannerOpen(false);
          } else {
            // Cek apakah barcode sudah terdaftar di daftar produk
            setIsScannerOpen(false);
            try {
              const res = await fetch(`/api/products?search=${encodeURIComponent(cleanCode)}`);
              const data = await res.json();
              const foundList: ProductItem[] = Array.isArray(data?.products) ? data.products : [];
              const exactMatch = foundList.find(
                (p) => (p.barcode || "").trim().toLowerCase() === cleanCode.toLowerCase()
              );

              if (exactMatch) {
                setSearchQuery("");
                setDetailProduct({
                  product: exactMatch,
                  idBarang: formatProductCode(exactMatch.kategori?.nama, 1),
                });
                setSuccess(`Produk ditemukan: ${exactMatch.nama}`);
              } else {
                // Tidak terdaftar -> buka modal pilih produk untuk dipasangkan barcode ini
                setUnregisteredBarcode(cleanCode);
                setAssignSearch("");
                setLoadingAssignProducts(true);
                try {
                  const allRes = await fetch("/api/products");
                  const allData = await allRes.json();
                  setAssignProducts(Array.isArray(allData?.products) ? allData.products : []);
                } catch {
                  setAssignProducts(products);
                } finally {
                  setLoadingAssignProducts(false);
                }
              }
            } catch {
              setError(`Gagal mencari barcode "${cleanCode}"`);
            }
          }
        }}
      />

      {/* Modal Pilih Produk untuk Barcode yang Belum Terdaftar */}
      {unregisteredBarcode && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setUnregisteredBarcode(null)}
        >
          <div
            className="w-full max-w-md bg-white dark:bg-zinc-900 text-slate-900 dark:text-zinc-100 rounded-2xl shadow-2xl border border-slate-200 dark:border-zinc-800 overflow-hidden flex flex-col max-h-[85dvh]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between p-5 border-b border-slate-100 dark:border-zinc-800">
              <div>
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200 text-caption font-bold mb-1.5">
                  <Barcode className="w-3.5 h-3.5" />
                  <span className="font-mono">{unregisteredBarcode}</span>
                </span>
                <h3 className="font-bold text-body-lg text-slate-900 dark:text-zinc-100">
                  Barcode Belum Terdaftar
                </h3>
                <p className="text-caption text-slate-500 dark:text-zinc-400 mt-0.5">
                  Pilih produk untuk memasangkan barcode ini, atau buat produk baru.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setUnregisteredBarcode(null)}
                className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 border-b border-slate-100 dark:border-zinc-800">
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  autoFocus
                  value={assignSearch}
                  onChange={(e) => setAssignSearch(e.target.value)}
                  placeholder="Cari nama produk..."
                  className="w-full pl-9 pr-3 h-10 bg-slate-50 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-xl text-caption font-medium focus:outline-none focus:border-slate-900"
                />
              </div>
            </div>

            <div className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-zinc-800">
              {loadingAssignProducts ? (
                <div className="py-10 text-center text-caption text-slate-400">
                  Memuat daftar produk...
                </div>
              ) : (() => {
                const q = assignSearch.trim().toLowerCase();
                const filtered = assignProducts.filter(
                  (p) => !q || p.nama.toLowerCase().includes(q)
                );
                if (filtered.length === 0) {
                  return (
                    <div className="py-10 text-center text-caption text-slate-400">
                      Produk tidak ditemukan.
                    </div>
                  );
                }
                const assignBarcodeToProduct = async (p: ProductItem) => {
                  setAssigningProductId(p.id);
                  setError(null);
                  try {
                    const res = await fetch(`/api/products/${p.id}/barcode`, {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({ barcode: unregisteredBarcode }),
                    });
                    const data = await res.json();
                    if (!res.ok) {
                      setError(data.error || "Gagal memasangkan barcode");
                      return;
                    }
                    setSuccess(`Barcode ${unregisteredBarcode} berhasil dipasang ke "${p.nama}"`);
                    setReplaceBarcodeTarget(null);
                    setUnregisteredBarcode(null);
                    setSearchQuery("");
                    fetchData();
                  } catch (err: any) {
                    setError(err.message || "Gagal menghubungi server");
                  } finally {
                    setAssigningProductId(null);
                  }
                };

                return filtered.slice(0, 40).map((p) => {
                  const defaultUnit = p.satuanProduk.find((s) => s.isDefault) || p.satuanProduk[0];
                  const isAssigning = assigningProductId === p.id;
                  const hasExistingBarcode = Boolean(p.barcode && p.barcode.trim() !== "");
                  return (
                    <div
                      key={p.id}
                      className="w-full px-5 py-3 flex items-center justify-between gap-3 hover:bg-slate-50 dark:hover:bg-zinc-800/60 transition-colors"
                    >
                      <div className="min-w-0">
                        <p className="text-caption font-semibold text-slate-900 dark:text-zinc-100 truncate">
                          {p.nama}
                        </p>
                        <p className="text-caption text-slate-400 mt-0.5">
                          {p.kategori?.nama || "Umum"} · {formatRupiah(defaultUnit?.hargaJual || 0)}
                          {hasExistingBarcode ? ` · Barcode lama: ${p.barcode}` : " · Tanpa barcode"}
                        </p>
                      </div>
                      {hasExistingBarcode ? (
                        <button
                          type="button"
                          disabled={Boolean(assigningProductId)}
                          onClick={() => setReplaceBarcodeTarget(p)}
                          className="px-2.5 py-1 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-700 border border-amber-200/80 text-caption font-semibold shrink-0 disabled:opacity-50 transition-colors cursor-pointer"
                        >
                          {isAssigning ? "Menyimpan..." : "Ganti"}
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={Boolean(assigningProductId)}
                          onClick={() => assignBarcodeToProduct(p)}
                          className="px-2.5 py-1 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-600 text-caption font-semibold shrink-0 disabled:opacity-50 transition-colors cursor-pointer"
                        >
                          {isAssigning ? "Menyimpan..." : "Pilih"}
                        </button>
                      )}
                    </div>
                  );
                });
              })()}
            </div>

            <div className="p-4 border-t border-slate-100 dark:border-zinc-800 flex items-center justify-between gap-2 bg-slate-50/70 dark:bg-zinc-900">
              <button
                type="button"
                onClick={() => setUnregisteredBarcode(null)}
                className="h-9 px-3.5 rounded-xl bg-white dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 text-caption font-semibold text-slate-600 dark:text-zinc-300 cursor-pointer"
              >
                Tutup
              </button>
              <button
                type="button"
                onClick={() => {
                  const code = unregisteredBarcode;
                  setUnregisteredBarcode(null);
                  openCreateModal();
                  setBarcode(code);
                }}
                className="h-9 px-4 rounded-xl text-caption font-bold text-white flex items-center gap-1.5 cursor-pointer"
                style={{ background: "var(--primary)" }}
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Buat Produk Baru</span>
              </button>
            </div>
          </div>
        </div>
      )}

      <ConfirmModal
        isOpen={Boolean(replaceBarcodeTarget && unregisteredBarcode)}
        title="Ganti Barcode Produk?"
        description={
          replaceBarcodeTarget && unregisteredBarcode
            ? `Anda yakin ingin mengganti barcode produk "${replaceBarcodeTarget.nama}" dari ${replaceBarcodeTarget.barcode} menjadi ${unregisteredBarcode}?`
            : ""
        }
        confirmText="Ya, Ganti Barcode"
        variant="danger"
        loading={Boolean(assigningProductId)}
        onConfirm={async () => {
          if (!replaceBarcodeTarget || !unregisteredBarcode) return;
          setAssigningProductId(replaceBarcodeTarget.id);
          setError(null);
          try {
            const res = await fetch(`/api/products/${replaceBarcodeTarget.id}/barcode`, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ barcode: unregisteredBarcode }),
            });
            const data = await res.json();
            if (!res.ok) {
              setError(data.error || "Gagal mengganti barcode");
              return;
            }
            setSuccess(`Barcode "${replaceBarcodeTarget.nama}" berhasil diganti menjadi ${unregisteredBarcode}`);
            setReplaceBarcodeTarget(null);
            setUnregisteredBarcode(null);
            setSearchQuery("");
            fetchData();
          } catch (err: any) {
            setError(err.message || "Gagal menghubungi server");
          } finally {
            setAssigningProductId(null);
          }
        }}
        onCancel={() => !assigningProductId && setReplaceBarcodeTarget(null)}
      />

      <HargaNaikModal
        isOpen={isHargaNaikOpen}
        onClose={() => setIsHargaNaikOpen(false)}
        products={activeProducts}
        categories={categories}
        showHargaBeli={costMeta.showCost}
        onSuccess={(msg) => {
          setSuccess(msg);
          fetchData();
        }}
        onError={(msg) => setError(msg)}
      />

      <ImportProdukModal
        isOpen={isImportOpen}
        onClose={() => setIsImportOpen(false)}
        existingProducts={activeProducts}
        existingCategories={categories}
        onImported={(res) => {
          setSuccess(
            `Import selesai: ${res.created} ditambahkan, ${res.updated} diperbarui, ${res.skipped} duplikat dilewati.`
          );
          fetchData();
        }}
      />

      <ConfirmModal
        isOpen={Boolean(deleteTarget)}
        title={deleteTarget ? `Arsipkan Produk "${deleteTarget.nama}"?` : "Arsipkan Produk?"}
        description={
          deleteTarget
            ? `Produk "${deleteTarget.nama}" akan dinonaktifkan (diarsipkan) dari daftar produk aktif. Riwayat transaksi, mutasi stok, dan laporan lama tetap utuh.`
            : ""
        }
        confirmText="Ya, Arsipkan"
        variant="danger"
        loading={deleting}
        onConfirm={confirmDelete}
        onCancel={() => !deleting && setDeleteTarget(null)}
      />

      <ConfirmModal
        isOpen={Boolean(permanentDeleteTarget)}
        title={permanentDeleteTarget ? `Hapus Permanen "${permanentDeleteTarget.nama}"?` : "Hapus Permanen Produk?"}
        description={
          permanentDeleteTarget
            ? `Produk nonaktif "${permanentDeleteTarget.nama}" akan dihapus dari daftar beserta barcode-nya. Tindakan ini tidak dapat dibatalkan. Jika produk sudah punya riwayat transaksi/stok, datanya tetap disimpan untuk laporan dengan identitas tersembunyi.`
            : ""
        }
        confirmText="Ya, Hapus Permanen"
        variant="danger"
        loading={permanentDeleting}
        onConfirm={confirmPermanentDelete}
        onCancel={() => !permanentDeleting && setPermanentDeleteTarget(null)}
      />

      <VariantGroupFormModal
        isOpen={isVariantGroupOpen}
        onClose={() => setIsVariantGroupOpen(false)}
        categories={categories}
        showHargaBeli={costMeta.showCost}
        onSuccess={(msg) => {
          setSuccess(msg);
          fetchData();
        }}
      />

      <VariantGroupFormModal
        isOpen={Boolean(editingGroup)}
        group={editingGroup}
        onClose={() => setEditingGroup(null)}
        categories={categories}
        showHargaBeli={costMeta.showCost}
        onSuccess={(msg) => {
          setSuccess(msg);
          setEditingGroup(null);
          fetchData();
        }}
      />

      <SplitProductModal
        product={splitTarget}
        categories={categories}
        showHargaBeli={costMeta.showCost}
        onClose={() => setSplitTarget(null)}
        onSuccess={(msg) => {
          setSuccess(msg);
          setDetailProduct(null);
          fetchData();
        }}
      />

      <CreateProposalDrawer
        isOpen={proposalDrawerOpen}
        mode={proposalMode}
        initialBarcode={proposalInitialBarcode}
        targetProduct={proposalTargetProduct}
        categories={categories}
        onClose={() => setProposalDrawerOpen(false)}
        onSubmitted={(msg) => {
          setSuccess(msg);
          fetchProposalCount();
        }}
      />

      <ProposalReviewDrawer
        isOpen={isReviewProposalOpen}
        canApprove={canApproveProposal}
        onClose={() => setIsReviewProposalOpen(false)}
        onReviewed={(msg) => {
          setSuccess(msg);
          fetchProposalCount();
          fetchData();
        }}
      />
    </div>
  );
}

function ProdukContent() {
  return (
    <div className="w-full flex flex-col lg:flex-1 lg:min-h-0 lg:overflow-hidden select-none">
      <TabProduk />
    </div>
  );
}

export default function ProductsPage() {
  return (
    <Suspense fallback={<DetailPageSkeleton />}>
      <ProdukContent />
    </Suspense>
  );
}
