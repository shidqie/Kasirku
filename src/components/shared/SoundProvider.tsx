"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";

export type SoundType = "success" | "error" | "info" | "click" | "scan" | "cash";

interface SoundContextValue {
  /** Apakah suara feedback sedang aktif. */
  enabled: boolean;
  /** Ubah status suara dan simpan ke localStorage. */
  setEnabled: (value: boolean) => void;
  /** Balik status suara. */
  toggle: () => void;
  /** Volume suara feedback (0 - 1). */
  volume: number;
  /** Ubah volume dan simpan ke localStorage. */
  setVolume: (value: number) => void;
  /** Mainkan suara feedback. Tidak melakukan apa pun jika suara nonaktif. */
  play: (type: SoundType) => void;
}

const STORAGE_KEY = "kasirku_sound_enabled";
const VOLUME_STORAGE_KEY = "kasirku_sound_volume";

const SoundContext = createContext<SoundContextValue>({
  enabled: true,
  setEnabled: () => {},
  toggle: () => {},
  volume: 1,
  setVolume: () => {},
  play: () => {},
});

/** Satu AudioContext dipakai bersama agar tidak membuka banyak context. */
let sharedAudioContext: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const Ctor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!Ctor) return null;

  if (!sharedAudioContext || sharedAudioContext.state === "closed") {
    sharedAudioContext = new Ctor();
  }
  return sharedAudioContext;
}

export interface ToneOptions {
  frequency: number;
  duration: number;
  startAt?: number;
  endFrequency?: number;
  type?: OscillatorType;
  volume?: number;
}

/** Pola nada untuk setiap feedback. Diekspor agar bisa diuji tanpa AudioContext. */
export const SOUND_PATTERNS: Record<SoundType, ToneOptions[]> = {
  success: [
    { frequency: 880, duration: 0.09, volume: 0.1 },
    { frequency: 1318.5, duration: 0.13, startAt: 0.09, volume: 0.1 },
  ],
  error: [
    { frequency: 330, duration: 0.12, type: "triangle", volume: 0.11 },
    { frequency: 220, duration: 0.18, startAt: 0.12, type: "triangle", volume: 0.11 },
  ],
  info: [{ frequency: 660, duration: 0.09, volume: 0.08 }],
  click: [{ frequency: 520, duration: 0.04, volume: 0.05 }],
  scan: [{ frequency: 1046.5, duration: 0.11, volume: 0.16 }],
  // "Ka-ching" saat transaksi / pembayaran selesai.
  cash: [
    { frequency: 987.77, duration: 0.07, type: "triangle", volume: 0.12 },
    { frequency: 1318.5, duration: 0.16, startAt: 0.07, type: "triangle", volume: 0.13 },
    { frequency: 1760, duration: 0.18, startAt: 0.13, volume: 0.07 },
  ],
};

export function getSoundNotes(type: SoundType): ToneOptions[] {
  return SOUND_PATTERNS[type] ?? [];
}

/** Skala volume nada terhadap volume global (0 - 1). */
export function scaleVolume(base: number, volume: number): number {
  return Math.max(0, base) * Math.min(1, Math.max(0, volume));
}

function playTone(ctx: AudioContext, options: ToneOptions) {
  const {
    frequency,
    duration,
    startAt = 0,
    endFrequency,
    type = "sine",
    volume = 0.12,
  } = options;

  const now = ctx.currentTime + startAt;
  const oscillator = ctx.createOscillator();
  const gain = ctx.createGain();

  oscillator.type = type;
  oscillator.frequency.setValueAtTime(frequency, now);
  if (endFrequency) {
    oscillator.frequency.exponentialRampToValueAtTime(
      endFrequency,
      now + duration
    );
  }

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(volume, now + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

  oscillator.connect(gain);
  gain.connect(ctx.destination);
  oscillator.start(now);
  oscillator.stop(now + duration + 0.03);
}

function playSound(type: SoundType, volume: number) {
  if (volume <= 0) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  if (ctx.state === "suspended") {
    ctx.resume().catch(() => {});
  }

  for (const note of getSoundNotes(type)) {
    playTone(ctx, { ...note, volume: scaleVolume(note.volume ?? 0.12, volume) });
  }
}

export function SoundProvider({ children }: { children: React.ReactNode }) {
  const [enabled, setEnabledState] = useState<boolean>(true);
  const [volume, setVolumeState] = useState<number>(1);
  const enabledRef = useRef<boolean>(true);
  const volumeRef = useRef<number>(1);

  // Baca preferensi tersimpan saat pertama kali mount.
  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved === "false") {
        enabledRef.current = false;
        setEnabledState(false);
      } else if (saved === "true") {
        enabledRef.current = true;
        setEnabledState(true);
      }

      const rawVolume = localStorage.getItem(VOLUME_STORAGE_KEY);
      if (rawVolume !== null && rawVolume !== "") {
        const savedVolume = Number(rawVolume);
        if (Number.isFinite(savedVolume) && savedVolume >= 0 && savedVolume <= 1) {
          volumeRef.current = savedVolume;
          setVolumeState(savedVolume);
        }
      }
    } catch {
      // abaikan error storage
    }
  }, []);

  const setEnabled = useCallback((value: boolean) => {
    enabledRef.current = value;
    setEnabledState(value);
    try {
      localStorage.setItem(STORAGE_KEY, String(value));
    } catch {
      // abaikan error storage
    }
  }, []);

  const toggle = useCallback(() => {
    setEnabled(!enabledRef.current);
  }, [setEnabled]);

  const setVolume = useCallback((value: number) => {
    const clamped = Math.min(1, Math.max(0, Number.isFinite(value) ? value : 1));
    volumeRef.current = clamped;
    setVolumeState(clamped);
    try {
      localStorage.setItem(VOLUME_STORAGE_KEY, String(clamped));
    } catch {
      // abaikan error storage
    }
  }, []);

  const play = useCallback((type: SoundType) => {
    if (!enabledRef.current) return;
    playSound(type, volumeRef.current);
  }, []);

  return (
    <SoundContext.Provider value={{ enabled, setEnabled, toggle, volume, setVolume, play }}>
      {children}
    </SoundContext.Provider>
  );
}

export function useSound(): SoundContextValue {
  return useContext(SoundContext);
}
