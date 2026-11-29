import { describe, expect, it } from "vitest";
import {
  SOUND_PATTERNS,
  getSoundNotes,
  scaleVolume,
  type SoundType,
} from "@/components/shared/SoundProvider";

const ALL_TYPES: SoundType[] = ["success", "error", "info", "click", "scan", "cash"];

describe("sound feedback patterns", () => {
  it("memiliki pola untuk setiap jenis suara", () => {
    for (const type of ALL_TYPES) {
      expect(getSoundNotes(type).length).toBeGreaterThan(0);
    }
  });

  it("semua nada memiliki frekuensi, durasi, dan volume yang valid", () => {
    for (const type of ALL_TYPES) {
      for (const note of getSoundNotes(type)) {
        expect(note.frequency).toBeGreaterThan(0);
        expect(note.duration).toBeGreaterThan(0);
        expect(note.volume).toBeGreaterThan(0);
        expect(note.volume).toBeLessThanOrEqual(1);
      }
    }
  });

  it("suara sukses naik dan suara error turun", () => {
    const success = getSoundNotes("success");
    const error = getSoundNotes("error");

    expect(success[success.length - 1].frequency).toBeGreaterThan(success[0].frequency);
    expect(error[error.length - 1].frequency).toBeLessThan(error[0].frequency);
  });

  it("suara cash adalah nada bertahap untuk transaksi selesai", () => {
    const cash = SOUND_PATTERNS.cash;
    expect(cash).toHaveLength(3);
    expect(cash[1].startAt ?? 0).toBeGreaterThan(cash[0].startAt ?? 0);
    expect(cash[2].startAt ?? 0).toBeGreaterThan(cash[1].startAt ?? 0);
  });

  it("mengembalikan array kosong untuk jenis suara yang tidak dikenal", () => {
    expect(getSoundNotes("unknown" as SoundType)).toEqual([]);
  });
});

describe("scaleVolume", () => {
  it("mengembalikan volume dasar saat volume global 1", () => {
    expect(scaleVolume(0.5, 1)).toBe(0.5);
  });

  it("mengembalikan 0 saat volume global 0", () => {
    expect(scaleVolume(0.5, 0)).toBe(0);
  });

  it("menskalakan secara linier", () => {
    expect(scaleVolume(0.2, 0.5)).toBeCloseTo(0.1);
  });

  it("membatasi nilai di luar rentang 0 - 1", () => {
    expect(scaleVolume(0.5, -1)).toBe(0);
    expect(scaleVolume(0.5, 2)).toBe(0.5);
    expect(scaleVolume(-0.5, 1)).toBe(0);
  });
});
