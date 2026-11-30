"use client";

import { useEffect, useMemo, useState } from "react";
import { Check, Info } from "lucide-react";
import { Dropdown } from "@/components/shared/Dropdown";
import { NumberInput } from "@/components/shared/NumberInput";
import { useToast } from "@/components/shared/ToastProvider";
import { Heading, Label, Text, cx } from "@/components/shared/Type";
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

function StaticField({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <Label>{label}</Label>
      <div className="flex h-11 items-center rounded-xl border border-slate-200 bg-slate-50 px-3.5 dark:border-zinc-700 dark:bg-zinc-900">
        <Text size="body" weight="medium" className="text-slate-900 dark:text-zinc-100">
          {value}
        </Text>
      </div>
    </div>
  );
}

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
    <div className="flex w-full flex-col font-sans lg:min-h-0 lg:flex-1 lg:overflow-hidden">
      <div className="shrink-0 border-b border-slate-200 pb-6 dark:border-zinc-800">
        <Heading level={2} size="display">
          Pengaturan Satuan
        </Heading>
        <Text as="p" size="caption" tone="muted" className="mt-1">
          Tentukan satuan stok, satuan beli, dan satuan jual.
        </Text>
      </div>

      <div className="min-h-0 flex-1 overflow-auto pb-10">
        <div className="mx-auto w-full max-w-3xl space-y-4 pt-6">
          <section className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900 sm:p-6">
            <Label>1. Produk ini biasanya dibeli dan dijual bagaimana?</Label>
            <div className="mt-3 flex flex-wrap gap-2">
              {SATUAN_PATTERNS.map((pattern) => {
                const aktif = pattern.id === state.patternId;
                return (
                  <button
                    key={pattern.id}
                    type="button"
                    aria-pressed={aktif}
                    onClick={() => pilihPola(pattern.id)}
                    className={cx(
                      "h-10 rounded-full border px-4 text-caption font-medium transition-colors",
                      aktif
                        ? "border-slate-900 bg-slate-900 text-white dark:border-white dark:bg-white dark:text-zinc-900"
                        : "border-slate-200 bg-white text-slate-700 hover:border-slate-400 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:border-zinc-500"
                    )}
                  >
                    {pattern.label}
                  </button>
                );
              })}
            </div>
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900 sm:p-6">
            <Label>2. Atur detailnya</Label>

            {isCustom ? (
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <div>
                  <Label>Satuan stok</Label>
                  <Dropdown
                    options={semuaSatuanOptions}
                    value={state.satuanStok}
                    onChange={(value) => ubahSatuanCustom("satuanStok", value)}
                    variant="box"
                    ariaLabel="Satuan stok"
                  />
                </div>
                <div>
                  <Label>Satuan beli</Label>
                  <Dropdown
                    options={semuaSatuanOptions}
                    value={state.satuanBeli}
                    onChange={(value) => ubahSatuanCustom("satuanBeli", value)}
                    variant="box"
                    ariaLabel="Satuan beli"
                  />
                </div>
                <Text as="p" size="caption" tone="muted" className="sm:col-span-2">
                  Satuan stok selalu satuan terkecil agar stok tetap akurat.
                </Text>
              </div>
            ) : isTunggal ? (
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <div>
                  <Label>Stok dihitung per</Label>
                  <Dropdown
                    options={satuanTunggalOptions}
                    value={state.satuanStok}
                    onChange={ubahStokTunggal}
                    variant="box"
                    ariaLabel="Stok dihitung per"
                  />
                </div>
                <div>
                  <Label>Saya beli per</Label>
                  <Dropdown
                    options={beliOptions}
                    value={state.satuanBeli}
                    onChange={ubahBeliTunggal}
                    variant="box"
                    ariaLabel="Saya beli per"
                  />
                </div>
              </div>
            ) : (
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <StaticField label="Stok dihitung per" value={state.satuanStok} />
                <StaticField label="Saya beli per" value={state.satuanBeli} />
              </div>
            )}

            {butuhKonversi && (
              <div className="mt-5">
                <Label>Isi satu kemasan</Label>
                <div className="flex flex-wrap items-center gap-3">
                  <Text size="body-lg" weight="medium" numeric>
                    1 {state.satuanBeli} =
                  </Text>
                  <div className="w-28 sm:w-32">
                    <NumberInput
                      value={state.isi}
                      onChange={(value) => setState((prev) => ({ ...prev, isi: value }))}
                      emptyFallback={1}
                      aria-label="Jumlah isi kemasan"
                      className="ctl"
                    />
                  </div>
                  <Text size="body-lg" weight="medium">
                    {state.satuanStok}
                  </Text>
                </div>
                {isCustom && (
                  <Text as="p" size="caption" tone="muted" className="mt-2">
                    Contoh: 1 Dus = 40 Pcs.
                  </Text>
                )}
                {!konversiValid && (
                  <Text as="p" size="caption" tone="danger" className="mt-2">
                    Jumlah isi kemasan harus lebih dari 0.
                  </Text>
                )}
              </div>
            )}

            <div className="mt-6 flex items-start gap-2.5 rounded-[14px] border border-slate-200 bg-slate-50 p-4 dark:border-zinc-800 dark:bg-zinc-950/40">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-slate-500 dark:text-zinc-400" />
              <div>
                <Text size="body" weight="medium" className="text-slate-900 dark:text-zinc-100">
                  {keterangan}
                </Text>
                {satuanSama && (
                  <Text as="p" size="caption" tone="muted" className="mt-1">
                    Stok dihitung dengan satuan terkecil agar akurat.
                  </Text>
                )}
              </div>
            </div>
          </section>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <Text size="caption" tone="muted" className="inline-flex items-center gap-1.5">
              {tersimpan && <Check className="h-3.5 w-3.5 text-emerald-600" />}
              {tersimpan ? "Tersimpan" : "Belum disimpan"}
            </Text>
            <button type="button" onClick={simpan} className="btn btn-primary">
              Simpan pengaturan
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
