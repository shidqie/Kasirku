"use client";

import {
  Volume2,
  VolumeX,
  ScanLine,
  BadgeCheck,
  CircleAlert,
  MousePointerClick,
  ShoppingBasket,
  PackageX,
  Ban,
  Info,
  Sun,
  Moon,
  Monitor,
  Palette,
  type LucideIcon,
} from "lucide-react";
import {
  useSound,
  SOUND_EVENTS,
  type SoundType,
} from "@/components/shared/SoundProvider";
import {
  useTheme,
  ACCENT_PRESETS,
  type AccentPreset,
  type ThemeMode,
} from "@/components/shared/ThemeProvider";

const EVENT_ICONS: Record<SoundType, LucideIcon> = {
  click: MousePointerClick,
  productAdded: ShoppingBasket,
  scanSuccess: ScanLine,
  scanNotFound: PackageX,
  transactionSuccess: BadgeCheck,
  paymentSuccess: BadgeCheck,
  stockEmpty: PackageX,
  transactionCancelled: Ban,
  // Alias lama (tetap disediakan untuk komponen generik).
  success: BadgeCheck,
  error: CircleAlert,
  info: Info,
  cash: BadgeCheck,
  scan: ScanLine,
};

export default function PengaturanPage() {
  const { enabled, setEnabled, volume, setVolume, play } = useSound();
  const { themeMode, setThemeMode, accentColor, setAccentColor } = useTheme();

  const preview = (next: boolean) => {
    setEnabled(next);
    if (next) play("productAdded");
  };

  return (
    <div className="w-full max-w-3xl mx-auto space-y-5">
      {/* Header */}
      <div>
        <h1 className="text-heading font-black text-slate-900 dark:text-zinc-100 tracking-tight">
          Pengaturan
        </h1>
        <p className="text-body text-slate-500 dark:text-[#AAB7C8] mt-1">
          Preferensi aplikasi yang tersimpan di perangkat ini. Berlaku untuk semua peran.
        </p>
      </div>

      {/* Kartu Tema & Warna Aksen */}
      <section className="rounded-2xl border border-slate-200 dark:border-[#344256] bg-white dark:bg-[#202B3A]/60 overflow-hidden">
        <div className="flex items-start gap-3 p-4 sm:p-5 border-b border-slate-100 dark:border-zinc-800">
          <span className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 bg-slate-100 dark:bg-[#182333] text-slate-700 dark:text-zinc-200">
            <Palette className="w-5 h-5" />
          </span>
          <div className="min-w-0 flex-1">
            <h2 className="font-bold text-slate-900 dark:text-zinc-100 text-body">
              Tampilan &amp; Warna Aksen
            </h2>
            <p className="text-caption text-slate-500 dark:text-[#AAB7C8] mt-0.5">
              Pilih mode terang, gelap, atau ikuti sistem beserta warna aksen utama.
            </p>
          </div>
        </div>

        <div className="p-4 sm:p-5 space-y-5">
          <div className="space-y-2">
            <p className="text-caption font-semibold text-slate-700 dark:text-zinc-300">
              Mode Tema
            </p>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { id: "light", label: "Terang", icon: Sun },
                  { id: "dark", label: "Gelap", icon: Moon },
                  { id: "system", label: "Ikuti Sistem", icon: Monitor },
                ] as { id: ThemeMode; label: string; icon: typeof Sun }[]
              ).map((m) => {
                const Icon = m.icon;
                const active = themeMode === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setThemeMode(m.id)}
                    className={`min-h-[44px] px-3 rounded-xl border text-caption font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                      active
                        ? "border-[var(--primary)] bg-[var(--primary-light)] text-slate-900 dark:bg-zinc-800 dark:text-zinc-100"
                        : "border-slate-200 dark:border-zinc-700 text-slate-600 dark:text-zinc-300 hover:bg-slate-50 dark:hover:bg-zinc-800"
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{m.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-2">
            <p className="text-caption font-semibold text-slate-700 dark:text-zinc-300">
              Warna Aksen
            </p>
            <div className="flex flex-wrap gap-2">
              {(Object.keys(ACCENT_PRESETS) as AccentPreset[]).map((key) => {
                const preset = ACCENT_PRESETS[key];
                const active = accentColor === key;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setAccentColor(key)}
                    className={`min-h-[44px] px-3.5 rounded-xl border text-caption font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer ${
                      active
                        ? "border-slate-900 dark:border-zinc-100 bg-slate-50 dark:bg-zinc-800 text-slate-900 dark:text-zinc-100"
                        : "border-slate-200 dark:border-zinc-700 text-slate-600 dark:text-zinc-300 hover:bg-slate-50 dark:hover:bg-zinc-800"
                    }`}
                  >
                    <span
                      className="w-3.5 h-3.5 rounded-full shrink-0"
                      style={{ backgroundColor: preset.p }}
                    />
                    <span>{preset.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* Kartu suara feedback */}
      <section className="rounded-2xl border border-slate-200 dark:border-[#344256] bg-white dark:bg-[#202B3A]/60 overflow-hidden">
        <div className="flex items-start gap-3 p-4 sm:p-5 border-b border-slate-100 dark:border-zinc-800">
          <span
            className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
              enabled
                ? "bg-[#1675D1] text-white"
                : "bg-slate-100 dark:bg-[#182333] text-slate-500 dark:text-[#AAB7C8]"
            }`}
          >
            {enabled ? <Volume2 className="w-5 h-5" /> : <VolumeX className="w-5 h-5" />}
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="font-bold text-slate-900 dark:text-zinc-100 text-body">
                Suara feedback
              </h2>
              <span
                className={`text-micro font-bold px-2 py-0.5 rounded-full ${
                  enabled
                    ? "bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300"
                    : "bg-slate-100 dark:bg-zinc-800 text-slate-500 dark:text-zinc-400"
                }`}
              >
                {enabled ? "Aktif" : "Nonaktif"}
              </span>
            </div>
            <p className="text-caption text-slate-500 dark:text-zinc-400 mt-1 leading-relaxed">
              Bunyi singkat saat transaksi berhasil, gagal, scan barcode, dan saat barang masuk
              keranjang. Sumber suara dibuat langsung oleh browser, tanpa file audio.
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={enabled}
            aria-label={enabled ? "Matikan suara feedback" : "Aktifkan suara feedback"}
            onClick={() => preview(!enabled)}
            className={`relative w-12 h-7 rounded-full transition-colors shrink-0 cursor-pointer ${
              enabled ? "bg-[#0F9D78]" : "bg-slate-300 dark:bg-zinc-700"
            }`}
          >
            <span
              className={`absolute top-1 w-5 h-5 rounded-full bg-white shadow-sm transition-all ${
                enabled ? "left-6" : "left-1"
              }`}
            />
          </button>
        </div>

        {/* Volume */}
        <div className="p-4 sm:p-5 border-b border-slate-100 dark:border-zinc-800">
          <div className="flex items-center justify-between gap-3 mb-2">
            <label
              htmlFor="sound-volume"
              className="text-caption font-bold text-slate-700 dark:text-zinc-200"
            >
              Volume
            </label>
            <span className="text-caption font-bold tabular-nums text-slate-500 dark:text-zinc-400">
              {Math.round(volume * 100)}%
            </span>
          </div>
          <input
            id="sound-volume"
            type="range"
            min={0}
            max={100}
            step={5}
            value={Math.round(volume * 100)}
            onChange={(e) => setVolume(Number(e.target.value) / 100)}
            className="w-full accent-[#0F9D78] cursor-pointer"
          />
          <p className="text-caption text-slate-400 dark:text-zinc-500 mt-1.5">
            Geser ke 0 untuk membungkamkan tanpa mematikan suara feedback.
          </p>
        </div>

        {/* Test Sound untuk delapan jenis feedback */}
        <div className="px-4 sm:px-5 pt-4 pb-1 flex items-center justify-between gap-3">
          <h3 className="text-caption font-bold text-slate-700 dark:text-zinc-200">
            Test Sound
          </h3>
          <span className="text-caption text-slate-400 dark:text-zinc-500">
            Ketuk salah satu untuk mendengarnya
          </span>
        </div>
        <div className="px-4 sm:px-5 pb-5 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {SOUND_EVENTS.map(({ type, label, desc }) => {
            const Icon = EVENT_ICONS[type];
            return (
              <button
                key={type}
                type="button"
                disabled={!enabled}
                onClick={() => play(type)}
                className="flex items-center gap-3 text-left p-3 rounded-xl border border-slate-200 dark:border-[#344256] bg-white dark:bg-[#182333] hover:bg-slate-50 dark:hover:bg-[#202B3A] transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
              >
                <Icon className="w-4 h-4 text-[#0F9D78] dark:text-[#34C99A] shrink-0" />
                <span className="min-w-0">
                  <span className="block text-caption font-bold text-slate-800 dark:text-zinc-100">
                    {label}
                  </span>
                  <span className="block text-caption text-slate-500 dark:text-zinc-400 mt-0.5">
                    {desc}
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      </section>

      <p className="flex items-start gap-2 text-caption text-slate-400 dark:text-zinc-500 leading-relaxed">
        <Info className="w-3.5 h-3.5 shrink-0 mt-0.5" />
        Pengaturan ini khusus perangkat/browser yang sedang dipakai. Tombol suara juga tersedia di
        header dan sidebar.
      </p>
    </div>
  );
}
