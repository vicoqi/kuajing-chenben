import { calculate } from "../src/lib/calculator";
import type { RulesConfig, FallbackRates } from "../src/types";
import rulesJson from "../data/rules.json";

const rules = rulesJson as unknown as RulesConfig;
const rates: FallbackRates = rules.fallbackRates;

describe("calculator", () => {
  it("calculates basic CNY item with arrival tax mode", () => {
    const result = calculate({
      rules,
      itemValue: 100,
      shipping: 0,
      currency: "CNY",
      country: "DE",
      paymentMethod: "credit_card",
      taxMode: "arrival",
      dutyMode: "policy",
      clearanceProvider: "policy_default",
      calculationDate: "2026-03-01",
      rates,
    });

    expect(result.totalEUR).toBeGreaterThan(0);
    expect(result.currency).toBe("CNY");
    expect(result.breakdown).toHaveLength(6);
    expect(result.vatRate).toBe(0.19);
  });

  it("returns zero duty when item below threshold in pre-July policy", () => {
    const result = calculate({
      rules,
      itemValue: 50,
      shipping: 10,
      currency: "EUR",
      country: "DE",
      paymentMethod: "credit_card",
      taxMode: "arrival",
      dutyMode: "policy",
      clearanceProvider: "policy_default",
      calculationDate: "2026-03-01",
      rates,
    });

    expect(result.dutyAdValoremEUR).toBe(0);
  });

  it("applies fixed duty for small parcels in post-July policy", () => {
    const result = calculate({
      rules,
      itemValue: 50,
      shipping: 10,
      currency: "EUR",
      country: "DE",
      paymentMethod: "credit_card",
      taxMode: "arrival",
      dutyMode: "policy",
      clearanceProvider: "policy_default",
      calculationDate: "2026-08-01",
      rates,
    });

    expect(result.dutyFixedEUR).toBe(2);
  });

  it("uses manual duty rate when dutyMode is manual_rate", () => {
    const result = calculate({
      rules,
      itemValue: 200,
      shipping: 20,
      currency: "EUR",
      country: "DE",
      paymentMethod: "credit_card",
      taxMode: "arrival",
      dutyMode: "manual_rate",
      manualDutyRate: "10",
      clearanceProvider: "policy_default",
      calculationDate: "2026-03-01",
      rates,
    });

    expect(result.dutyRate).toBe(0.10);
    expect(result.dutyRateSource).toBe("manual_rate");
  });

  it("matches HS code duty rate", () => {
    const result = calculate({
      rules,
      itemValue: 200,
      shipping: 20,
      currency: "EUR",
      country: "DE",
      paymentMethod: "credit_card",
      taxMode: "arrival",
      dutyMode: "hs_code",
      hsCode: "420200",
      clearanceProvider: "policy_default",
      calculationDate: "2026-03-01",
      rates,
    });

    expect(result.dutyRate).toBe(0.08);
    expect(result.dutyRateSource).toBe("hs_code");
    expect(result.hsMatchedPrefix).toBe("4202");
  });

  it("uses IOSS tax mode correctly", () => {
    const result = calculate({
      rules,
      itemValue: 100,
      shipping: 10,
      currency: "EUR",
      country: "DE",
      paymentMethod: "credit_card",
      taxMode: "ioss",
      dutyMode: "policy",
      clearanceProvider: "policy_default",
      calculationDate: "2026-03-01",
      rates,
    });

    expect(result.taxMode).toBe("ioss");
    expect(result.customsFee).toBe(0);
  });
});
