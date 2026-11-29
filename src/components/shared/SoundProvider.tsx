"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";

export type SoundType = "success" | "error" | "info" | "click" | "scan";

interface SoundContextValue {
  /** Apakah suara feedback sedang aktif. */
  enabled: boolean;
  /** Ubah status suara dan simpan ke localStorage. */
  setEnabled: (value: boolean) => void;
  /** Balik status suara. */
  toggle: () => void;
  /** Mainkan suara feedback. Tidak melakukan apa pun jika suara nonaktif. */
  play: (type: SoundType) => void;
}

const STORAGE_KEY = "kasirku_sound_enabled";

const SoundContext = createContext<SoundContextValue>({
  enabled: true,
  setEnabled: () => {},
  toggle: () => {},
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

interface ToneOptions {
  frequency: number;
  duration: number;
  startAt?: number;
  endFrequency?: number;
  type?: OscillatorType;
  volume?: number;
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

function playSound(type: SoundType) {
  const ctx = getAudioContext();
  if (!ctx) return;

  if (ctx.state === "suspended") {
    ctx.resume().catch(() => {});
  }

  switch (type) {
    case "success":
      // Nada naik: berhasil / tersimpan.
      playTone(ctx, { frequency: 880, duration: 0.09, volume: 0.1 });
      playTone(ctx, {
        frequency: 1318.5,
        duration: 0.13,
        startAt: 0.09,
        volume: 0.1,
      });
      break;
    case "error":
      // Nada turun: gagal / ditolak.
      playTone(ctx, {
        frequency: 330,
        duration: 0.12,
        type: "triangle",
        volume: 0.11,
      });
      playTone(ctx, {
        frequency: 220,
        duration: 0.18,
        startAt: 0.12,
        type: "triangle",
        volume: 0.11,
      });
      break;
    case "info":
      playTone(ctx, { frequency: 660, duration: 0.09, volume: 0.08 });
      break;
    case "click":
      playTone(ctx, { frequency: 520, duration: 0.04, volume: 0.05 });
      break;
    case "scan":
      // Sama dengan beep scanner barcode.
      playTone(ctx, { frequency: 1046.5, duration: 0.11, volume: 0.16 });
      break;
  }
}

export function SoundProvider({ children }: { children: React.ReactNode }) {
  const [enabled, setEnabledState] = useState<boolean>(true);
  const enabledRef = useRef<boolean>(true);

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

  const play = useCallback((type: SoundType) => {
    if (!enabledRef.current) return;
    playSound(type);
  }, []);

  return (
    <SoundContext.Provider value={{ enabled, setEnabled, toggle, play }}>
      {children}
    </SoundContext.Provider>
  );
}

export function useSound(): SoundContextValue {
  return useContext(SoundContext);
}
