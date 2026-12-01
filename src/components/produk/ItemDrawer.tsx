"use client";

import React, { useEffect, useMemo, useState } from "react";
import { Pencil, Check } from "lucide-react";
import {
  Drawer,
  Button,
  Input,
  CurrencyInput,
  Select,
  Switch,
  Badge,
  Modal,
  useToast,
} from "@/components/ui";
import { PRODUCT_SECTIONS } from "@/lib/product-fields";
import { formatRupiah, formatDecimal } from "@/lib/formatters";

export type ItemDrawerMode = "view" | "edit" | "create";

export interface ItemDrawerProduct {
  id: string;
  sku?: string | null;
  nama: string;
  brand?: string | null;
  variantName?: string | null;
  group?: { id: string; nama: string } | null;
  kategori?: { id: string; nama: string } | null;
  barcode?: string | null;
  satuanDasar: string;
  stokMinimum: number | string;
  stokCache: number | string;
  aktif?: boolean;
  satuanProduk: {
    id?: string;
    namaSatuan: string;
    faktorKeDasar: number | string;
    hargaJual: number;
    hargaBeli: number;
    isDefault?: boolean;
  }[];
}

export interface ItemDrawerProps {
  open: boolean;
  mode: ItemDrawerMode;
  onModeChange: (mode: ItemDrawerMode) => void;
  onClose: () => void;
  product?: ItemDrawerProduct | null;
  groupVariants?: ItemDrawerProduct[];
  categories: { id: string; nama: string }[];
  canEdit?: boolean;
  onSaved: () => void;
}

export function ItemDrawer({
  open,
  mode,
  onModeChange,
  onClose,
  product,
  groupVariants = [],
  categories,
  canEdit = true,
  onSaved,
}: ItemDrawerProps) {
  const toast = useToast();

  const [nama, setNama] = useState("");
  const [brand, setBrand] = useState("");
  const [kategoriId, setKategoriId] = useState("");
  const [barcode, setBarcode] = useState("");
  const [sku, setSku] = useState("");
  const [aktif, setAktif] = useState(true);
  const [satuanDasar, setSatuanDasar] = useState("Pcs");
  const [hargaJual, setHargaJual] = useState(0);
  const [hargaBeli, setHargaBeli] = useState(0);
  const [stokMinimum, setStokMinimum] = useState(5);
  const [submitting, setSubmitting] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  // Barcode conflict modal state
  const [conflict, setConflict] = useState<{
    barcode: string;
    owner: { id: string; sku: string; nama: string };
  } | null>(null);
  const [transferring, setTransferring] = useState(false);

  // Sync form state when product or mode changes
  useEffect(() => {
    if (!open) return;
    setErrors({});
    if (mode === "create" || !product) {
      setNama("");
      setBrand("");
      setKategoriId("");
      setBarcode("");
      setSku("");
      setAktif(true);
      setSatuanDasar("Pcs");
      setHargaJual(0);
      setHargaBeli(0);
      setStokMinimum(5);
      return;
    }
    const baseUnit =
      product.satuanProduk.find((s) => s.isDefault) || product.satuanProduk[0];
    setNama(product.nama || "");
    setBrand(product.brand || "");
    setKategoriId(product.kategori?.id || "");
    setBarcode(product.barcode || "");
    setSku(product.sku || "");
    setAktif(product.aktif !== false);
    setSatuanDasar(baseUnit?.namaSatuan || product.satuanDasar || "Pcs");
    setHargaJual(Number(baseUnit?.hargaJual) || 0);
    setHargaBeli(Number(baseUnit?.hargaBeli) || 0);
    setStokMinimum(Number(product.stokMinimum) || 0);
  }, [open, mode, product]);

  const isDirty = useMemo(() => {
    if (mode === "view") return false;
    if (mode === "create") return Boolean(nama.trim() || barcode.trim() || hargaJual > 0);
    if (!product) return false;
    const baseUnit =
      product.satuanProduk.find((s) => s.isDefault) || product.satuanProduk[0];
    return (
      nama !== (product.nama || "") ||
      brand !== (product.brand || "") ||
      kategoriId !== (product.kategori?.id || "") ||
      barcode !== (product.barcode || "") ||
      sku !== (product.sku || "") ||
      aktif !== (product.aktif !== false) ||
      hargaJual !== (Number(baseUnit?.hargaJual) || 0) ||
      hargaBeli !== (Number(baseUnit?.hargaBeli) || 0) ||
      stokMinimum !== (Number(product.stokMinimum) || 0)
    );
  }, [mode, product, nama, brand, kategoriId, barcode, sku, aktif, hargaJual, hargaBeli, stokMinimum]);

  const validate = () => {
    const next: Record<string, string> = {};
    if (!nama.trim()) next.nama = "Nama produk wajib diisi.";
    if (barcode.trim() && !/^\d{6,14}$/.test(barcode.trim())) {
      next.barcode = "Barcode harus 6–14 digit angka.";
    }
    if (!satuanDasar.trim()) next.satuanDasar = "Satuan dasar wajib diisi.";
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSave = async () => {
    if (submitting || !validate()) return;
    setSubmitting(true);
    try {
      const payload = {
        nama: nama.trim(),
        brand: brand.trim() || null,
        kategoriId: kategoriId || null,
        barcode: barcode.trim() || null,
        sku: sku.trim() || undefined,
        aktif,
        satuanDasar: satuanDasar.trim(),
        stokMinimum: Number(stokMinimum) || 0,
        satuanProduk: [
          {
            namaSatuan: satuanDasar.trim(),
            faktorKeDasar: 1,
            hargaJual: Number(hargaJual) || 0,
            hargaBeli: Number(hargaBeli) || 0,
            isDefault: true,
          },
        ],
      };

      const url = mode === "create" ? "/api/products" : `/api/products/${product?.id}`;
      const method = mode === "create" ? "POST" : "PATCH";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));

      if (res.status === 409 && data?.conflict) {
        setConflict({ barcode: barcode.trim(), owner: data.conflict });
        return;
      }
      if (!res.ok) {
        throw new Error(data?.error || "Gagal menyimpan produk");
      }

      toast.success(
        mode === "create" ? "Produk berhasil ditambahkan." : "Perubahan produk disimpan.",
        undefined,
        "product-save"
      );
      onSaved();
      onClose();
    } catch (err: any) {
      toast.error(err?.message || "Gagal menyimpan produk", undefined, "product-save");
    } finally {
      setSubmitting(false);
    }
  };

  const handleTransferBarcode = async () => {
    if (!conflict || !product || transferring) return;
    setTransferring(true);
    try {
      const res = await fetch(`/api/products/${product.id}/barcode`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ barcode: conflict.barcode, transfer: true }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error || "Gagal memindahkan barcode");

      toast.success(
        `Barcode dipindahkan dari "${conflict.owner.nama}" ke "${product.nama}".`,
        undefined,
        "barcode-transfer"
      );
      setConflict(null);
      onSaved();
    } catch (err: any) {
      toast.error(err?.message || "Gagal memindahkan barcode", undefined, "barcode-transfer");
    } finally {
      setTransferring(false);
    }
  };

  const title =
    mode === "create"
      ? "Tambah Produk Baru"
      : mode === "edit"
      ? "Edit Produk"
      : product?.group?.nama || product?.nama || "Detail Produk";

  const subtitle =
    mode === "view" && product?.group && product?.variantName
      ? `Varian: ${product.variantName}`
      : mode === "edit" && product?.sku
      ? `SKU: ${product.sku}`
      : undefined;

  return (
    <>
      <Drawer
        open={open}
        onClose={onClose}
        title={title}
        subtitle={subtitle}
        isDirty={isDirty}
        headerExtra={
          mode === "view" && canEdit ? (
            <Button
              size="sm"
              variant="secondary"
              leftIcon={<Pencil className="w-3.5 h-3.5" />}
              onClick={() => onModeChange("edit")}
            >
              Edit
            </Button>
          ) : null
        }
        footer={
          mode === "view" ? (
            <Button variant="secondary" onClick={onClose}>
              Tutup
            </Button>
          ) : (
            <>
              <Button
                variant="secondary"
                disabled={submitting}
                onClick={() => (mode === "edit" ? onModeChange("view") : onClose())}
              >
                Batal
              </Button>
              <Button
                variant="primary"
                loading={submitting}
                disabled={submitting}
                leftIcon={<Check className="w-4 h-4" />}
                onClick={handleSave}
              >
                {mode === "create" ? "Simpan Produk" : "Simpan Perubahan"}
              </Button>
            </>
          )
        }
      >
        {/* Varian Header (Induk + variantName berdampingan) */}
        {product?.group && (
          <div className="rounded-xl border border-slate-200 dark:border-zinc-800 bg-slate-50/70 dark:bg-zinc-900/50 p-3.5 space-y-2">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-2">
                <span className="text-xs font-medium text-slate-500 dark:text-zinc-400">
                  Grup:
                </span>
                <span className="text-sm font-semibold text-slate-900 dark:text-zinc-100">
                  {product.group.nama}
                </span>
                {product.variantName && (
                  <Badge variant="primary">{product.variantName}</Badge>
                )}
              </div>
            </div>
            {groupVariants.length > 1 && (
              <div className="pt-2 border-t border-slate-200/70 dark:border-zinc-800 space-y-1">
                <p className="text-[11px] font-medium text-slate-400 dark:text-zinc-500">
                  Varian dalam grup ({groupVariants.length}):
                </p>
                <div className="grid grid-cols-1 gap-1">
                  {groupVariants.map((v) => (
                    <div
                      key={v.id}
                      className="flex items-center justify-between text-xs py-1 px-2 rounded bg-white dark:bg-zinc-900 border border-slate-100 dark:border-zinc-800"
                    >
                      <span className="font-medium text-slate-700 dark:text-zinc-300">
                        {v.variantName || v.nama}
                      </span>
                      <span className="font-mono tabular-nums text-slate-500 dark:text-zinc-400">
                        Stok: {formatDecimal(Number(v.stokCache))} {v.satuanDasar}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* 4 Section dengan urutan identik dari PRODUCT_SECTIONS */}
        {PRODUCT_SECTIONS.map((section) => (
          <div key={section.id} className="space-y-3">
            <div className="border-b border-slate-100 dark:border-zinc-800 pb-2">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-zinc-400">
                {section.order}. {section.title}
              </h3>
              <p className="text-xs text-slate-400 dark:text-zinc-500 mt-0.5">
                {section.description}
              </p>
            </div>

            {mode === "view" ? (
              <div className="space-y-2.5 text-sm">
                {section.id === "info" && (
                  <>
                    <Row label="Nama Produk" value={product?.nama || "-"} />
                    <Row label="Merek" value={product?.brand || "-"} />
                    <Row label="Kategori Produk" value={product?.kategori?.nama || "-"} />
                    <Row label="Barcode Produk" value={product?.barcode || "-"} mono />
                    <Row label="Kode Produk (SKU)" value={product?.sku || "-"} mono />
                    <Row
                      label="Status Produk"
                      value={
                        <Badge variant={product?.aktif !== false ? "success" : "neutral"}>
                          {product?.aktif !== false ? "Aktif" : "Nonaktif"}
                        </Badge>
                      }
                    />
                  </>
                )}
                {section.id === "satuan" && (
                  <Row label="Satuan Dasar" value={product?.satuanDasar || "Pcs"} />
                )}
                {section.id === "harga" && (
                  <>
                    <Row label="Harga Jual" value={formatRupiah(hargaJual)} mono />
                    <Row label="Harga Beli" value={formatRupiah(hargaBeli)} mono />
                  </>
                )}
                {section.id === "stok" && (
                  <>
                    <Row
                      label="Stok Saat Ini"
                      value={`${formatDecimal(Number(product?.stokCache || 0))} ${product?.satuanDasar || "Pcs"}`}
                      mono
                    />
                    <Row
                      label="Jumlah Stok Minimum"
                      value={`${formatDecimal(Number(product?.stokMinimum || 0))} ${product?.satuanDasar || "Pcs"}`}
                      mono
                    />
                  </>
                )}
              </div>
            ) : (
              <div className="space-y-3.5">
                {section.id === "info" && (
                  <>
                    <Input
                      label="Nama Produk *"
                      value={nama}
                      onChange={(e) => setNama(e.target.value)}
                      error={errors.nama}
                      placeholder="Contoh: Indomie Goreng 85g"
                    />
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <Input
                        label="Merek"
                        value={brand}
                        onChange={(e) => setBrand(e.target.value)}
                        placeholder="Opsional"
                      />
                      <Select
                        label="Kategori Produk"
                        value={kategoriId}
                        onChange={(e) => setKategoriId(e.target.value)}
                        options={[
                          { value: "", label: "-- Pilih Kategori --" },
                          ...categories.map((c) => ({ value: c.id, label: c.nama })),
                        ]}
                      />
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <Input
                        label="Barcode Produk"
                        value={barcode}
                        onChange={(e) => setBarcode(e.target.value.replace(/\D/g, ""))}
                        error={errors.barcode}
                        placeholder="6–14 digit angka"
                        inputMode="numeric"
                      />
                      <Input
                        label="Kode Produk (SKU)"
                        value={sku}
                        onChange={(e) => setSku(e.target.value)}
                        placeholder="Otomatis jika kosong"
                      />
                    </div>
                    <Switch
                      checked={aktif}
                      onChange={setAktif}
                      label="Status Produk"
                      description="Aktif & tampil di kasir"
                    />
                  </>
                )}
                {section.id === "satuan" && (
                  <Input
                    label="Satuan Dasar *"
                    value={satuanDasar}
                    onChange={(e) => setSatuanDasar(e.target.value)}
                    error={errors.satuanDasar}
                    placeholder="Pcs, Kg, Bungkus..."
                  />
                )}
                {section.id === "harga" && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <CurrencyInput
                      label="Harga Jual"
                      value={hargaJual}
                      onChange={setHargaJual}
                    />
                    <CurrencyInput
                      label="Harga Beli"
                      value={hargaBeli}
                      onChange={setHargaBeli}
                    />
                  </div>
                )}
                {section.id === "stok" && (
                  <Input
                    label="Jumlah Stok Minimum"
                    type="number"
                    inputMode="numeric"
                    value={String(stokMinimum)}
                    onChange={(e) => setStokMinimum(Number(e.target.value) || 0)}
                  />
                )}
              </div>
            )}
          </div>
        ))}
      </Drawer>

      {/* Dialog Pindahkan Barcode di atas Drawer */}
      <Modal
        open={Boolean(conflict)}
        onClose={() => {
          if (!transferring) setConflict(null);
        }}
        title="Barcode Sudah Dipakai"
        description={
          conflict
            ? `Barcode ini dipakai oleh ${
                conflict.owner.sku ? `${conflict.owner.sku} - ` : ""
              }${conflict.owner.nama}`
            : undefined
        }
        footer={
          <>
            <Button
              variant="secondary"
              disabled={transferring}
              onClick={() => setConflict(null)}
            >
              Batal
            </Button>
            <Button
              variant="primary"
              loading={transferring}
              disabled={transferring}
              onClick={handleTransferBarcode}
            >
              Pindahkan ke barang ini
            </Button>
          </>
        }
      >
        <p className="text-sm text-slate-600 dark:text-zinc-300">
          Barcode pada barang lama akan dikosongkan dan langsung dipasang ke barang ini.
        </p>
      </Modal>
    </>
  );
}

function Row({
  label,
  value,
  mono = false,
}: {
  label: string;
  value: React.ReactNode;
  mono?: boolean;
}) {
  return (
    <div className="flex items-center justify-between gap-4 py-1">
      <span className="text-xs text-slate-500 dark:text-zinc-400 shrink-0">{label}</span>
      <span
        className={`text-right font-medium text-slate-900 dark:text-zinc-100 ${
          mono ? "font-mono tabular-nums" : ""
        }`}
      >
        {value}
      </span>
    </div>
  );
}
