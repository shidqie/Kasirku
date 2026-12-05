"use client";

import {
  Headphones,
  Sun,
  Moon,
  Monitor,
  Palette,
  type LucideIcon,
} from "lucide-react";
import {
  useSound,
  SOUND_EVENTS,
} from "@/components/shared/SoundProvider";
import {
  useTheme,
  ACCENT_PRESETS,
  type AccentPreset,
  type ThemeMode,
} from "@/components/shared/ThemeProvider";
import { useToast } from "@/components/shared/ToastProvider";
import { PageHead } from "@/components/ui/proto";

const MODES: { id: ThemeMode; label: string; icon: LucideIcon }[] = [
  { id: "light", label: "Terang", icon: Sun },
  { id: "dark", label: "Gelap", icon: Moon },
  { id: "system", label: "Ikuti Sistem", icon: Monitor },
];

export default function PengaturanPage() {
  const toast = useToast();
  const { enabled, setEnabled, volume, setVolume, play } = useSound();
  const { themeMode, setThemeMode, accentColor, setAccentColor } = useTheme();

  const test = (type: (typeof SOUND_EVENTS)[number]["type"]) => {
    if (!enabled) {
      toast.error("Suara feedback nonaktif.");
      return;
    }
    play(type);
  };

  return (
    <section className="mx-auto flex h-full min-h-0 w-full max-w-2xl flex-col overflow-hidden bg-white p-4 text-slate-900 sm:p-6">
      <div className="shrink-0">
        <PageHead
          title="Pengaturan Suara"
          sub="Bunyi singkat saat transaksi, scan, dan keranjang."
        />
      </div>

      <div
        data-scroll
        className="min-h-0 flex-1 overflow-y-auto pb-6 pt-5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        <div className="flex items-center justify-between gap-4 border-b border-slate-100 pb-4">
          <div className="min-w-0">
            <p className="text-sm font-medium">Suara feedback</p>
            <p className="text-xs text-slate-400">Hanya berlaku di perangkat ini</p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={enabled}
            aria-label="Suara feedback"
            onClick={() => {
              const next = !enabled;
              setEnabled(next);
              if (next) play("productAdded");
            }}
            className={`flex h-6 w-11 shrink-0 items-center rounded-full p-0.5 outline-none transition-colors focus-visible:ring-2 focus-visible:ring-slate-900 ${
              enabled ? "bg-slate-900" : "bg-slate-300"
            }`}
          >
            <span
              className={`h-5 w-5 rounded-full bg-white transition-transform ${
                enabled ? "translate-x-5" : ""
              }`}
            />
          </button>
        </div>

        <div
          className={`border-b border-slate-100 py-4 transition-opacity ${
            enabled ? "" : "opacity-40"
          }`}
        >
          <div className="flex items-baseline justify-between text-sm">
            <label htmlFor="snd-vol" className="font-medium">
              Volume
            </label>
            <span className="text-slate-400">{Math.round(volume * 100)}%</span>
          </div>
          <input
            id="snd-vol"
            type="range"
            min={0}
            max={100}
            step={5}
            value={Math.round(volume * 100)}
            disabled={!enabled}
            onChange={(e) => setVolume(Number(e.target.value) / 100)}
            onPointerUp={() => enabled && volume > 0 && play("click")}
            className="mt-3 h-1.5 w-full cursor-pointer accent-slate-900 disabled:cursor-not-allowed"
          />
        </div>

        <p className="pb-1 pt-5 text-xs font-medium uppercase tracking-wide text-slate-400">
          Tes suara
        </p>
        <ul className="sm:grid sm:grid-cols-2 sm:gap-x-8">
          {SOUND_EVENTS.map(({ type, label, desc }) => (
            <li key={type}>
              <button
                type="button"
                onClick={() => test(type)}
                className="flex w-full items-center justify-between gap-3 border-b border-slate-100 py-3 text-left outline-none hover:bg-slate-50 focus-visible:bg-slate-50"
              >
                <span className="min-w-0">
                  <span className="block text-sm">{label}</span>
                  <span className="block truncate text-xs text-slate-400">{desc}</span>
                </span>
                <Headphones className="h-4 w-4 shrink-0 text-slate-300" />
              </button>
            </li>
          ))}
        </ul>

        <div className="mt-8 border-t border-slate-100 pt-5">
          <div className="flex items-start gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-700">
              <Palette className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <p className="text-sm font-medium">Tampilan &amp; Warna Aksen</p>
              <p className="text-xs text-slate-400">
                Pilih mode terang, gelap, atau ikuti sistem beserta warna aksen utama.
              </p>
            </div>
          </div>

          <div className="mt-4">
            <p className="text-xs font-medium text-slate-500">Mode Tema</p>
            <div className="mt-2 grid grid-cols-3 gap-2">
              {MODES.map((m) => {
                const Icon = m.icon;
                const active = themeMode === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setThemeMode(m.id)}
                    aria-pressed={active}
                    className={`flex h-10 items-center justify-center gap-2 rounded-lg border text-sm transition-colors ${
                      active
                        ? "border-slate-900 bg-slate-900 text-white"
                        : "border-slate-200 text-slate-600 hover:bg-slate-50"
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span className="truncate">{m.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="mt-4">
            <p className="text-xs font-medium text-slate-500">Warna Aksen</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {(Object.keys(ACCENT_PRESETS) as AccentPreset[]).map((key) => {
                const preset = ACCENT_PRESETS[key];
                const active = accentColor === key;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setAccentColor(key)}
                    aria-pressed={active}
                    className={`inline-flex h-9 items-center gap-2 rounded-lg border px-3 text-sm transition-colors ${
                      active
                        ? "border-slate-900 bg-slate-50 text-slate-900"
                        : "border-slate-200 text-slate-600 hover:bg-slate-50"
                    }`}
                  >
                    <span
                      className="h-3.5 w-3.5 shrink-0 rounded-full"
                      style={{ backgroundColor: preset.p }}
                    />
                    <span>{preset.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
