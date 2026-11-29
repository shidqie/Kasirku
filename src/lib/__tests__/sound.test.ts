import { describe, expect, it } from "vitest";
import {
  SOUND_EVENTS,
  SOUND_PATTERNS,
  getSoundCooldown,
  getSoundNotes,
  scaleVolume,
  type SoundType,
} from "@/components/shared/SoundProvider";

const ALL_TYPES = Object.keys(SOUND_PATTERNS) as SoundType[];
const EVENT_TYPES = SOUND_EVENTS.map((event) => event.type);

describe("sound feedback patterns", () => {
  it("menyediakan delapan feedback yang diminta", () => {
    expect(EVENT_TYPES).toEqual([
      "click",
      "productAdded",
      "scanSuccess",
      "scanNotFound",
      "transactionSuccess",
      "paymentSuccess",
      "stockEmpty",
      "transactionCancelled",
    ]);
  });

  it("memiliki pola untuk setiap jenis suara", () => {
    for (const type of ALL_TYPES) {
      expect(getSoundNotes(type).length).toBeGreaterThan(0);
    }
  });

  it("semua nada valid, pendek, dan tidak terlalu keras", () => {
    for (const type of ALL_TYPES) {
      for (const note of getSoundNotes(type)) {
        expect(note.frequency).toBeGreaterThan(0);
        expect(note.duration).toBeGreaterThan(0);
        expect(note.duration).toBeLessThan(0.4);
        expect(note.volume).toBeGreaterThan(0);
        expect(note.volume).toBeLessThanOrEqual(0.16);
      }
    }
  });

  it("setiap feedback memiliki karakter yang berbeda", () => {
    const signatures = EVENT_TYPES.map((type) =>
      getSoundNotes(type)
        .map((note) => `${note.frequency}:${note.type ?? "sine"}`)
        .join("|")
    );
    expect(new Set(signatures).size).toBe(signatures.length);
  });

  it("suara sukses naik, sedangkan gagal/batal turun", () => {
    const ascending = (type: SoundType) => {
      const notes = getSoundNotes(type);
      return notes[notes.length - 1].frequency > notes[0].frequency;
    };
    expect(ascending("productAdded")).toBe(true);
    expect(ascending("transactionSuccess")).toBe(true);
    expect(ascending("paymentSuccess")).toBe(true);
    expect(ascending("scanNotFound")).toBe(false);
    expect(ascending("stockEmpty")).toBe(false);
    expect(ascending("transactionCancelled")).toBe(false);
  });

  it("mengembalikan array kosong untuk jenis suara yang tidak dikenal", () => {
    expect(getSoundNotes("unknown" as SoundType)).toEqual([]);
  });
});

describe("cooldown suara", () => {
  it("memberi jeda lebih lama pada scan daripada klik", () => {
    expect(getSoundCooldown("scanSuccess")).toBeGreaterThan(getSoundCooldown("click"));
    expect(getSoundCooldown("scanSuccess")).toBeGreaterThanOrEqual(250);
  });

  it("memberi jeda pada semua feedback", () => {
    for (const type of EVENT_TYPES) {
      expect(getSoundCooldown(type)).toBeGreaterThan(0);
    }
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
