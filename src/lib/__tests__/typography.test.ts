import { describe, expect, it } from "vitest";
import { TYPE_ROLES, TYPE_SCALE } from "../design/typography";

describe("Design system tipografi", () => {
  it("mempunyai delapan peran ukuran yang urut menaik", () => {
    expect(TYPE_ROLES).toHaveLength(8);
    const sizes = TYPE_ROLES.map((role) => TYPE_SCALE[role].size);
    expect(sizes).toEqual([...sizes].sort((a, b) => a - b));
  });

  it("memakai satu keluarga font dan ukuran body mobile yang tetap", () => {
    expect(TYPE_SCALE.body.size).toBe(14);
    expect(TYPE_SCALE["body-lg"].size).toBe(16);
    expect(TYPE_SCALE.display.size).toBe(28);
    for (const role of TYPE_ROLES) {
      expect(TYPE_SCALE[role].variable).toMatch(/^--fs-/);
      expect(TYPE_SCALE[role].lineHeight).toBeGreaterThan(TYPE_SCALE[role].size);
    }
  });
});
