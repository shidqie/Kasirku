"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { detectBrandFromName } from "@/lib/brand-detector";
import { Modal, Button } from "@/components/ui";

const UNITS = [
  "Pcs",
  "Sachet",
  "Batang",
  "Bungkus",
  "Renceng",
  "Pack",
  "Dus",
  "Karton",
  "Kg",
  "Liter",
  "Botol",
  "Tablet",
  "Strip",
  "Tabung",
  "Karung",
  "Galon",
] as const;

const inputCls =
  "w-full border-0 border-b border-[#ececee] bg-transparent px-0 py-2.5 text-[14px] leading-6 text-[#18181b] placeholder:text-[#8a8a92] focus:border-[#18181b] focus:outline-none";
const selectCls = `${inputCls} cursor-pointer`;
const labelCls = "mb-1.5 block text-[13px] font-medium text-[#18181b]";
const hintCls = "mt-1.5 text-[12px] leading-[1.45] text-[#8a8a92]";
const sectionCls = "mt-7 border-t border-[#ececee] pt-7";
const sectionTitleCls = "m-0 text-[18px] font-semibold tracking-[-0.01em] text-[#18181b]";
const sectionSubCls = "mb-5 mt-1 text-[13px] text-[#8a8a92]";
const grid2Cls = "grid gap-5 min-[560px]:grid-cols-2";
const redTextCls = "text-[#c8102e]";

const fmt = (n: string | number) =>
  String(n || "")
    .replace(/\D/g, "")
    .replace(/\B(?=(\d{3})+(?!\d))/g, ".");

function moneyValue(value: number) {
  return value ? fmt(value) : "";
}

function digits(value: string) {
  return value.replace(/\D/g, "");
}

type EditType = "group" | "single" | "variant";

export interface EditProductLike {
  id: string;
  sku?: string | null;
  nama: string;
  barcode?: string | null;
  kategori?: { id: string; nama: string } | null;
  groupId?: string | null;
  variantName?: string | null;
  group?: { id: string; nama: string } | null;
  satuanDasar: string;
  stokCache: string | number;
  aktif?: boolean;
  satuanProduk: {
    id: string;
    namaSatuan: string;
    faktorKeDasar: string | number;
    hargaJual: number;
    hargaBeli?: number;
    isDefault?: boolean;
    isDefaultBeli?: boolean;
  }[];
}

export interface EditGroupVariant {
  id: string;
  sku?: string | null;
  nama: string;
  variantName?: string | null;
  aktif?: boolean;
}

export interface EditGroupLike {
  id: string;
  nama: string;
  brand?: string | null;
  kategoriId?: string | null;
  variants: EditGroupVariant[];
}

export interface ProductEditTarget {
  type: EditType;
  product?: EditProductLike;
  group?: EditGroupLike;
  groupSku: string;
  groupName?: string;
}

interface CategoryOption {
  id: string;
  nama: string;
}

interface Props {
  target: ProductEditTarget;
  categories: CategoryOption[];
  onClose: () => void;
  onSaved: (message: string) => void;
}

function baseUnitOf(product: EditProductLike) {
  return (
    product.satuanProduk.find((unit) => unit.isDefault) ||
    [...product.satuanProduk].sort(
      (a, b) => Number(a.faktorKeDasar) - Number(b.faktorKeDasar)
    )[0]
  );
}

function packUnitOf(product: EditProductLike) {
  if (product.satuanProduk.length <= 1) return undefined;
  return [...product.satuanProduk].sort(
    (a, b) => Number(b.faktorKeDasar) - Number(a.faktorKeDasar)
  )[0];
}

function variantSuffix(variant: EditGroupVariant, index: number) {
  const match = /-(\d+)$/.exec(String(variant.sku || ""));
  return match ? match[1] : String(index + 1);
}

function withCurrent(options: readonly string[], current?: string | null) {
  const value = (current || "").trim();
  if (!value) return [...options];
  const exists = options.some((option) => option.toLowerCase() === value.toLowerCase());
  return exists ? [...options] : [...options, value];
}

function buildFullName(groupName: string, variantName?: string | null) {
  const g = groupName.trim();
  const v = (variantName || "").trim();
  if (!g) return v;
  if (!v) return g;
  if (v.toLowerCase().startsWith(g.toLowerCase())) return v;
  return `${g} ${v}`;
}

export function ProductEditForm({ target, categories, onClose, onSaved }: Props) {
  const isGroup = target.type === "group";
  const isVariant = target.type === "variant";
  const product = target.product;
  const group = target.group;

  const base = product ? baseUnitOf(product) : undefined;
  const pack = product ? packUnitOf(product) : undefined;

  const [nama, setNama] = useState(isGroup ? group?.nama || "" : product?.nama || "");
  const [kategoriId, setKategoriId] = useState(
    isGroup ? group?.kategoriId || "" : product?.kategori?.id || ""
  );
  const [barcode, setBarcode] = useState(digits(product?.barcode || ""));

  useEffect(() => {
    setBarcode(digits(product?.barcode || ""));
  }, [product?.id, product?.barcode]);
  const [sku, setSku] = useState(
    (isGroup ? target.groupSku : product?.sku) || ""
  );
  const [aktif, setAktif] = useState(
    isGroup
      ? (group?.variants || []).every((variant) => variant.aktif !== false)
      : product?.aktif !== false
  );
  const [satuanEceran, setSatuanEceran] = useState(
    base?.namaSatuan || product?.satuanDasar || "Pcs"
  );
  const [packName, setPackName] = useState(pack?.namaSatuan || "");
  const [packIsi, setPackIsi] = useState(
    pack ? Math.max(1, Number(pack.faktorKeDasar) || 1) : 0
  );
  const [hargaEceran, setHargaEceran] = useState(Number(base?.hargaJual) || 0);
  const [hargaKemasan, setHargaKemasan] = useState(Number(pack?.hargaJual) || 0);
  const [stok, setStok] = useState(Number(product?.stokCache) || 0);
  const [noEcer, setNoEcer] = useState(
    (Number(base?.hargaJual) || 0) <= 0 && (Number(pack?.hargaJual) || 0) > 0
  );

  const [currentGroupSku, setCurrentGroupSku] = useState(target.groupSku);
  const [groupVariants, setGroupVariants] = useState<EditGroupVariant[]>(
    group?.variants || []
  );
  const [knownSkus, setKnownSkus] = useState<Set<string>>(() => new Set());
  const [knownBarcodes, setKnownBarcodes] = useState<Set<string>>(() => new Set());
  const [toast, setToast] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [barcodeConflict, setBarcodeConflict] = useState<{
    barcode: string;
    owner: { id: string; sku: string; nama: string };
  } | null>(null);
  const [transferring, setTransferring] = useState(false);
  const [knownBarcodeOwners, setKnownBarcodeOwners] = useState<
    Map<string, { id: string; sku: string; nama: string }>
  >(() => new Map());

  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const nameRef = useRef<HTMLInputElement | null>(null);
  const skuRef = useRef<HTMLInputElement | null>(null);

  const excludedIds = useMemo(() => {
    const ids = new Set<string>();
    if (product?.id) ids.add(product.id);
    for (const variant of group?.variants || []) ids.add(variant.id);
    return ids;
  }, [product?.id, group?.variants]);

  const showToast = (message: string) => {
    setToast(message);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 2200);
  };

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previousOverflow;
      if (toastTimer.current) clearTimeout(toastTimer.current);
    };
  }, []);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  useEffect(() => {
    let alive = true;
    fetch("/api/products?includeInactive=true")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!alive) return;
        const skus = new Set<string>();
        const barcodes = new Set<string>();
        const owners = new Map<string, { id: string; sku: string; nama: string }>();
        const entries: any[] = Array.isArray(data?.products) ? data.products : [];
        for (const entry of entries) {
          if (!entry || excludedIds.has(String(entry.id))) continue;
          const ownerInfo = {
            id: String(entry.id),
            sku: String(entry.sku || ""),
            nama: String(entry.nama || ""),
          };
          const entrySku = String(entry.sku || "").trim();
          if (entrySku) skus.add(entrySku);
          const primary = String(entry.barcode || "").trim();
          if (primary) {
            barcodes.add(primary);
            owners.set(primary, ownerInfo);
          }
          for (const item of Array.isArray(entry.barcodes) ? entry.barcodes : []) {
            const code = String(item?.code || "").trim();
            if (code) {
              barcodes.add(code);
              owners.set(code, ownerInfo);
            }
          }
        }
        setKnownSkus(skus);
        setKnownBarcodes(barcodes);
        setKnownBarcodeOwners(owners);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [excludedIds]);

  const unitOptions = useMemo(() => withCurrent(UNITS, satuanEceran), [satuanEceran]);
  const packOptions = useMemo(() => withCurrent(UNITS, packName), [packName]);

  const clean = (value: string) => value.replace(/[<>]/g, "").trim();
  const cleanSku = (value: string) => value.replace(/[<>"'\s]/g, "");

  const handleMoneyInput = (
    event: React.ChangeEvent<HTMLInputElement>,
    setter: (value: number) => void
  ) => {
    const el = event.target;
    const raw = el.value;
    const caret = el.selectionStart ?? raw.length;
    const digitsBeforeCaret = raw.slice(0, caret).replace(/\D/g, "").length;
    const cleaned = raw.replace(/\D/g, "").replace(/^0+(?=\d)/, "");
    setter(cleaned ? Number(cleaned) : 0);
    const formatted = fmt(cleaned);
    requestAnimationFrame(() => {
      let position = 0;
      let seen = 0;
      while (position < formatted.length && seen < digitsBeforeCaret) {
        if (/\d/.test(formatted[position])) seen += 1;
        position += 1;
      }
      try {
        el.setSelectionRange(position, position);
      } catch {
        /* input tidak mendukung selectionRange */
      }
    });
  };

  const saveGroup = async () => {
    if (!group) return;
    const nextName = clean(nama);
    const nextSku = cleanSku(sku);
    const skuChanged = nextSku !== currentGroupSku;
    const generatedSkus = groupVariants.map(
      (variant, index) => `${nextSku}-${variantSuffix(variant, index)}`
    );
    if (generatedSkus.some((value) => knownSkus.has(value))) {
      showToast(`SKU ${nextSku} sudah dipakai`);
      skuRef.current?.focus();
      return;
    }

    const groupRes = await fetch(`/api/product-groups/${group.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        nama: nextName,
        brand: detectBrandFromName(nextName, group.brand) || group.brand || null,
        kategoriId: kategoriId || null,
      }),
    });
    const groupData = await groupRes.json();
    if (!groupRes.ok) throw new Error(groupData.error || "Gagal menyimpan grup produk");

    const nextVariants: EditGroupVariant[] = [];
    for (let index = 0; index < groupVariants.length; index += 1) {
      const variant = groupVariants[index];
      const nextVariantSku = skuChanged
        ? `${nextSku}-${variantSuffix(variant, index)}`
        : variant.sku || "";
      const nextAktif = aktif;
      const patch: Record<string, unknown> = {
        nama: buildFullName(nextName, variant.variantName),
        kategoriId: kategoriId || null,
      };
      if (skuChanged) patch.sku = nextVariantSku;
      if ((variant.aktif !== false) !== nextAktif) patch.aktif = nextAktif;

      const res = await fetch(`/api/products/${variant.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Gagal menyimpan varian grup");
      }
      nextVariants.push({
        ...variant,
        sku: nextVariantSku,
        nama: buildFullName(nextName, variant.variantName),
        aktif: nextAktif,
      });
    }

    setNama(nextName);
    setSku(nextSku);
    setCurrentGroupSku(nextSku);
    setGroupVariants(nextVariants);
    onSaved("Perubahan disimpan");
    if (!skuChanged) onClose();
  };

  const saveProduct = async () => {
    if (!product) return;
    const nextName = clean(nama);
    const nextSku = cleanSku(sku);
    const nextBarcode = clean(barcode);
    const nextPackName = clean(packName);

    if (knownSkus.has(nextSku)) {
      showToast(`SKU ${nextSku} sudah dipakai`);
      skuRef.current?.focus();
      return;
    }
    if (nextBarcode) {
      if (!/^\d{6,14}$/.test(nextBarcode)) {
        showToast("Barcode harus 6–14 angka");
        return;
      }
      if (knownBarcodes.has(nextBarcode)) {
        const owner = knownBarcodeOwners.get(nextBarcode);
        if (owner) {
          setBarcodeConflict({ barcode: nextBarcode, owner });
          return;
        }
        showToast(`Barcode ${nextBarcode} sudah dipakai`);
        return;
      }
    }
    if (nextPackName && packIsi < 1) {
      showToast("Isi kemasan minimal 1");
      return;
    }

    const extras = product.satuanProduk
      .filter((unit) => unit.id !== base?.id && unit.id !== pack?.id)
      .map((unit) => ({
        id: unit.id,
        namaSatuan: unit.namaSatuan,
        faktorKeDasar: Number(unit.faktorKeDasar) || 1,
        hargaJual: Number(unit.hargaJual) || 0,
        ...(typeof unit.hargaBeli === "number" ? { hargaBeli: unit.hargaBeli } : {}),
        isDefault: false,
        isDefaultBeli: false,
      }));

    const nextUnits = [
      {
        ...(base?.id ? { id: base.id } : {}),
        namaSatuan: satuanEceran || product.satuanDasar || "Pcs",
        faktorKeDasar: 1,
        hargaJual: noEcer ? 0 : hargaEceran,
        ...(typeof base?.hargaBeli === "number" ? { hargaBeli: base.hargaBeli } : {}),
        isDefault: true,
        isDefaultBeli: !nextPackName && Boolean(base?.isDefaultBeli),
      },
      ...(nextPackName
        ? [
            {
              ...(pack?.id ? { id: pack.id } : {}),
              namaSatuan: nextPackName,
              faktorKeDasar: Math.max(1, packIsi),
              hargaJual: hargaKemasan,
              ...(typeof pack?.hargaBeli === "number" ? { hargaBeli: pack.hargaBeli } : {}),
              isDefault: false,
              isDefaultBeli: true,
            },
          ]
        : []),
      ...extras,
    ];

    const payload: Record<string, unknown> = {
      nama: nextName,
      barcode: nextBarcode || null,
      sku: nextSku,
      satuanDasar: (satuanEceran || product.satuanDasar || "Pcs").toLowerCase(),
      satuanList: nextUnits,
    };
    if (!isVariant) {
      payload.kategoriId = kategoriId || null;
      payload.aktif = aktif;
    }

    const res = await fetch(`/api/products/${product.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "Gagal menyimpan produk");

    const previousStock = Number(product.stokCache) || 0;
    if (Number(stok) !== previousStock) {
      const stockRes = await fetch("/api/stock/adjustments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          produkId: product.id,
          qtyDasar: Number(stok) - previousStock,
          catatan: "Perubahan stok dari Edit Produk",
        }),
      });
      const stockData = await stockRes.json();
      if (!stockRes.ok) {
        throw new Error(stockData.error || "Produk tersimpan, tetapi stok gagal diperbarui");
      }
    }

    onSaved("Perubahan disimpan");
    onClose();
  };

  const submit = async () => {
    if (submitting) return;
    const nextName = clean(nama);
    const nextSku = cleanSku(sku);

    if (!nextName) {
      showToast("Nama wajib diisi");
      nameRef.current?.focus();
      return;
    }
    if (!nextSku) {
      showToast("SKU wajib diisi");
      skuRef.current?.focus();
      return;
    }

    setSubmitting(true);
    try {
      if (isGroup) {
        await saveGroup();
      } else {
        await saveProduct();
      }
    } catch (error: any) {
      showToast(error?.message || "Gagal menyimpan perubahan");
    } finally {
      setSubmitting(false);
    }
  };

  const subtitle = isGroup
    ? `${group?.nama || ""}. Yang bertanda `
    : isVariant
    ? `${product?.nama || ""} · ${target.groupName || product?.group?.nama || ""}. Yang bertanda `
    : `${product?.nama || ""}. Yang bertanda `;

  return (
    <div
      className="create-product-form fixed inset-0 z-[60] overflow-y-auto bg-white text-[#18181b]"
      role="dialog"
      aria-modal="true"
      aria-label={isGroup ? "Edit Grup Produk" : isVariant ? "Edit Varian" : "Edit Produk"}
    >
      {toast && (
        <div className="fixed left-1/2 top-3.5 z-[80] -translate-x-1/2 rounded-lg bg-[#18181b] px-[18px] py-2.5 text-[14px] font-medium text-white">
          {toast}
        </div>
      )}

      <div className="mx-auto max-w-[560px] px-5 pb-28 pt-7">
        <h1 className="m-0 text-[22px] font-semibold tracking-[-0.02em]">
          {isGroup ? "Edit Grup Produk" : isVariant ? "Edit Varian" : "Edit Produk"}
        </h1>
        <p className="mb-6 mt-1 text-[14px] text-[#8a8a92]">
          {subtitle}
          <span className={redTextCls}>*</span> wajib diisi.
        </p>

        <section>
          <h2 className={sectionTitleCls}>{isGroup ? "Informasi Grup" : "Informasi Produk"}</h2>
          <p className={sectionSubCls}>Data dasar yang tampil di kasir dan struk belanja.</p>

          <div className="mb-5 last:mb-0">
            <label htmlFor="edit-nama" className={labelCls}>
              {isGroup ? "Nama Induk / Merek" : "Nama Produk"}{" "}
              <span className={redTextCls}>*</span>
            </label>
            <input
              id="edit-nama"
              ref={nameRef}
              value={nama}
              autoFocus
              onChange={(event) => setNama(event.target.value.replace(/[<>]/g, ""))}
              placeholder={isGroup ? "Contoh: Cimory" : "Contoh: Indomie Goreng Original 85g"}
              className={inputCls}
            />
          </div>

          {!isVariant && (
            <div className="mb-5">
              <label htmlFor="edit-kategori" className={labelCls}>
                Kategori Produk
              </label>
              <select
                id="edit-kategori"
                value={kategoriId}
                onChange={(event) => setKategoriId(event.target.value)}
                className={selectCls}
              >
                <option value="">Pilih kategori</option>
                {categories.map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.nama}
                  </option>
                ))}
              </select>
            </div>
          )}

          {!isGroup && (
            <div className="mb-5">
              <label htmlFor="edit-barcode" className={labelCls}>
                Barcode Produk
              </label>
              <input
                id="edit-barcode"
                value={barcode}
                inputMode="numeric"
                onChange={(event) => setBarcode(digits(event.target.value))}
                placeholder="Ketik / scan barcode"
                className={inputCls}
              />
              <p className={hintCls}>
                Opsional. 6–14 angka dan tidak boleh sama dengan produk lain.
              </p>
            </div>
          )}

          <div className="mb-5">
            <label htmlFor="edit-sku" className={labelCls}>
              Kode Produk (SKU) <span className={redTextCls}>*</span>
            </label>
            <input
              id="edit-sku"
              ref={skuRef}
              value={sku}
              onChange={(event) => setSku(cleanSku(event.target.value))}
              className={inputCls}
            />
            <p className={hintCls}>
              {isGroup
                ? "Harus unik. SKU varian tidak ikut berubah."
                : "Harus unik."}
            </p>
          </div>

          {!isVariant && (
            <div className="mb-5">
              <span className={labelCls}>Status Produk</span>
              <button
                type="button"
                role="switch"
                aria-checked={aktif}
                onClick={() => setAktif((value) => !value)}
                className="flex w-full items-center gap-2.5 py-2.5 cursor-pointer"
              >
                <span
                  className={`relative h-5 w-[34px] shrink-0 rounded-full transition-colors ${
                    aktif ? "bg-[#18181b]" : "bg-[#ececee]"
                  }`}
                >
                  <span
                    className={`absolute top-[3px] h-[14px] w-[14px] rounded-full bg-white transition-all ${
                      aktif ? "left-[17px]" : "left-[3px]"
                    }`}
                  />
                </span>
                <span className="text-left text-[14px]">
                  {aktif ? "Aktif & tampil di kasir" : "Nonaktif (disembunyikan dari kasir)"}
                </span>
              </button>
            </div>
          )}
        </section>

        {isGroup ? (
          <section className={sectionCls}>
            <h2 className={sectionTitleCls}>Varian</h2>
            <p className={sectionSubCls}>
              {groupVariants.length} varian. Ubah data tiap varian lewat menu ⋮ → Edit pada
              barisnya.
            </p>
            <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,2fr)] gap-x-5 gap-y-2 text-[13px]">
              {groupVariants.map((variant) => (
                <React.Fragment key={variant.id}>
                  <span className="truncate font-mono text-[#8a8a92]">
                    {variant.sku || "-"}
                  </span>
                  <span className="break-words font-semibold">{variant.nama}</span>
                </React.Fragment>
              ))}
            </div>
          </section>
        ) : (
          <>
            <section className={sectionCls}>
              <h2 className={sectionTitleCls}>Satuan &amp; Kemasan</h2>
              <p className={sectionSubCls}>
                Satuan eceran dan kemasan (mis. renceng, bungkus, dus).
              </p>

              <div className={`${grid2Cls} mb-5`}>
                <div>
                  <label htmlFor="edit-satuan-eceran" className={labelCls}>
                    Satuan Eceran
                  </label>
                  <select
                    id="edit-satuan-eceran"
                    value={satuanEceran}
                    onChange={(event) => setSatuanEceran(event.target.value)}
                    className={selectCls}
                  >
                    {unitOptions.map((unit) => (
                      <option key={unit}>{unit}</option>
                    ))}
                  </select>
                </div>
                <div />
              </div>

              <div className={`${grid2Cls} mb-5`}>
                <div>
                  <label htmlFor="edit-pack-name" className={labelCls}>
                    Nama Kemasan
                  </label>
                  <select
                    id="edit-pack-name"
                    value={packName}
                    onChange={(event) => {
                      const value = event.target.value;
                      setPackName(value);
                      if (!value) setPackIsi(0);
                      else if (packIsi < 1) setPackIsi(1);
                    }}
                    className={selectCls}
                  >
                    <option value="">Tanpa kemasan</option>
                    {packOptions.map((unit) => (
                      <option key={unit}>{unit}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="edit-pack-isi" className={labelCls}>
                    Isi per Kemasan
                  </label>
                  <input
                    id="edit-pack-isi"
                    value={packIsi ? String(packIsi) : ""}
                    inputMode="numeric"
                    placeholder="0"
                    onChange={(event) =>
                      setPackIsi(Number(digits(event.target.value)) || 0)
                    }
                    className={inputCls}
                  />
                </div>
              </div>
            </section>

            <section className={sectionCls}>
              <h2 className={sectionTitleCls}>Pengaturan Harga</h2>
              <p className={sectionSubCls}>Harga jual untuk satuan eceran dan kemasan.</p>

              <div className={`${grid2Cls} mb-5`}>
                <div>
                  <label htmlFor="edit-harga-eceran" className={labelCls}>
                    Harga Eceran
                  </label>
                  <div className="flex items-center border-b border-[#ececee] focus-within:border-[#18181b]">
                    <span className="pr-1.5 text-[12px] text-[#8a8a92]">Rp</span>
                    <input
                      id="edit-harga-eceran"
                      inputMode="numeric"
                      placeholder="0"
                      disabled={noEcer}
                      value={moneyValue(hargaEceran)}
                      onChange={(event) => handleMoneyInput(event, setHargaEceran)}
                      className="w-full border-0 bg-transparent py-2.5 text-[14px] focus:outline-none disabled:text-[#8a8a92]"
                    />
                  </div>
                </div>
                <div>
                  <label htmlFor="edit-harga-kemasan" className={labelCls}>
                    Harga Kemasan
                  </label>
                  <div className="flex items-center border-b border-[#ececee] focus-within:border-[#18181b]">
                    <span className="pr-1.5 text-[12px] text-[#8a8a92]">Rp</span>
                    <input
                      id="edit-harga-kemasan"
                      inputMode="numeric"
                      placeholder="0"
                      value={moneyValue(hargaKemasan)}
                      onChange={(event) => handleMoneyInput(event, setHargaKemasan)}
                      className="w-full border-0 bg-transparent py-2.5 text-[14px] focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              {!isVariant && (
                <div className="mb-5">
                  <span className={labelCls}>Penjualan</span>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={noEcer}
                    onClick={() =>
                      setNoEcer((value) => {
                        const next = !value;
                        if (next) setHargaEceran(0);
                        return next;
                      })
                    }
                    className="flex w-full items-center gap-2.5 py-2.5 cursor-pointer"
                  >
                    <span
                      className={`relative h-5 w-[34px] shrink-0 rounded-full transition-colors ${
                        noEcer ? "bg-[#18181b]" : "bg-[#ececee]"
                      }`}
                    >
                      <span
                        className={`absolute top-[3px] h-[14px] w-[14px] rounded-full bg-white transition-all ${
                          noEcer ? "left-[17px]" : "left-[3px]"
                        }`}
                      />
                    </span>
                    <span className="text-left text-[14px]">Tidak dijual eceran</span>
                  </button>
                </div>
              )}

              <p className="text-[12px] leading-[1.45] text-[#8a8a92]">
                Harga boleh dikosongkan. Produk muncul di filter “Tanpa harga” sampai harga
                diisi.
              </p>
            </section>

            <section className={sectionCls}>
              <h2 className={sectionTitleCls}>Pengaturan Stok</h2>
              <p className={sectionSubCls}>Stok dihitung dalam satuan eceran.</p>
              <div className="mb-5">
                <label htmlFor="edit-stok" className={labelCls}>
                  Jumlah Stok
                </label>
                <input
                  id="edit-stok"
                  value={stok ? String(stok) : ""}
                  inputMode="numeric"
                  placeholder="0"
                  onChange={(event) => setStok(Number(digits(event.target.value)) || 0)}
                  className={inputCls}
                />
              </div>
            </section>
          </>
        )}
      </div>

      <div className="fixed inset-x-0 bottom-0 border-t border-[#ececee] bg-white px-[18px] py-3">
        <div className="mx-auto flex max-w-[560px] items-center justify-between gap-2.5">
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="rounded-lg border-0 bg-transparent px-[18px] py-[11px] text-[14px] font-medium text-[#8a8a92] cursor-pointer disabled:opacity-50"
          >
            Batal
          </button>
          <button
            type="button"
            onClick={submit}
            disabled={submitting}
            className="rounded-lg bg-[#c8102e] px-6 py-[11px] text-[14px] font-medium text-white cursor-pointer disabled:opacity-60"
          >
            {submitting ? "Menyimpan..." : "Simpan Perubahan"}
          </button>
        </div>
      </div>

      {/* Dialog Pindahkan Barcode saat bentrok */}
      <Modal
        open={Boolean(barcodeConflict)}
        onClose={() => {
          if (!transferring) setBarcodeConflict(null);
        }}
        title="Barcode Sudah Dipakai"
        description={
          barcodeConflict
            ? `Barcode ini dipakai oleh ${
                barcodeConflict.owner.sku ? `${barcodeConflict.owner.sku} - ` : ""
              }${barcodeConflict.owner.nama}`
            : undefined
        }
        footer={
          <>
            <Button
              variant="secondary"
              disabled={transferring}
              onClick={() => setBarcodeConflict(null)}
            >
              Batal
            </Button>
            <Button
              variant="primary"
              loading={transferring}
              disabled={transferring}
              onClick={async () => {
                if (!barcodeConflict || !product || transferring) return;
                setTransferring(true);
                try {
                  const res = await fetch(`/api/products/${product.id}/barcode`, {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                      barcode: barcodeConflict.barcode,
                      transfer: true,
                    }),
                  });
                  const data = await res.json().catch(() => ({}));
                  if (!res.ok) {
                    throw new Error(data?.error || "Gagal memindahkan barcode");
                  }
                  // Hapus dari daftar bentrok lokal agar bisa langsung simpan perubahan
                  setKnownBarcodes((prev) => {
                    const next = new Set(prev);
                    next.delete(barcodeConflict.barcode);
                    return next;
                  });
                  setKnownBarcodeOwners((prev) => {
                    const next = new Map(prev);
                    next.delete(barcodeConflict.barcode);
                    return next;
                  });
                  const oldName = barcodeConflict.owner.nama;
                  setBarcodeConflict(null);
                  showToast(`Barcode dipindahkan dari "${oldName}" ke "${product.nama}"`);
                } catch (err: any) {
                  showToast(err?.message || "Gagal memindahkan barcode");
                } finally {
                  setTransferring(false);
                }
              }}
            >
              Pindahkan ke barang ini
            </Button>
          </>
        }
      >
        <p className="text-sm text-slate-600 dark:text-zinc-300">
          Jika Anda melanjutkan, barcode pada barang lama akan dikosongkan dan langsung dipasang ke{" "}
          <span className="font-semibold text-slate-900 dark:text-zinc-100">
            {product?.nama}
          </span>
          .
        </p>
      </Modal>
    </div>
  );
}

export default ProductEditForm;
