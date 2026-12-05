"use client";

import { useEffect, useMemo, useState } from "react";
import { RefreshCw } from "lucide-react";
import { useToast } from "@/components/shared/ToastProvider";
import { PageHead, FormSheet, UF, SmEmpty } from "@/components/ui/proto";

interface CategoryItem {
  id: string;
  nama: string;
  _count?: { produk: number };
}

const GK =
  "grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 sm:grid-cols-[minmax(0,1fr)_8rem_8rem]";

export default function CategoriesPage() {
  const toast = useToast();
  const [categories, setCategories] = useState<CategoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<{ id: string; nama: string } | null>(null);
  const [deleting, setDeleting] = useState<CategoryItem | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const fetchCategories = async () => {
    try {
      setLoading(true);
      const res = await fetch("/api/categories");
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal memuat kategori");
      setCategories(data.categories || []);
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCategories();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const duplicate = useMemo(() => {
    if (!editing) return false;
    const nama = editing.nama.trim().toLowerCase();
    return categories.some((c) => c.id !== editing.id && c.nama.toLowerCase() === nama);
  }, [editing, categories]);

  const save = async () => {
    if (!editing) return;
    const nama = editing.nama.trim();
    if (!nama || duplicate) return;
    setSubmitting(true);
    try {
      const url = editing.id ? `/api/categories/${editing.id}` : "/api/categories";
      const method = editing.id ? "PATCH" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nama }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal menyimpan kategori");
      toast.success(editing.id ? "Kategori diperbarui." : `Kategori ${nama} ditambahkan.`);
      setEditing(null);
      fetchCategories();
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleting) return;
    setSubmitting(true);
    try {
      const res = await fetch(`/api/categories/${deleting.id}`, { method: "DELETE" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal menghapus kategori");
      toast.success(`${deleting.nama} dihapus.`);
      setDeleting(null);
      fetchCategories();
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="mx-auto flex h-full min-h-0 w-full max-w-4xl flex-col overflow-hidden bg-white p-4 text-slate-900 sm:p-6">
      <PageHead
        title="Kategori Produk"
        sub="Kelompokkan produk untuk memudahkan pencarian di kasir."
      >
        <button
          type="button"
          onClick={() => setEditing({ id: "", nama: "" })}
          className="h-10 rounded-lg bg-slate-900 px-4 text-sm font-medium text-white transition-colors hover:bg-slate-700 sm:h-9"
        >
          + Tambah
        </button>
      </PageHead>

      <div className="mt-4 flex shrink-0 items-center justify-between border-t border-slate-200 pt-3 text-xs text-slate-400">
        <span>Daftar kategori ({categories.length})</span>
        <button
          type="button"
          aria-label="Muat ulang"
          title="Muat ulang"
          onClick={fetchCategories}
          className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-50"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
        </button>
      </div>

      <div
        data-scroll
        className="min-h-0 flex-1 overflow-y-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        <div
          className={`hidden border-b border-slate-200 px-1 py-2.5 text-xs text-slate-400 sm:grid ${GK}`}
        >
          <span>Nama kategori</span>
          <span className="text-center">Jumlah produk</span>
          <span className="text-right">Aksi</span>
        </div>

        {loading ? (
          <p className="border-t border-slate-100 py-10 text-center text-sm text-slate-400">
            Memuat kategori…
          </p>
        ) : categories.length === 0 ? (
          <SmEmpty>Belum ada kategori. Tambahkan kategori baru.</SmEmpty>
        ) : (
          categories.map((cat) => (
            <div key={cat.id} className={`${GK} border-b border-slate-100 px-1 py-3.5`}>
              <div className="min-w-0">
                <p className="truncate text-sm font-medium">{cat.nama}</p>
                <p className="text-xs text-slate-400 sm:hidden">
                  {cat._count?.produk ?? 0} produk
                </p>
              </div>
              <span className="hidden text-center text-sm text-slate-500 sm:block">
                {cat._count?.produk ?? 0} produk
              </span>
              <div className="flex items-center justify-end gap-4">
                <button
                  type="button"
                  onClick={() => setEditing({ id: cat.id, nama: cat.nama })}
                  className="text-sm text-slate-700 underline underline-offset-4 hover:text-slate-900"
                >
                  Edit
                </button>
                <button
                  type="button"
                  onClick={() => setDeleting(cat)}
                  className="text-xs text-rose-500 hover:underline"
                >
                  Hapus
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      {editing && (
        <FormSheet
          title={editing.id ? "Edit Kategori" : "Tambah Kategori"}
          onClose={() => setEditing(null)}
          onSave={save}
          ok={editing.nama.trim().length > 0 && !duplicate && !submitting}
          label={submitting ? "Menyimpan…" : "Simpan"}
        >
          <UF
            label="Nama kategori *"
            value={editing.nama}
            onChange={(v) => setEditing({ ...editing, nama: v })}
            ph="Contoh: Minuman"
          />
          {duplicate && <p className="-mt-3 text-xs text-rose-600">Nama kategori sudah ada.</p>}
        </FormSheet>
      )}

      {deleting && (
        <FormSheet
          title={
            (deleting._count?.produk ?? 0) > 0
              ? "Kategori tidak bisa dihapus"
              : "Hapus kategori?"
          }
          onClose={() => setDeleting(null)}
          onSave={confirmDelete}
          label={submitting ? "Menghapus…" : "Hapus"}
          ok={(deleting._count?.produk ?? 0) === 0 && !submitting}
        >
          <p className="text-sm text-slate-500">
            {(deleting._count?.produk ?? 0) > 0
              ? `${deleting.nama} masih dipakai ${deleting._count?.produk} produk. Pindahkan produknya ke kategori lain dulu.`
              : `${deleting.nama} akan dihapus dari daftar kategori.`}
          </p>
        </FormSheet>
      )}
    </section>
  );
}
