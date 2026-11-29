import { describe, expect, it } from "vitest";
import { resetMasterDataSchema } from "../validations/auth.schema";

describe("Reset Master Data Validation", () => {
  it("menerima PIN 6 digit dan konfirmasi RESET", () => {
    const result = resetMasterDataSchema.safeParse({ pin: "123456", konfirmasi: "RESET" });
    expect(result.success).toBe(true);
  });

  it("menolak PIN bukan 6 digit angka", () => {
    const result = resetMasterDataSchema.safeParse({ pin: "12ab56", konfirmasi: "RESET" });
    expect(result.success).toBe(false);
  });

  it("menolak konfirmasi yang tidak tepat", () => {
    const result = resetMasterDataSchema.safeParse({ pin: "123456", konfirmasi: "reset" });
    expect(result.success).toBe(false);
    expect(result.error?.errors[0]?.message).toContain("RESET");
  });
});
