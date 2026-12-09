import { describe, expect, it } from "vitest";
import { cn, en, fa, faNumber, formatToman } from "@/lib/utils";

describe("digits and money", () => {
  it("renders Latin digits as Persian", () => {
    expect(fa(390)).toBe("۳۹۰");
    expect(fa("v1.2")).toBe("v۱.۲");
  });

  it("reads Persian and Arabic digits back", () => {
    expect(en("۰۹۱۲")).toBe("0912");
    expect(en("٠٩١٢")).toBe("0912");
  });

  it("groups thousands with the Persian separator", () => {
    expect(faNumber(12450000)).toBe("۱۲٬۴۵۰٬۰۰۰");
    expect(formatToman(12450000)).toBe("۱۲٬۴۵۰٬۰۰۰ تومان");
  });
});

describe("cn", () => {
  it("drops falsy values and keeps later classes", () => {
    expect(cn("a", false, undefined, "b")).toBe("a b");
    expect(cn(["a", null, ["b"]])).toBe("a b");
  });
});
