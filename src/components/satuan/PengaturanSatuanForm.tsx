"use client";

import { useEffect, useMemo, useState } from "react";
import { Select } from "@/components/ui/proto";
import { useToast } from "@/components/shared/ToastProvider";
import {
  PATTERN_ATUR_SENDIRI,
  SATUAN_OPTIONS,
  SATUAN_PATTERNS,
  SATUAN_STOK_TUNGGAL,
  buildKonversiText,
  isCustomPattern,
  normalisasiSatuan,
  satuanBeliTerkait,
  toDropdownOptions,
  validateKonversi,
} from "@/lib/satuan-options";

const STORAGE_KEY = "kasirku:pengaturan-satuan";

interface PengaturanState {
  patternId: string;
  satuanStok: string;
  satuanBeli: string;
  isi: number | string;
}

const DEFAULT_STATE: PengaturanState = {
  patternId: "tunggal",
  satuanStok: "Pcs",
  satuanBeli: "Pcs",
  isi: 1,
};

const semuaSatuanOptions = toDropdownOptions(SATUAN_OPTIONS.map((item) => item.value));
const satuanTunggalOptions = toDropdownOptions(SATUAN_STOK_TUNGGAL);

export function PengaturanSatuanForm() {
  const toast = useToast();
  const [state, setState] = useState<PengaturanState>(DEFAULT_STATE);
  const [siap, setSiap] = useState(false);
  const [tersimpan, setTersimpan] = useState(false);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const saved = JSON.parse(raw) as Partial<PengaturanState>;
        const patternValid = SATUAN_PATTERNS.some((item) => item.id === saved.patternId);
        if (
          patternValid &&
          typeof saved.satuanStok === "string" &&
          typeof saved.satuanBeli === "string" &&
          validateKonversi(saved.isi)
        ) {
          setState({
            patternId: saved.patternId as string,
            satuanStok: saved.satuanStok,
            satuanBeli: saved.satuanBeli,
            isi: saved.isi as number | string,
          });
        }
      }
    } catch {
      // Penyimpanan lokal bisa gagal (private mode); tetap pakai nilai bawaan.
    }
    setSiap(true);
  }, []);

  useEffect(() => {
    if (siap) setTersimpan(false);
  }, [state, siap]);

  const isCustom = isCustomPattern(state.patternId);
  const isTunggal = state.patternId === "tunggal";
  const satuanSama = state.satuanStok === state.satuanBeli;
  const butuhKonversi = !satuanSama;
  const konversiValid = !butuhKonversi || validateKonversi(state.isi);
  const beliOptions = useMemo(
    () => toDropdownOptions(satuanBeliTerkait(state.satuanStok)),
    [state.satuanStok]
  );
  const keterangan = buildKonversiText(state);

  const pilihPola = (id: string) => {
    const pattern = SATUAN_PATTERNS.find((item) => item.id === id);
    if (!pattern) return;
    setState({
      patternId: pattern.id,
      satuanStok: pattern.satuanStok,
      satuanBeli: pattern.satuanBeli,
      isi: pattern.isi,
    });
  };

  const ubahStokTunggal = (value: string) => {
    setState({ patternId: "tunggal", satuanStok: value, satuanBeli: value, isi: 1 });
  };

  const ubahBeliTunggal = (value: string) => {
    setState((prev) =>
      value === prev.satuanStok
        ? { ...prev, patternId: "tunggal", satuanBeli: value, isi: 1 }
        : {
            ...prev,
            patternId: PATTERN_ATUR_SENDIRI,
            satuanBeli: value,
            isi: Number(prev.isi) > 1 ? prev.isi : 10,
          }
    );
  };

  const ubahSatuanCustom = (field: "satuanStok" | "satuanBeli", value: string) => {
    setState((prev) => {
      const next: PengaturanState = { ...prev, [field]: value };
      Object.assign(next, normalisasiSatuan(next.satuanStok, next.satuanBeli));
      if (next.satuanStok === next.satuanBeli) next.isi = 1;
      else if (!validateKonversi(next.isi) || Number(next.isi) < 2) next.isi = 10;
      return next;
    });
  };

  const simpan = () => {
    if (!konversiValid) {
      toast.error("Jumlah isi kemasan harus lebih dari 0.");
      return;
    }
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Tetap beri umpan balik walau penyimpanan lokal tidak tersedia.
    }
    setTersimpan(true);
    toast.success("Pengaturan satuan berhasil disimpan.");
  };

  return (
    <section className="mx-auto flex h-full min-h-0 w-full max-w-2xl flex-col overflow-hidden bg-white p-4 text-slate-900 sm:p-6">
      <header className="shrink-0">
        <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">Satuan &amp; Konversi</h1>
        <p className="mt-0.5 text-sm text-slate-400">
          Tentukan satuan stok, satuan beli, dan satuan jual.
        </p>
      </header>

      <div
        data-scroll
        className="mt-5 min-h-0 flex-1 space-y-7 overflow-y-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        <div>
          <p className="text-sm font-medium">1. Produk ini biasanya dibeli dan dijual bagaimana?</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {SATUAN_PATTERNS.map((pattern) => {
              const aktif = pattern.id === state.patternId;
              return (
                <button
                  key={pattern.id}
                  type="button"
                  aria-pressed={aktif}
                  onClick={() => pilihPola(pattern.id)}
                  className={`rounded-full border px-3.5 py-1.5 text-sm transition-colors ${
                    aktif
                      ? "border-slate-900 bg-slate-900 text-white"
                      : "border-slate-200 text-slate-600 hover:bg-slate-50"
                  }`}
                >
                  {pattern.label}
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <p className="text-sm font-medium">2. Atur detailnya</p>

          {isCustom ? (
            <div className="mt-3 grid grid-cols-2 gap-3">
              <label className="block min-w-0">
                <span className="mb-0.5 block text-xs text-slate-400">Satuan stok</span>
                <Select
                  value={state.satuanStok}
                  onChange={(value) => ubahSatuanCustom("satuanStok", value)}
                  options={semuaSatuanOptions}
                  ariaLabel="Satuan stok"
                />
              </label>
              <label className="block min-w-0">
                <span className="mb-0.5 block text-xs text-slate-400">Satuan beli</span>
                <Select
                  value={state.satuanBeli}
                  onChange={(value) => ubahSatuanCustom("satuanBeli", value)}
                  options={semuaSatuanOptions}
                  ariaLabel="Satuan beli"
                />
              </label>
              <p className="col-span-2 text-xs text-slate-400">
                Satuan stok selalu satuan terkecil agar stok tetap akurat.
              </p>
            </div>
          ) : isTunggal ? (
            <div className="mt-3 grid grid-cols-2 gap-3">
              <label className="block min-w-0">
                <span className="mb-0.5 block text-xs text-slate-400">Stok dihitung per</span>
                <Select
                  value={state.satuanStok}
                  onChange={ubahStokTunggal}
                  options={satuanTunggalOptions}
                  ariaLabel="Stok dihitung per"
                />
              </label>
              <label className="block min-w-0">
                <span className="mb-0.5 block text-xs text-slate-400">Saya beli per</span>
                <Select
                  value={state.satuanBeli}
                  onChange={ubahBeliTunggal}
                  options={beliOptions}
                  ariaLabel="Saya beli per"
                />
              </label>
            </div>
          ) : (
            <div className="mt-3 grid grid-cols-2 gap-3">
              <div className="min-w-0">
                <p className="text-xs text-slate-400">Stok dihitung per</p>
                <p className="mt-1.5 truncate text-base">{state.satuanStok}</p>
              </div>
              <div className="min-w-0">
                <p className="text-xs text-slate-400">Saya beli per</p>
                <p className="mt-1.5 truncate text-base">{state.satuanBeli}</p>
              </div>
            </div>
          )}

          {butuhKonversi && (
            <label className="mt-4 flex flex-wrap items-center gap-2 text-sm text-slate-600">
              1 {state.satuanBeli} =
              <input
                type="number"
                min={1}
                value={state.isi}
                onChange={(e) =>
                  setState((prev) => ({ ...prev, isi: e.target.value }))
                }
                aria-label="Isi per satuan beli"
                className="h-9 w-20 border-0 border-b border-slate-200 bg-transparent text-center text-sm outline-none focus:border-slate-900"
              />
              {state.satuanStok}
            </label>
          )}

          <div className="mt-4 border-l-2 border-slate-200 pl-3">
            <p className="text-sm">{keterangan}</p>
            <p className="mt-0.5 text-xs text-slate-400">
              {satuanSama
                ? "Stok dihitung dengan satuan terkecil agar akurat."
                : `Stok dihitung per ${state.satuanStok}; pembelian per ${state.satuanBeli} otomatis dikonversi.`}
            </p>
          </div>

          {!konversiValid && (
            <p className="mt-2 text-xs text-rose-600">
              Jumlah isi kemasan harus lebih dari 0.
            </p>
          )}
        </div>
      </div>

      <div className="flex shrink-0 items-center justify-between gap-3 pt-3">
        <span className={`text-xs ${tersimpan ? "text-emerald-700" : "text-slate-400"}`}>
          {tersimpan ? "Tersimpan" : "Belum disimpan"}
        </span>
        <button
          type="button"
          disabled={!konversiValid || tersimpan}
          onClick={simpan}
          className="h-10 rounded-lg bg-slate-900 px-4 text-sm font-medium text-white transition-colors hover:bg-slate-700 disabled:bg-slate-200 disabled:text-slate-400 sm:h-9"
        >
          Simpan pengaturan
        </button>
      </div>
    </section>
  );
}
