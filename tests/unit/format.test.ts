import { describe, expect, it } from "vitest";
import { money, plural } from "@/lib/format";

describe("money", () => {
  it.each([
    [20_000_000, "$20M"],
    [10_000_000, "$10M"],
    [22_000_000, "$22M"],
    [100_000_000, "$100M"],
    [1_000_000, "$1M"],
    [11_200_000, "$11.2M"],
    [18_500_000, "$18.5M"],
    [4_350_000, "$4.35M"],
    [2_250_000, "$2.25M"],
    [1_050_000, "$1.05M"],
    [999_999, "$1M"],
    [999_499, "$999K"],
    [865_000, "$865K"],
    [1_000, "$1K"],
    [500, "$500"],
  ])("money(%d) = %s", (n, s) => {
    expect(money(n)).toBe(s);
  });
});

describe("plural", () => {
  it("uses the singular for exactly one", () => {
    expect(plural(1, "unit")).toBe("1 unit");
    expect(plural(0, "unit")).toBe("0 units");
    expect(plural(3, "company", "companies")).toBe("3 companies");
    expect(plural(1, "listing broker")).toBe("1 listing broker");
  });
});
