import { fetchRates, convert, clearCache } from "../src/lib/rates";
import type { FallbackRates } from "../src/types";

const fallback: FallbackRates = { EUR: 1, CNY: 7.85, USD: 1.08, GBP: 0.86 };

describe("rates", () => {
  beforeEach(() => clearCache());

  it("fetchRates returns rates", async () => {
    const result = await fetchRates(fallback);
    expect(result.rates).toBeDefined();
    expect(result.rates.EUR).toBe(1);
  });

  it("convert returns same amount for same currency", () => {
    expect(convert(100, "EUR", "EUR", fallback)).toBe(100);
  });

  it("convert EUR to CNY", () => {
    expect(convert(100, "EUR", "CNY", fallback)).toBeCloseTo(785, 0);
  });
});
