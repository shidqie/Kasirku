"use client";

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, Suspense } from "react";
import { createPortal } from "react-dom";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { TableSkeletonRows, DetailPageSkeleton } from "@/components/shared/Skeleton";
import { PopupAlert } from "@/components/shared/ToastProvider";
import {
  Package,
  Plus,
  Pencil,
  Trash2,
  Eye,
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
  MoreVertical,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Layers,
  Split,
  Copy,
  History,
  Send,
  Inbox,
  Check,
  RotateCcw,
  ScanLine,
  SlidersHorizontal,
} from "lucide-react";
import {
  formatPriceRange,
  groupProductsForDisplay,
  type GroupedDisplayItem,
} from "@/lib/product-grouping";
import {
  buildToolbarChipCounts,
  CHIP_BARU_UPDATE,
  CHIP_PENYESUAIAN_HARGA,
  filterToolbarProducts,
  matchesToolbarSearch,
  parseToolbarFilters,
  TOOLBAR_TABS,
  TOOLBAR_PAGE_SIZE,
  type ProductTab,
  type ProductViewMode,
  type ToolbarChipCounts,
} from "@/lib/product-toolbar";
import { SATUAN_OPTIONS, SATUAN_PATTERNS, unitForProduct } from "@/lib/satuan-options";
import { parseScan } from "@/lib/barcode";
import { detectBrandFromName } from "@/lib/brand-detector";
import { calculateMargin } from "@/lib/product-visibility";
import { hasPermission, hasAnyPermission } from "@/lib/auth/permissions";
import {
  VariantGroupFormModal,
  SplitProductModal,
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
import {
  MenuDivider,
  MenuItem,
  Popover,
  Select,
} from "@/components/ui/proto";
import ProductCreateForm, {
  type CreateProductFormHandle,
  type CreateProductPayload,
} from "@/components/produk/ProductCreateForm";
import ProductEditForm, {
  type ProductEditTarget,
} from "@/components/produk/ProductEditForm";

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

// Sumber pilihan yang sama dengan halaman Pengaturan Satuan dan form tambah produk.
const UNIT_TEMPLATES: UnitTemplate[] = SATUAN_PATTERNS.map((pattern) => {
  const satuanStok = unitForProduct(pattern.satuanStok).toLowerCase();
  const satuanBeli = unitForProduct(pattern.satuanBeli).toLowerCase();
  return {
    id: pattern.id,
    label: pattern.label,
    satuanDasar: satuanStok,
    units:
      satuanStok === satuanBeli
        ? [{ namaSatuan: satuanStok, faktorKeDasar: 1 }]
        : [
            { namaSatuan: satuanStok, faktorKeDasar: 1 },
            { namaSatuan: satuanBeli, faktorKeDasar: pattern.isi },
          ],
  };
});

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

/** Harga satuan dasar (eceran) — dipakai untuk rentang harga grup. */
function getBaseSellPrice(p: Pick<ProductItem, "satuanProduk">): number {
  if (!p.satuanProduk || p.satuanProduk.length === 0) return 0;
  const base = p.satuanProduk.reduce((prev, cur) =>
    Number(cur.faktorKeDasar) <= Number(prev.faktorKeDasar) ? cur : prev,
    p.satuanProduk[0]
  );
  return Number(base?.hargaJual ?? 0);
}

/** Rentang harga yang mengabaikan harga 0; "-" jika semuanya 0. */
function formatNonZeroPriceRange(values: number[]): string {
  const prices = values
    .map((n) => Math.round(Number(n) || 0))
    .filter((n) => n > 0);
  if (prices.length === 0) return "-";
  const lo = Math.min(...prices);
  const hi = Math.max(...prices);
  return lo === hi ? formatRupiah(lo) : `${formatRupiah(lo)} – ${formatRupiah(hi)}`;
}

interface ProductActionMenu {
  id: string;
  top: number;
  right: number;
  disabled: { edit: boolean; hapus: boolean; duplikat: boolean };
  onDetail: () => void;
  onEdit: () => void;
  onHapus: () => void;
  onDuplikat: () => void;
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
  const [isFilterOpen, setIsFilterOpen] = useState(false);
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
  const [actionMenu, setActionMenu] = useState<ProductActionMenu | null>(null);
  const [saveToast, setSaveToast] = useState<string | null>(null);
  const actionMenuRef = useRef<HTMLDivElement | null>(null);
  const autoExpandedQueryRef = useRef<string | null>(null);
  const createFormRef = useRef<CreateProductFormHandle>(null);
  // Produk/grup yang baru dibuat dipaku di baris teratas sampai filter diubah pengguna.
  const pinnedRef = useRef<GroupedDisplayItem<ProductItem> | null>(null);
  // Cache katalog per kombinasi chip/tab supaya pencarian langsung responsif
  // tanpa menunggu request server selesai.
  const catalogCacheRef = useRef<Map<string, ProductItem[]>>(new Map());
  const [localSearch, setLocalSearch] = useState<{
    query: string;
    products: ProductItem[];
    groups?: GroupedDisplayItem<ProductItem>[];
    matched: ProductItem[];
    matchedGroupIds: string[];
    totalRows: number;
  } | null>(null);
  const localSearchRef = useRef<typeof localSearch>(null);
  const displaySearchMatchedGroupIds = localSearch?.matchedGroupIds ?? searchMatchedGroupIds;
  const displayQuery = localSearch?.query ?? filters.q;

  const openActionMenu = (
    id: string,
    button: HTMLButtonElement,
    actions: Omit<ProductActionMenu, "id" | "top" | "right">
  ) => {
    const rect = button.getBoundingClientRect();
    setActionMenu((prev) =>
      prev?.id === id
        ? null
        : {
            id,
            top: rect.bottom + 4,
            right: window.innerWidth - rect.right,
            ...actions,
          }
    );
  };

  // Menu adalah popover fixed: hitung ulang tinggi aslinya agar tidak terpotong viewport.
  useLayoutEffect(() => {
    if (!actionMenu || !actionMenuRef.current) return;
    const maxTop = window.innerHeight - actionMenuRef.current.offsetHeight - 8;
    const nextTop = Math.max(8, Math.min(actionMenu.top, maxTop));
    if (nextTop !== actionMenu.top) {
      setActionMenu((prev) => (prev ? { ...prev, top: nextTop } : prev));
    }
  }, [actionMenu]);

  useEffect(() => {
    if (!actionMenu) return;
    const close = () => setActionMenu(null);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
    };
    window.addEventListener("click", close);
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("scroll", close, true);
    window.addEventListener("resize", close);
    return () => {
      window.removeEventListener("click", close);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("scroll", close, true);
      window.removeEventListener("resize", close);
    };
  }, [actionMenu]);
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const pendingTabFocus = useRef<number | null>(null);
  const [isVariantGroupOpen, setIsVariantGroupOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<ProductEditTarget | null>(null);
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
      pinnedRef.current = null;
      if (
        patch.kategori !== undefined ||
        patch.tab !== undefined ||
        patch.mode !== undefined ||
        patch.page !== undefined
      ) {
        setLocalSearch(null);
        localSearchRef.current = null;
      }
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

  const normalizeProducts = useCallback(
    (list: ProductItem[]) =>
      list.map((p) => ({
        ...p,
        stokCache: Number(p.stokCache),
        stokMinimum: Number(p.stokMinimum),
        satuanProduk: (p.satuanProduk || []).map((s) => ({
          ...s,
          faktorKeDasar: Number(s.faktorKeDasar),
        })),
      })),
    []
  );

  const applyLocalSearch = useCallback(
    (value: { query: string; products: ProductItem[]; groups?: GroupedDisplayItem<ProductItem>[]; matched: ProductItem[]; matchedGroupIds: string[]; totalRows: number } | null) => {
      setLocalSearch(value);
      localSearchRef.current = value;
    },
    []
  );

  // Filter katalog lokal mengikuti logika server yang sama, jadi hasilnya
  // identik saat data server tiba.
  const computeLocalSearch = useCallback(
    (value: string) => {
      const catalog = catalogCacheRef.current.get(`${filters.kategori}|${filters.tab}`);
      if (!catalog) return null;
      const q = value.trim();
      const matched = filterToolbarProducts(catalog, {
        q,
        kategori: filters.kategori,
        tab: filters.tab,
      });
      const normalized = normalizeProducts(matched);
      const groupedAll = groupProductsForDisplay(normalized);
      const displayItems =
        filters.mode === "grouped"
          ? groupedAll
          : normalized.map((product) => ({ type: "standalone" as const, product }));
      const pageItems = displayItems.slice(0, TOOLBAR_PAGE_SIZE);
      return {
        query: q,
        products: pageItems.flatMap((item: any) =>
          item.type === "group" ? item.variants : [item.product]
        ) as ProductItem[],
        groups:
          filters.mode === "grouped"
            ? (pageItems.filter((item: any) => item.type === "group") as GroupedDisplayItem<ProductItem>[])
            : undefined,
        matched,
        matchedGroupIds: Array.from(
          new Set(
            matched
              .filter((p) => matchesToolbarSearch(p as any, q))
              .map((p: any) => p.group?.id || p.groupId)
              .filter(Boolean)
          )
        ) as string[],
        totalRows: displayItems.length,
      };
    },
    [filters.kategori, filters.tab, filters.mode, normalizeProducts]
  );

  const fetchData = useCallback(
    async (
      override?: Partial<typeof filters>,
      pin?: GroupedDisplayItem<ProductItem> | null
    ) => {
      try {
        setLoading(true);
        const active = { ...filters, ...(override || {}) };
        const pinned = pin !== undefined ? pin : pinnedRef.current;
        const params = new URLSearchParams();
        params.set("q", active.q);
        params.set("kategori", active.kategori);
        params.set("tab", active.tab);
        params.set("mode", active.mode);
        params.set("page", String(active.page));

        const [pRes, cRes] = await Promise.all([
          fetch(`/api/products?${params.toString()}`),
          fetch("/api/categories"),
        ]);

        const pData = await pRes.json();
        const cData = await cRes.json();

        if (pRes.ok) {
          let nextProducts: ProductItem[] = pData.products || [];
          let nextGroups: GroupedDisplayItem<ProductItem>[] = pData.grouped || [];

          if (pinned) {
            const pinnedProducts =
              pinned.type === "group" ? pinned.variants : [pinned.product];
            const pinnedIds = new Set(pinnedProducts.map((p) => p.id));
            nextProducts = [
              ...pinnedProducts,
              ...nextProducts.filter((p) => !pinnedIds.has(p.id)),
            ];
            nextGroups = [
              pinned,
              ...nextGroups.filter((entry) => {
                const ids =
                  entry.type === "group"
                    ? entry.variants.map((v) => v.id)
                    : [entry.product.id];
                return !ids.some((id) => pinnedIds.has(id));
              }),
            ];
          }

          const matchedFromServer: ProductItem[] = pData.allMatched || pData.products || [];
          setProducts(nextProducts);
          setPageGroups(nextGroups);
          setAllMatched(matchedFromServer);
          setSearchMatchedGroupIds(pData.searchMatchedGroupIds || []);
          setServerCounts(pData.counts || null);
          setTotalRows(
            typeof pData.totalRows === "number" ? pData.totalRows : matchedFromServer.length
          );
          // Simpan katalog tanpa pencarian untuk dipakai saat pengguna mengetik.
          if (!active.q) {
            catalogCacheRef.current.set(`${active.kategori}|${active.tab}`, matchedFromServer);
          }
          // Hasil lokal dipakai hanya sampai response untuk query yang sama tiba.
          if (localSearchRef.current?.query === active.q.trim()) {
            applyLocalSearch(null);
          }
          // Halaman di luar rentang dibatasi server; sinkronkan kembali ke URL.
          if (typeof pData.page === "number" && pData.page !== active.page) {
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
    },
    [filters.q, filters.kategori, filters.tab, filters.mode, filters.page, setCurrentPage, applyLocalSearch]
  );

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

  useEffect(() => {
    if (!saveToast) return;
    const timer = window.setTimeout(() => setSaveToast(null), 2400);
    return () => window.clearTimeout(timer);
  }, [saveToast]);

  // Saat mencari varian, grup induknya ikut terbuka sekali per kata kunci.
  useEffect(() => {
    if (!displayQuery || displaySearchMatchedGroupIds.length === 0) {
      autoExpandedQueryRef.current = null;
      return;
    }
    if (autoExpandedQueryRef.current === displayQuery) return;
    autoExpandedQueryRef.current = displayQuery;
    setExpandedGroupIds((prev) => {
      const next = { ...prev };
      for (const id of displaySearchMatchedGroupIds) next[id] = true;
      return next;
    });
  }, [displayQuery, displaySearchMatchedGroupIds]);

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
    <div className="mb-2.5 flex flex-wrap gap-2">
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
            aria-pressed={isActive}
            onClick={() => applyUnitTemplate(tpl)}
            className={`h-9 rounded-full border px-3.5 text-caption font-medium transition-colors cursor-pointer ${
              isActive
                ? "border-slate-900 bg-slate-900 text-white dark:border-white dark:bg-white dark:text-zinc-900"
                : "border-slate-200 bg-white text-slate-700 hover:border-slate-400 dark:border-[#344256] dark:bg-[#182333] dark:text-[#AAB7C8] dark:hover:border-slate-400"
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
        <section className="space-y-4 pt-6 border-t border-slate-100 dark:border-[#344256]">
          <datalist id="preset-satuan-dasar">
            {SATUAN_OPTIONS.map((option) => (
              <option key={option.value} value={option.value.toLowerCase()} />
            ))}
          </datalist>
          <datalist id="preset-multi-satuan">
            {SATUAN_OPTIONS.map((option) => (
              <option key={option.value} value={option.value.toLowerCase()} />
            ))}
          </datalist>
          <div>
            <h4 className="text-base font-semibold text-slate-900 dark:text-[#F1F5F9]">
              Pengaturan Satuan
            </h4>
            <p className="text-xs text-slate-400 mt-0.5">
              Tentukan satuan stok, satuan beli, dan satuan jual.
            </p>
          </div>

          <div>
            <div className="text-xs font-medium text-slate-700 dark:text-[#CBD5E1] mb-2">
              1. Produk ini biasanya dibeli dan dijual bagaimana?
            </div>
            {renderUnitTemplates()}
          </div>

          <div className="space-y-3">
            <div className="text-xs font-medium text-slate-700 dark:text-[#CBD5E1]">
              2. Atur detailnya
            </div>
            <div className="flex flex-wrap items-baseline gap-2.5 text-sm text-slate-500">
              <span>Stok dihitung per</span>
              <input
                type="text"
                required
                list="preset-satuan-dasar"
                value={satuanDasar}
                onChange={(e) => setSatuanDasar(e.target.value)}
                placeholder="Pcs"
                className="w-28 py-1 border-0 border-b border-slate-200 bg-transparent text-sm font-medium text-slate-900 focus:outline-none focus:border-slate-900 transition-colors"
              />
            </div>

            <div className="flex flex-wrap items-baseline gap-2.5 text-sm text-slate-500">
              <span>Saya beli per</span>
              <div className="min-w-[110px]">
                <Dropdown
                  variant="underline"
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
                <span className="inline-flex items-baseline gap-1.5">
                  <span>isi</span>
                  <NumberInput
                    min={0.001}
                    emptyFallback={1}
                    value={buyUnit.faktorKeDasar}
                    onChange={(val) => {
                      const updated = [...satuanList];
                      updated[selectedBuyIdx].faktorKeDasar = val;
                      setSatuanList(updated);
                    }}
                    className="w-16 py-1 border-0 border-b border-slate-200 bg-transparent text-sm font-mono font-medium text-slate-900 text-center focus:outline-none focus:border-slate-900 transition-colors"
                  />
                  <span>{baseUnitLabel}</span>
                </span>
              )}
            </div>

            {buyUnit && (
              <p className="text-xs text-slate-400">
                Pratinjau: 1 {buyUnit.namaSatuan || baseUnitLabel} berisi{" "}
                {formatDecimal(Number(buyUnit.faktorKeDasar) || 1)} {baseUnitLabel}.
              </p>
            )}
          </div>

          {/* Satuan Penjualan */}
          <div className="space-y-3">
            <div className="text-xs font-medium text-slate-700 dark:text-[#CBD5E1]">
              3. Satuan apa saja yang dijual di kasir?
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="text-slate-400 border-b border-slate-200">
                  <tr>
                    <th className="py-2 pr-2 font-medium">Satuan</th>
                    <th className="py-2 px-2 font-medium text-center w-20">
                      Isi ({baseUnitLabel})
                    </th>
                    <th className="py-2 pl-2 font-medium text-right">Konversi</th>
                    {satuanList.length > 1 && <th className="py-2 pl-2 w-7" />}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 text-slate-700">
                  {satuanList.map((s, idx) => {
                    const faktor = Number(s.faktorKeDasar) || 1;
                    const unitName = s.namaSatuan.trim() || baseUnitLabel;
                    return (
                      <tr key={idx}>
                        <td className="py-2 pr-2">
                          <div className="flex items-center gap-1.5">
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
                              className="w-24 py-1 bg-transparent text-sm font-semibold text-slate-900 focus:outline-none"
                            />
                            {idx === selectedSellIdx && (
                              <span className="text-[11px] text-slate-400">Dasar</span>
                            )}
                          </div>
                        </td>
                        <td className="py-2 px-2 text-center">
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
                            className="w-16 text-center py-1 bg-transparent text-sm font-mono text-slate-900 focus:outline-none"
                          />
                        </td>
                        <td className="py-2 pl-2 text-right text-xs text-slate-400 whitespace-nowrap">
                          1 {unitName} = {formatDecimal(faktor)} {baseUnitLabel}
                        </td>
                        {satuanList.length > 1 && (
                          <td className="py-2 pl-2 text-center">
                            <button
                              type="button"
                              onClick={() => handleRemoveSatuanRow(idx)}
                              className="p-1 text-slate-400 hover:text-rose-600 transition-colors cursor-pointer focus:outline-none"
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

            <button
              type="button"
              onClick={handleAddSatuanRow}
              className="text-xs font-medium text-[#c8102e] hover:underline flex items-center gap-1 cursor-pointer focus:outline-none"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Tambah satuan jual</span>
            </button>
          </div>
        </section>

        {/* PENGATURAN HARGA */}
        <section className="space-y-4 pt-6 border-t border-slate-100 dark:border-[#344256]">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h4 className="text-base font-semibold text-slate-900 dark:text-[#F1F5F9]">
                Pengaturan Harga
              </h4>
              <p className="text-xs text-slate-400 mt-0.5">
                Atur harga jual dan harga beli untuk setiap satuan.
              </p>
            </div>
            {canToggleCost && (
              <button
                type="button"
                disabled={togglingHargaBeli}
                onClick={handleToggleHargaBeli}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-900 cursor-pointer disabled:opacity-50 shrink-0"
                title="Aktifkan atau nonaktifkan pencatatan harga beli secara global"
              >
                <span
                  className={`w-7 h-4 rounded-full transition-colors relative inline-flex items-center ${
                    costMeta.hargaBeliAktif ? "bg-slate-900" : "bg-slate-200"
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

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="text-slate-400 border-b border-slate-200">
                <tr>
                  <th className="py-2 pr-2 font-medium">Satuan</th>
                  <th className="py-2 px-2 font-medium">Harga Jual</th>
                  {costMeta.showCost && (
                    <th className="py-2 px-2 font-medium">Harga Beli</th>
                  )}
                  <th className="py-2 pl-2 font-medium text-right whitespace-nowrap">
                    Per {baseUnitLabel}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-slate-700">
                {satuanList.map((s, idx) => {
                  const faktor = Number(s.faktorKeDasar) || 1;
                  const perDasar = Math.round((Number(s.hargaJual) || 0) / faktor);
                  const margin = calculateMargin(Number(s.hargaJual) || 0, Number(s.hargaBeli ?? 0));
                  return (
                    <tr key={idx}>
                      <td className="py-2.5 pr-2 font-semibold text-slate-900 capitalize whitespace-nowrap">
                        {s.namaSatuan || `Satuan ${idx + 1}`}
                      </td>
                      <td className="py-2 px-2">
                        <div className="flex items-center gap-1 border-b border-slate-200 focus-within:border-slate-900 py-1">
                          <span className="text-xs text-slate-400">Rp</span>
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
                            className="w-full bg-transparent text-sm font-medium text-slate-900 focus:outline-none tabular-nums"
                          />
                        </div>
                      </td>
                      {costMeta.showCost && (
                        <td className="py-2 px-2">
                          <div className="flex items-center gap-1 border-b border-slate-200 focus-within:border-slate-900 py-1">
                            <span className="text-xs text-slate-400">Rp</span>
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
                              className="w-full bg-transparent text-sm font-medium text-slate-700 focus:outline-none tabular-nums"
                            />
                          </div>
                        </td>
                      )}
                      <td className="py-2.5 pl-2 text-right text-xs whitespace-nowrap tabular-nums">
                        <div className="text-slate-500">
                          {formatRupiah(perDasar)}
                        </div>
                        {costMeta.showCost && Number(s.hargaBeli) > 0 && (
                          <div
                            className={`text-[11px] font-medium ${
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
          <p className="text-xs text-slate-400">
            Harga jual boleh dikosongkan. Produk tetap bisa disimpan dengan harga Rp 0 dan muncul di filter “Tanpa harga” sampai harga diisi.
          </p>
        </section>

        {/* PENGATURAN STOK */}
        <section className="space-y-4 pt-6 border-t border-slate-100 dark:border-[#344256]">
          <div>
            <h4 className="text-base font-semibold text-slate-900 dark:text-[#F1F5F9]">
              Pengaturan Stok
            </h4>
            <p className="text-xs text-slate-400 mt-0.5">
              Batas minimum untuk peringatan stok menipis.
            </p>
          </div>

          <div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-[#CBD5E1] mb-1">
                  Jumlah Stok Minimum
                </label>
                <NumberInput
                  min={0}
                  emptyFallback={0}
                  value={stokMinimum}
                  onChange={setStokMinimum}
                  className="w-full py-2.5 border-0 border-b border-slate-200 rounded-none bg-transparent text-sm text-slate-900 focus:outline-none focus:border-slate-900 transition-colors tabular-nums"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-[#CBD5E1] mb-1">
                  Satuan Stok
                </label>
                <div className="py-2.5 border-b border-slate-200 text-sm text-slate-400 capitalize">
                  {baseUnitLabel}
                </div>
              </div>
            </div>
            <p className="text-xs text-slate-400 mt-2">
              Sistem memberi peringatan ketika stok mencapai batas minimum.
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

  const skuSequence = async (prefix: string, group = false) => {
    try {
      const res = await fetch(
        `/api/products?search=${encodeURIComponent(prefix)}&includeInactive=true`
      );
      const data = await res.json();
      const list: ProductItem[] = Array.isArray(data?.products) ? data.products : [];
      const escaped = prefix.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const pattern = group
        ? new RegExp(`^${escaped}(\\d+)-`, "i")
        : new RegExp(`^${escaped}(\\d+)$`, "i");
      let max = 0;
      for (const item of list) {
        const match = pattern.exec(String(item.sku || ""));
        if (match) max = Math.max(max, Number(match[1]) || 0);
      }
      return max + 1;
    } catch {
      return 1;
    }
  };

  const postWithSkuRetry = async (
    url: string,
    baseBody: Record<string, unknown>,
    buildBody: (sequence: number) => Record<string, unknown>,
    initialSequence: number
  ) => {
    let sequence = initialSequence;
    for (let attempt = 0; attempt < 6; attempt += 1) {
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...baseBody, ...buildBody(sequence) }),
      });
      const data = await res.json();
      if (res.ok) return data;
      const message = String(data?.error || "Gagal menyimpan produk");
      if (!/SKU .*sudah digunakan/i.test(message) || attempt === 5) {
        throw new Error(message);
      }
      sequence += 1;
    }
    throw new Error("Gagal menyimpan produk");
  };

  // Ambil entri produk/grup yang baru disimpan untuk dipaku di urutan teratas.
  // Endpoint lama dipakai supaya tidak mengubah filter/paginasi toolbar.
  const fetchCreatedEntry = async (searchTerm: string, targetIds: Set<string>) => {
    if (!searchTerm) return null;
    try {
      const res = await fetch(
        `/api/products?search=${encodeURIComponent(searchTerm)}&includeInactive=true`
      );
      if (!res.ok) return null;
      const data = await res.json();
      const list: ProductItem[] = (data.products || [])
        .filter((p: any) => targetIds.has(p.id))
        .map((p: any) => ({
          ...p,
          stokCache: Number(p.stokCache),
          stokMinimum: Number(p.stokMinimum),
          satuanProduk: (p.satuanProduk || []).map((s: any) => ({
            ...s,
            faktorKeDasar: Number(s.faktorKeDasar),
            hargaBeli: costMeta.showCost ? s.hargaBeli : 0,
          })),
        }));
      return list.length ? groupProductsForDisplay(list)[0] || null : null;
    } catch {
      return null;
    }
  };

  const handleCreateSubmit = async (payload: CreateProductPayload) => {
    if (submitting) return;
    setSubmitting(true);
    setError(null);
    setSuccess(null);

    const tab: ProductTab = payload.aktif ? "semua" : "nonaktif";
    const neutralFilters = {
      q: "",
      kategori: "",
      tab,
      mode: "grouped" as ProductViewMode,
      page: 1,
    };

    try {
      if (payload.mode === 1) {
        const priceByUnit = new Map(payload.harga.map((item) => [item.id, item]));
        const satuanList = payload.satuanJual.map((row) => {
          const price = priceByUnit.get(row.id) || { jual: 0, beli: 0 };
          return {
            namaSatuan: row.u.toLowerCase(),
            faktorKeDasar: row.i,
            hargaJual: Number(price.jual) || 0,
            ...(costMeta.showCost ? { hargaBeli: Number(price.beli) || 0 } : {}),
            isDefault: Boolean(row.base),
            isDefaultBeli: row.u === payload.satuanBeli && row.i === payload.isiBeli,
          };
        });

        const baseBody: Record<string, unknown> = {
          nama: payload.nama,
          merek: payload.merek || null,
          kategoriId: payload.kategoriId,
          barcode: payload.barcode || null,
          satuanDasar: payload.satuanDasar,
          stokMinimum: payload.stokMinimum,
          aktif: payload.aktif,
          satuanList,
        };

        const needsManualSku = !payload.kategoriId;
        const sequence = needsManualSku ? await skuSequence("PRD-LAI-") : 1;
        const data = needsManualSku
          ? await postWithSkuRetry(
              "/api/products",
              baseBody,
              (seq) => ({ sku: `PRD-LAI-${String(seq).padStart(3, "0")}` }),
              sequence
            )
          : await postWithSkuRetry("/api/products", baseBody, () => ({}), 1);

        const createdId = data?.product?.id;
        pinnedRef.current = createdId
          ? await fetchCreatedEntry(
              String(data?.product?.sku || ""),
              new Set([createdId])
            )
          : null;
        setSaveToast("Produk tersimpan");
      } else {
        const baseSatuanList = payload.satuanJual.map((row) => ({
          namaSatuan: row.u.toLowerCase(),
          faktorKeDasar: row.i,
          isDefault: Boolean(row.base),
          isDefaultBeli: row.u === payload.satuanBeli && row.i === payload.isiBeli,
        }));
        const baseBody: Record<string, unknown> = {
          nama: payload.nama,
          brand: payload.merek || payload.nama,
          kategoriId: payload.kategoriId,
        };
        const sequence = await skuSequence("GRP-", true);
        const data = await postWithSkuRetry(
          "/api/product-groups",
          baseBody,
          (seq) => ({
            variants: payload.variants.map((variant, index) => ({
              sku: `GRP-${String(seq).padStart(3, "0")}-${index + 1}`,
              variantName: variant.nama,
              barcode: variant.barcode || null,
              satuanDasar: payload.satuanDasar,
              stokMinimum: payload.stokMinimum,
              stokAwal: variant.stokAwal,
              satuanList: baseSatuanList.map((unit) => ({
                ...unit,
                hargaJual: Number(variant.hargaJual) * unit.faktorKeDasar,
                ...(costMeta.showCost
                  ? { hargaBeli: Number(variant.hargaBeli) * unit.faktorKeDasar }
                  : {}),
              })),
            })),
          }),
          sequence
        );

        const groupId = data?.group?.id;
        const variants = Array.isArray(data?.variants) ? data.variants : [];
        const firstSku = String(variants[0]?.sku || "");
        pinnedRef.current = await fetchCreatedEntry(
          firstSku.replace(/-\d+$/, "-"),
          new Set(variants.map((v: any) => v.id))
        );
        if (groupId) setExpandedGroupIds((prev) => ({ ...prev, [groupId]: true }));
        setSaveToast(`${payload.variants.length} varian tersimpan`);
      }

      setIsModalOpen(false);
      setSearchInput("");
      router.replace(
        `${pathname}?tab=${tab}&mode=grouped`,
        { scroll: false }
      );
      await fetchData(neutralFilters, pinnedRef.current);
    } catch (err: any) {
      setError(err?.message || "Gagal menyimpan produk");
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
  const displayProducts = localSearch?.products ?? products;
  const displayGroups = localSearch?.groups ?? pageGroups;
  const filteredProducts = localSearch?.matched ?? allMatched;
  const displayTotalRows = localSearch?.totalRows ?? totalRows;
  const displayLoading = loading && !localSearch;

  return (
    <section className="mx-auto flex min-h-0 w-full max-w-6xl flex-1 flex-col overflow-hidden bg-white p-4 text-slate-900 sm:p-6">
      <header className="flex shrink-0 items-center justify-between gap-3">
        <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">Produk dan harga</h1>
        <div className="flex items-center gap-2">
          <div className="relative">
            <button
              type="button"
              aria-label="Aksi produk"
              aria-expanded={isDownloadMenuOpen}
              onClick={() => setIsDownloadMenuOpen((v) => !v)}
              className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 sm:h-9 sm:w-9"
            >
              <MoreHorizontal className="h-5 w-5" />
            </button>
            <Popover open={isDownloadMenuOpen} onClose={() => setIsDownloadMenuOpen(false)} width="w-56">
              {canManageProduct && (
                <>
                  <MenuItem
                    icon={Layers}
                    onClick={() => {
                      setIsDownloadMenuOpen(false);
                      setIsVariantGroupOpen(true);
                    }}
                  >
                    Tambah produk bervarian
                  </MenuItem>
                  <MenuDivider />
                </>
              )}
              {(canApproveProposal || canPropose) && (
                <MenuItem
                  icon={Send}
                  onClick={() => {
                    setIsDownloadMenuOpen(false);
                    setIsReviewProposalOpen(true);
                  }}
                >
                  {pendingProposalCount > 0 ? `Pengajuan (${pendingProposalCount})` : "Pengajuan"}
                </MenuItem>
              )}
              {canManageProduct && (
                <MenuItem
                  icon={TrendingUp}
                  onClick={() => {
                    setIsDownloadMenuOpen(false);
                    setIsHargaNaikOpen(true);
                  }}
                >
                  Harga naik
                </MenuItem>
              )}
              <MenuDivider />
              {canManageProduct && (
                <>
                  <MenuItem
                    icon={Upload}
                    onClick={() => {
                      setIsDownloadMenuOpen(false);
                      setIsImportOpen(true);
                    }}
                  >
                    Impor data (.csv)
                  </MenuItem>
                  <MenuItem
                    icon={Download}
                    disabled={filteredProducts.length === 0}
                    onClick={() => {
                      setIsDownloadMenuOpen(false);
                      downloadProductsCsv(filteredProducts, costMeta.showCost);
                    }}
                  >
                    Ekspor data barang
                  </MenuItem>
                </>
              )}
              <MenuItem
                icon={FileText}
                disabled={downloadingPriceList || displayProducts.length === 0}
                onClick={async () => {
                  setIsDownloadMenuOpen(false);
                  setDownloadingPriceList(true);
                  try {
                    await downloadPriceListPdf(displayProducts);
                  } finally {
                    setDownloadingPriceList(false);
                  }
                }}
              >
                {downloadingPriceList ? "Menyiapkan PDF…" : "Unduh harga (PDF)"}
              </MenuItem>
              <MenuItem
                icon={Download}
                disabled={displayProducts.length === 0}
                onClick={() => {
                  setIsDownloadMenuOpen(false);
                  downloadPriceListCsv(displayProducts, costMeta.showCost);
                }}
              >
                Unduh harga (.csv)
              </MenuItem>
              {canToggleCost && (
                <>
                  <MenuDivider />
                  <MenuItem
                    icon={TrendingUp}
                    disabled={togglingHargaBeli}
                    onClick={() => {
                      setIsDownloadMenuOpen(false);
                      handleToggleHargaBeli();
                    }}
                  >
                    {`Pencatatan harga beli · ${costMeta.hargaBeliAktif ? "Aktif" : "Nonaktif"}`}
                  </MenuItem>
                </>
              )}
            </Popover>
          </div>
          {canManageProduct ? (
            <button
              type="button"
              onClick={openCreateModal}
              aria-label="Tambah produk"
              className="h-10 rounded-lg bg-slate-900 px-4 text-sm font-medium text-white transition-colors hover:bg-slate-700 sm:h-9"
            >
              Tambah produk
            </button>
          ) : canPropose ? (
            <button
              type="button"
              onClick={() => {
                setProposalMode("PRODUK_BARU");
                setProposalTargetProduct(null);
                setProposalInitialBarcode(null);
                setProposalDrawerOpen(true);
              }}
              className="h-10 rounded-lg bg-slate-900 px-4 text-sm font-medium text-white transition-colors hover:bg-slate-700 sm:h-9"
            >
              Ajukan produk baru
            </button>
          ) : null}
        </div>
      </header>

      <PopupAlert type="error" message={error} onClear={() => setError(null)} />
      <PopupAlert type="success" message={success} onClear={() => setSuccess(null)} />
      {saveToast && (
        <div
          role="status"
          className="toast-in fixed inset-x-4 bottom-[calc(6rem+env(safe-area-inset-bottom,0px))] z-[60] mx-auto w-fit max-w-full rounded-xl bg-slate-900 px-4 py-2.5 text-sm text-white shadow-lg"
        >
          {saveToast}
        </div>
      )}

      <div className="shrink-0 pt-2">
        <div className="flex items-center gap-2">
          <label className="flex h-10 min-w-0 flex-1 items-center gap-2 rounded-lg border border-slate-200 pl-3 pr-2 focus-within:border-slate-400 sm:h-9">
            <Search className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
            <input
              value={searchInput}
              onChange={(e) => {
                const value = e.target.value;
                setSearchInput(value);
                applyLocalSearch(computeLocalSearch(value));
              }}
              aria-label="Cari nama, merek, kode, atau barcode"
              placeholder="Cari nama, merek, kode, atau barcode"
              className="w-full min-w-0 bg-transparent text-sm outline-none placeholder:text-slate-400"
            />
            {searchInput && (
              <button
                type="button"
                onClick={() => {
                  setSearchInput("");
                  applyLocalSearch(computeLocalSearch(""));
                  setSearchQuery("");
                }}
                aria-label="Hapus pencarian"
                title="Hapus pencarian"
                className="rounded-md p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
            <button
              type="button"
              aria-label="Scan barcode"
              onClick={() => {
                setScannerTarget("SEARCH");
                setIsScannerOpen(true);
              }}
              className="rounded-md p-1 text-slate-500 hover:bg-slate-100"
            >
              <ScanLine className="h-[18px] w-[18px]" />
            </button>
          </label>

          <div className="relative shrink-0">
            <button
              type="button"
              aria-expanded={isFilterOpen}
              aria-label="Filter"
              onClick={() => setIsFilterOpen((v) => !v)}
              className="flex h-10 items-center gap-1.5 rounded-lg border border-slate-200 px-3 text-sm text-slate-700 hover:bg-slate-50 sm:h-9"
            >
              <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
              <span className="hidden sm:inline">Filter</span>
              {selectedKategori ? (
                <span className="rounded-full bg-slate-900 px-1.5 text-xs text-white">1</span>
              ) : null}
            </button>
            <Popover open={isFilterOpen} onClose={() => setIsFilterOpen(false)} width="w-64">
              <div className="space-y-4 p-2.5">
                <div>
                  <label
                    htmlFor="kategori-filter"
                    className="mb-1.5 block text-xs text-slate-500"
                  >
                    Kategori
                  </label>
                  <Select
                    id="kategori-filter"
                    value={selectedKategori}
                    onChange={setSelectedKategori}
                    ariaLabel="Filter kategori produk"
                    options={[
                      { value: "", label: "Semua kategori" },
                      ...categories.map((c) => ({ value: c.id, label: c.nama })),
                    ]}
                  />
                </div>
                <div>
                  <p className="mb-1.5 text-xs text-slate-500">Tampilan</p>
                  <div className="flex gap-0.5 rounded-lg border border-slate-200 p-0.5 text-[13px]">
                    {(
                      [
                        ["grouped", "Dikelompokkan"],
                        ["flat", "Per varian"],
                      ] as const
                    ).map(([value, label]) => (
                      <button
                        key={value}
                        type="button"
                        onClick={() => setViewMode(value)}
                        className={`flex-1 rounded-md px-2 py-1.5 ${
                          viewMode === value
                            ? "bg-slate-100 font-medium text-slate-900"
                            : "text-slate-500"
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </Popover>
          </div>

          <button
            type="button"
            aria-label="Muat ulang"
            title="Muat ulang"
            onClick={() => fetchData()}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 sm:h-9 sm:w-9"
          >
            <RefreshCw className={`h-4 w-4 ${displayLoading ? "animate-spin" : ""}`} />
          </button>
        </div>

        <nav
          role="tablist"
          className="-mx-4 mt-3 flex gap-5 overflow-x-auto border-b border-slate-200 px-4 sm:mx-0 sm:gap-6 sm:px-0"
        >
          {TOOLBAR_TABS.map((tab) => {
            const active = filters.tab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setFilterStok(tab.id)}
                className={`-mb-px shrink-0 whitespace-nowrap border-b-2 py-3 text-sm transition-colors duration-200 sm:py-2.5 ${
                  active
                    ? "border-slate-900 font-medium text-slate-900"
                    : "border-transparent text-slate-500 hover:text-slate-900"
                }`}
              >
                {tab.id === "nonaktif" ? `${tab.label} (${archivedCount})` : tab.label}
              </button>
            );
          })}
        </nav>
      </div>

      <div data-scroll className="min-h-0 flex-1 overflow-y-auto">
        <div
          role="row"
          className="sticky top-0 z-10 hidden items-center gap-3 border-b border-slate-200 bg-white px-3 py-3 text-sm font-semibold text-slate-500 lg:grid lg:grid-cols-[9.5rem_9rem_minmax(0,1.6fr)_minmax(0,1fr)_6rem_11rem_8.5rem_2.5rem]"
        >
          <span role="columnheader" className="pl-6">
            Kode Barang
          </span>
          <span role="columnheader">Barcode</span>
          <span role="columnheader">Nama Barang</span>
          <span role="columnheader">Kategori</span>
          <span role="columnheader">Satuan</span>
          <span role="columnheader" className="text-right">
            Harga Jual
          </span>
          <span role="columnheader" className="text-right">
            Stok
          </span>
          <span role="columnheader" className="sr-only">
            Aksi
          </span>
        </div>
        <div className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-slate-200 bg-white px-1 py-2.5 text-sm font-semibold text-slate-500 lg:hidden">
          <span>
            Nama Barang · {viewMode === "flat" ? displayProducts.length : displayGroups.length}
          </span>
          <span>Harga Jual · Stok</span>
        </div>

        {displayLoading ? (
          <p className="border-t border-slate-100 py-10 text-center text-sm text-slate-400">
            Memuat produk…
          </p>
        ) : (
          (() => {
            const grid =
              "lg:grid-cols-[9.5rem_9rem_minmax(0,1.6fr)_minmax(0,1fr)_6rem_11rem_8.5rem_2.5rem]";

            const openRowMenu = (
              p: ProductItem,
              displaySku: string,
              e: React.MouseEvent<HTMLButtonElement>
            ) => {
              e.stopPropagation();
              const archived = filters.tab === "nonaktif";
              openActionMenu(p.id, e.currentTarget, {
                disabled: {
                  edit: !canEditPrice && !canPropose,
                  hapus: !canManageProduct,
                  duplikat: !canManageProduct,
                },
                onDetail: () => {
                  setDetailProduct({ product: p, idBarang: displaySku });
                },
                onEdit: () => {
                  if (canEditPrice) {
                    setDetailProduct(null);
                    setIsDrawerEditing(false);
                    setEditTarget({
                      type: p.groupId ? "variant" : "single",
                      product: p,
                      groupSku: p.sku || "",
                      groupName: p.group?.nama || "",
                    });
                  } else if (canPropose) {
                    setProposalMode("UBAH_HARGA");
                    setProposalTargetProduct(p);
                    setProposalInitialBarcode(null);
                    setProposalDrawerOpen(true);
                  }
                },
                onHapus: () => {
                  if (archived) setPermanentDeleteTarget(p);
                  else handleDelete(p);
                },
                onDuplikat: () => handleDuplicate(p),
              });
            };

            const renderRow = (
              p: ProductItem,
              idBarang: string,
              isVariantChild = false
            ) => {
              const stok = Number(p.stokCache);
              const min = Number(p.stokMinimum);
              const satuanEceran = p.satuanProduk.reduce(
                (prev, cur) =>
                  Number(cur.faktorKeDasar) <= Number(prev.faktorKeDasar) ? cur : prev,
                p.satuanProduk[0]
              );
              const harga = satuanEceran?.hargaJual || 0;
              const displaySku = isVariantChild ? idBarang : p.sku || idBarang;
              const displayBarcode = p.barcode || p.barcodes?.[0]?.code || "";
              const isHabis = stok <= 0;
              const isMenipis = stok > 0 && stok <= min;
              const stokCls = isHabis
                ? "text-red-600"
                : isMenipis
                ? "text-amber-700"
                : "text-slate-900";
              const priceLabel = harga > 0 ? formatRupiah(harga) : "Belum ada harga";
              const refill = p.isRefill ?? isRefillProduct(p.nama);
              const stokLabel = refill
                ? `Terisi: ${formatDecimal(stok)}`
                : formatDecimal(stok);

              return (
                <li key={p.id} className="border-t border-slate-100">
                  <div className={`hidden items-center gap-3 px-3 py-3.5 lg:grid ${grid}`}>
                    <span
                      className={`text-sm ${
                        isVariantChild ? "pl-6 text-slate-400" : "text-slate-600"
                      }`}
                    >
                      {displaySku}
                    </span>
                    <span className="truncate text-sm text-slate-600">
                      {displayBarcode || <span className="text-amber-700">Tanpa barcode</span>}
                    </span>
                    <span
                      className={`truncate text-base font-medium ${
                        isVariantChild ? "pl-6" : ""
                      }`}
                    >
                      {p.nama}
                    </span>
                    <span className="truncate text-sm text-slate-600">
                      {p.kategori?.nama || p.group?.kategori?.nama || "–"}
                    </span>
                    <span className="truncate text-sm text-slate-600">
                      {satuanEceran?.namaSatuan || p.satuanDasar || "Pcs"}
                    </span>
                    <span
                      className={`text-right text-base font-semibold ${
                        harga <= 0 ? "text-amber-700" : ""
                      }`}
                    >
                      {priceLabel}
                    </span>
                    <span className={`text-right text-sm font-medium ${stokCls}`}>
                      {stokLabel}
                    </span>
                    <button
                      type="button"
                      aria-label="Aksi"
                      aria-expanded={actionMenu?.id === p.id}
                      onClick={(e) => openRowMenu(p, displaySku, e)}
                      className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100"
                    >
                      <MoreVertical className="h-4 w-4" />
                    </button>
                  </div>

                  <div
                    className={`flex items-start gap-1 py-2.5 pr-1 lg:hidden ${
                      isVariantChild ? "pl-10" : "pl-1"
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <p className="text-sm">{p.nama}</p>
                      <p className="text-xs text-slate-500">
                        {displayBarcode || <span className="text-amber-700">Tanpa barcode</span>}
                      </p>
                    </div>
                    <div className="text-right">
                      <p
                        className={`text-sm font-medium ${
                          harga <= 0 ? "text-amber-700" : ""
                        }`}
                      >
                        {priceLabel}
                      </p>
                      <p className={`text-xs ${stokCls}`}>Stok {stokLabel}</p>
                    </div>
                    <button
                      type="button"
                      aria-label="Aksi"
                      onClick={(e) => openRowMenu(p, displaySku, e)}
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100"
                    >
                      <MoreVertical className="h-4 w-4" />
                    </button>
                  </div>
                </li>
              );
            };

            const renderGroup = (
              entry: Extract<GroupedDisplayItem<ProductItem>, { type: "group" }>,
              idx: number
            ) => {
              const isExpanded = Boolean(expandedGroupIds[entry.group.id]);
              const globalIdx = (currentPage - 1) * pageSize + idx + 1;
              const variantPrefixes = entry.variants.map((variant) => {
                const value = String(variant.sku || "");
                const match = /^(GRP-\d{3})-/.exec(value);
                if (match) return match[1];
                const dash = value.lastIndexOf("-");
                return dash > 0 ? value.slice(0, dash) : "";
              });
              const storedGroupCode =
                variantPrefixes.length > 0 &&
                variantPrefixes.every(
                  (prefix) =>
                    prefix && prefix.toLowerCase() === variantPrefixes[0].toLowerCase()
                )
                  ? variantPrefixes[0]
                  : "";
              const groupSku =
                storedGroupCode || `GRP-${String(globalIdx).padStart(3, "0")}`;
              const outOfStockCount = entry.variants.filter(
                (v) => Number(v.stokCache) <= 0
              ).length;
              const codes = entry.variants
                .map((v) => v.barcode || v.barcodes?.[0]?.code)
                .filter((c): c is string => Boolean(c));
              const prices = entry.variants
                .map(getBaseSellPrice)
                .filter((n) => n > 0);
              const priceLabel = prices.length
                ? formatNonZeroPriceRange(prices)
                : "Belum ada harga";
              const noPriceCount = entry.variants.filter(
                (v) => getBaseSellPrice(v) <= 0
              ).length;
              const satuanLabel = Array.from(
                new Set(
                  entry.variants.flatMap((v) =>
                    v.satuanProduk.length > 0
                      ? v.satuanProduk.map((s) => s.namaSatuan)
                      : [v.satuanDasar || "Pcs"]
                  )
                )
              ).join(", ");
              const stokCls = outOfStockCount > 0 ? "text-red-600" : "text-slate-900";
              const stokLabel =
                outOfStockCount > 0
                  ? `${outOfStockCount} varian habis`
                  : formatDecimal(entry.totalStok);
              const toggle = () =>
                setExpandedGroupIds((prev) => ({
                  ...prev,
                  [entry.group.id]: !prev[entry.group.id],
                }));

              const openGroupMenu = (e: React.MouseEvent<HTMLButtonElement>) => {
                e.stopPropagation();
                const menuId = `group-${entry.group.id}`;
                openActionMenu(menuId, e.currentTarget, {
                  disabled: {
                    edit: !canManageProduct,
                    hapus: !canManageProduct,
                    duplikat: !canManageProduct,
                  },
                  onDetail: () => {
                    if (entry.variants[0]) {
                      setDetailProduct({
                        product: entry.variants[0],
                        idBarang: groupSku,
                      });
                    }
                  },
                  onEdit: () => {
                    setDetailProduct(null);
                    setIsDrawerEditing(false);
                    setEditTarget({
                      type: "group",
                      group: {
                        id: entry.group.id,
                        nama: entry.group.nama,
                        brand: entry.group.brand,
                        kategoriId: entry.group.kategoriId,
                        variants: entry.variants.map((v) => ({
                          id: v.id,
                          sku: v.sku,
                          nama: v.nama,
                          variantName: v.variantName,
                          aktif: v.aktif,
                        })),
                      },
                      groupSku,
                    });
                    setExpandedGroupIds((prev) => ({
                      ...prev,
                      [entry.group.id]: true,
                    }));
                  },
                  onHapus: () => {
                    entry.variants.forEach((v) => handleDelete(v));
                  },
                  onDuplikat: () => {
                    entry.variants.forEach((v) => handleDuplicate(v));
                  },
                });
              };

              return (
                <li key={entry.group.id} className="border-t border-slate-100">
                  <div className={`hidden items-center gap-3 px-3 py-4 lg:grid ${grid}`}>
                    <button
                      type="button"
                      onClick={toggle}
                      aria-expanded={isExpanded}
                      className="flex items-center gap-2 text-left text-sm text-slate-600"
                    >
                      {isExpanded ? (
                        <ChevronDown className="h-4 w-4" />
                      ) : (
                        <ChevronRight className="h-4 w-4" />
                      )}
                      {groupSku}
                    </button>
                    <span className="text-sm text-slate-600">
                      {codes.length ? (
                        `${codes.length} barcode`
                      ) : (
                        <span className="text-amber-700">Tanpa barcode</span>
                      )}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-base font-medium">{entry.group.nama}</p>
                      <p className="text-xs text-slate-500">
                        {entry.variantCount} varian
                        {noPriceCount > 0 && (
                          <span className="text-amber-700"> · Harga belum lengkap</span>
                        )}
                      </p>
                    </div>
                    <span className="truncate text-sm text-slate-600">
                      {entry.group.kategori?.nama || entry.variants[0]?.kategori?.nama || "–"}
                    </span>
                    <span className="truncate text-sm text-slate-600">{satuanLabel}</span>
                    <span className="text-right text-base font-semibold">{priceLabel}</span>
                    <span className={`text-right text-sm font-medium ${stokCls}`}>
                      {stokLabel}
                    </span>
                    <button
                      type="button"
                      aria-label="Aksi grup"
                      aria-expanded={actionMenu?.id === `group-${entry.group.id}`}
                      onClick={openGroupMenu}
                      className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100"
                    >
                      <MoreVertical className="h-4 w-4" />
                    </button>
                  </div>

                  <div className="flex items-start gap-1 px-1 py-3 lg:hidden">
                    <button
                      type="button"
                      onClick={toggle}
                      aria-expanded={isExpanded}
                      aria-label={isExpanded ? "Tutup varian" : "Buka varian"}
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100"
                    >
                      {isExpanded ? (
                        <ChevronDown className="h-4 w-4" />
                      ) : (
                        <ChevronRight className="h-4 w-4" />
                      )}
                    </button>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium">{entry.group.nama}</p>
                      <p className="text-xs text-slate-500">
                        {entry.variantCount} varian
                        {noPriceCount > 0 && (
                          <span className="text-amber-700"> · Harga belum lengkap</span>
                        )}
                      </p>
                      <div className="mt-1.5 flex items-baseline justify-between gap-3">
                        <span className="text-sm font-medium">{priceLabel}</span>
                        <span className={`text-sm ${stokCls}`}>{stokLabel}</span>
                      </div>
                    </div>
                    <button
                      type="button"
                      aria-label="Aksi grup"
                      onClick={openGroupMenu}
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100"
                    >
                      <MoreVertical className="h-4 w-4" />
                    </button>
                  </div>

                  {isExpanded && (
                    <ul>
                      {entry.variants.map((v, vIdx) =>
                        renderRow(v, `${groupSku}-${vIdx + 1}`, true)
                      )}
                    </ul>
                  )}
                </li>
              );
            };

            if (viewMode === "flat") {
              if (!displayProducts.length) {
                return (
                  <p className="border-t border-slate-100 py-10 text-center text-sm text-slate-500">
                    Tidak ada produk yang cocok. Ubah kata kunci atau filter.
                  </p>
                );
              }
              return (
                <ul>
                  {displayProducts.map((p, idx) =>
                    renderRow(
                      p,
                      formatProductCode(
                        p.kategori?.nama,
                        (currentPage - 1) * pageSize + idx + 1
                      ),
                      false
                    )
                  )}
                </ul>
              );
            }

            if (!displayGroups.length) {
              return (
                <p className="border-t border-slate-100 py-10 text-center text-sm text-slate-500">
                  Tidak ada produk yang cocok. Ubah kata kunci atau filter.
                </p>
              );
            }

            return (
              <ul>
                {displayGroups.map((entry, idx) =>
                  entry.type === "standalone"
                    ? renderRow(
                        entry.product,
                        formatProductCode(
                          entry.product.kategori?.nama,
                          (currentPage - 1) * pageSize + idx + 1
                        ),
                        false
                      )
                    : renderGroup(entry, idx)
                )}
              </ul>
            );
          })()
        )}
      </div>

      {actionMenu &&
        createPortal(
          <div
            ref={actionMenuRef}
            role="menu"
            className="fixed z-50 w-44 rounded-xl border border-slate-200 bg-white shadow-lg p-1.5"
            style={{ top: actionMenu.top, right: actionMenu.right }}
            onClick={(e) => e.stopPropagation()}
          >
            {(
              [
                ["Detail", Eye, actionMenu.onDetail, false],
                ["Edit", Pencil, actionMenu.onEdit, actionMenu.disabled.edit],
                ["Duplikat", Copy, actionMenu.onDuplikat, actionMenu.disabled.duplikat],
              ] as const
            ).map(([label, Icon, onSelect, disabled]) => (
              <button
                key={label}
                type="button"
                role="menuitem"
                disabled={disabled}
                onClick={() => {
                  setActionMenu(null);
                  onSelect();
                }}
                className="w-full px-3 py-2 rounded-lg text-left text-sm font-medium text-slate-800 hover:bg-slate-100 disabled:opacity-40 flex items-center gap-2.5 transition-colors"
              >
                <Icon className="w-4 h-4 text-slate-500 shrink-0" />
                <span>{label}</span>
              </button>
            ))}
            <div className="my-1 border-t border-slate-200" />
            <button
              type="button"
              role="menuitem"
              disabled={actionMenu.disabled.hapus}
              onClick={() => {
                const fn = actionMenu.onHapus;
                setActionMenu(null);
                fn();
              }}
              className="w-full px-3 py-2 rounded-lg text-left text-sm font-medium text-red-600 hover:bg-red-50 disabled:opacity-40 flex items-center gap-2.5 transition-colors"
            >
              <Trash2 className="w-4 h-4 shrink-0" />
              <span>Hapus</span>
            </button>
          </div>,
          document.body
        )}

      {displayTotalRows > 0 &&
        (() => {
          const totalPages = Math.max(1, Math.ceil(displayTotalRows / pageSize));
          const startItem = (currentPage - 1) * pageSize + 1;
          const endItem = Math.min(currentPage * pageSize, displayTotalRows);
          return (
            <footer className="flex shrink-0 items-center justify-between gap-3 border-t border-slate-200 pt-3 text-sm text-slate-500">
              <p className="min-w-0 truncate text-sm">
                <span className="sm:hidden">
                  {startItem}–{endItem} dari {displayTotalRows}
                </span>
                <span className="hidden sm:inline">
                  Menampilkan {startItem}–{endItem} dari{" "}
                  {displayTotalRows.toLocaleString("id-ID")} produk · {pageSize} / halaman
                </span>
              </p>
              <div className="flex shrink-0 items-center gap-2 sm:gap-3">
                <button
                  type="button"
                  aria-label="Halaman sebelumnya"
                  disabled={currentPage <= 1}
                  onClick={() => setCurrentPage(currentPage - 1)}
                  className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-900 disabled:opacity-30"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <label
                  htmlFor="halaman-input"
                  className="hidden text-slate-500 min-[400px]:inline"
                >
                  Halaman
                </label>
                <input
                  id="halaman-input"
                  type="number"
                  aria-label="Halaman"
                  min={1}
                  max={totalPages}
                  value={currentPage}
                  onChange={(e) => {
                    const n = parseInt(e.target.value, 10);
                    if (!Number.isNaN(n) && n >= 1 && n <= totalPages) {
                      setCurrentPage(n);
                    }
                  }}
                  className="h-8 w-10 rounded-none border-0 border-b border-slate-300 bg-transparent p-0 text-center text-sm text-slate-900 [appearance:textfield] hover:border-slate-500 focus:border-slate-900 focus:outline-none [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
                />
                <span className="text-slate-500">/ {totalPages}</span>
                <button
                  type="button"
                  aria-label="Halaman berikutnya"
                  disabled={currentPage >= totalPages}
                  onClick={() => setCurrentPage(currentPage + 1)}
                  className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-900 disabled:opacity-30"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </footer>
          );
        })()}

      {isModalOpen && !editingProductId && (
        <ProductCreateForm
          ref={createFormRef}
          categories={categories}
          showCost={costMeta.showCost}
          submitting={submitting}
          initialBarcode={barcode}
          onCancel={() => setIsModalOpen(false)}
          onSubmit={handleCreateSubmit}
          onRequestScan={(target, index) => {
            setScannerTarget(target === "VARIANT" ? "VARIANT_ROW" : target);
            setVariantScanIdx(target === "VARIANT" ? index ?? null : null);
            setIsScannerOpen(true);
          }}
        />
      )}

      {isModalOpen && editingProductId && (
        <div
          className="fixed inset-0 z-50 overflow-hidden bg-black/40 backdrop-blur-xs flex justify-end drawer-backdrop"
          onClick={() => setIsModalOpen(false)}
        >
          <div
            className="w-full max-w-md h-full bg-white text-slate-900 shadow-xl flex flex-col border-l border-slate-100 select-text drawer-panel transition-all"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between px-6 py-5 border-b border-slate-100 shrink-0">
              <div className="pr-3 flex-1 min-w-0">
                <span className="text-caption font-mono text-slate-400 tracking-wider">
                  EDIT PRODUK
                </span>
                <h3 className="text-title font-bold text-slate-900 mt-0.5 leading-snug truncate">
                  {nama.trim() || "Edit Produk"}
                </h3>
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

            <form
              onSubmit={handleSubmit}
              className="flex-1 overflow-y-auto px-6 py-5 space-y-5 text-body"
            >
              {renderStructuredProductFormFields({
                mode: "EDIT",
                onCancel: () => setIsModalOpen(false),
                isSubmitting: submitting,
              })}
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
            createFormRef.current?.setVariantBarcode(variantScanIdx, finalCode);
            setVariantScanIdx(null);
            setIsScannerOpen(false);
          } else if (scannerTarget === "FORM") {
            createFormRef.current?.setBarcode(cleanCode);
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

      {editTarget && (
        <ProductEditForm
          target={editTarget}
          categories={categories}
          onClose={() => setEditTarget(null)}
          onSaved={(message) => {
            setSaveToast(message);
            fetchData();
          }}
        />
      )}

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
    </section>
  );
}

function ProdukContent() {
  return (
    <div className="flex w-full flex-1 flex-col select-none min-h-0">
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
