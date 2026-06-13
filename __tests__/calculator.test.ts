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
    expect(result.breakdown).toHaveLength(7);
    expect(result.vatRate).toBe(0.19);
  });

  it("adds other fulfillment fee to total cost without affecting tax calculation", () => {
    const base = calculate({
      rules,
      itemValue: 100,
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

    const withOtherFee = calculate({
      rules,
      itemValue: 100,
      shipping: 10,
      otherFulfillmentFee: 5,
      currency: "EUR",
      country: "DE",
      paymentMethod: "credit_card",
      taxMode: "arrival",
      dutyMode: "policy",
      clearanceProvider: "policy_default",
      calculationDate: "2026-03-01",
      rates,
    });

    expect(withOtherFee.otherFulfillmentFee).toBe(5);
    expect(withOtherFee.vat).toBe(base.vat);
    expect(withOtherFee.totalEUR).toBeCloseTo(base.totalEUR + 5, 6);
    expect(withOtherFee.breakdown.at(-1)?.label).toBe("其他履约费用");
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

  it("supports policy control over whether shipping enters VAT base", () => {
    const localRules: RulesConfig = {
      ...rules,
      policyTimeline: rules.policyTimeline.map((policy) => ({
        ...policy,
        vatBaseIncludesShipping: false,
      })),
    };

    const result = calculate({
      rules: localRules,
      itemValue: 100,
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

    expect(result.vatBaseEUR).toBeCloseTo(103, 6);
  });

  it("includes payment fixed fees in total cost", () => {
    const localRules: RulesConfig = {
      ...rules,
      paymentMethods: rules.paymentMethods.map((method) =>
        method.id === "credit_card"
          ? {
              ...method,
              rate: 0,
              checkoutRate: 0,
              importTaxRate: 0,
              fixedFeeCurrency: "USD",
              checkoutFixedFee: 1.08,
              importTaxFixedFee: 0,
            }
          : method
      ),
    };

    const result = calculate({
      rules: localRules,
      itemValue: 100,
      shipping: 0,
      currency: "EUR",
      country: "DE",
      paymentMethod: "credit_card",
      taxMode: "arrival",
      dutyMode: "policy",
      clearanceProvider: "policy_default",
      calculationDate: "2026-03-01",
      rates,
    });

    expect(result.paymentCostEUR).toBeCloseTo(1, 6);
  });

  it("returns warnings when key rules are not matched", () => {
    const result = calculate({
      rules,
      itemValue: 100,
      shipping: 10,
      currency: "XXX",
      country: "ZZ",
      paymentMethod: "missing_payment",
      taxMode: "arrival",
      dutyMode: "hs_code",
      hsCode: "999999",
      clearanceProvider: "missing_clearance",
      calculationDate: "2025-01-01",
      rates,
    });

    expect(result.warnings.map((warning) => warning.code)).toEqual(
      expect.arrayContaining([
        "country_not_found",
        "payment_method_not_found",
        "currency_rate_not_found",
        "hs_rate_not_found",
        "policy_not_matched",
        "clearance_provider_not_found",
      ])
    );
  });

  it("uses versioned HS duty rules based on calculation date", () => {
    const localRules: RulesConfig = {
      ...rules,
      hsDutyRules: [
        {
          effectiveFrom: "2026-01-01",
          effectiveTo: "2026-06-30",
          rates: { "4202": 0.08 },
        },
        {
          effectiveFrom: "2026-07-01",
          rates: { "4202": 0.12 },
        },
      ],
    };

    const before = calculate({
      rules: localRules,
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

    const after = calculate({
      rules: localRules,
      itemValue: 200,
      shipping: 20,
      currency: "EUR",
      country: "DE",
      paymentMethod: "credit_card",
      taxMode: "arrival",
      dutyMode: "hs_code",
      hsCode: "420200",
      clearanceProvider: "policy_default",
      calculationDate: "2026-08-01",
      rates,
    });

    expect(before.dutyRate).toBe(0.08);
    expect(after.dutyRate).toBe(0.12);
  });

  it("returns warning when versioned HS rules do not exactly match date", () => {
    const localRules: RulesConfig = {
      ...rules,
      hsDutyRules: [
        {
          effectiveFrom: "2026-07-01",
          rates: { "4202": 0.12 },
        },
      ],
    };

    const result = calculate({
      rules: localRules,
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

    expect(result.dutyRate).toBe(0.12);
    expect(result.warnings.map((warning) => warning.code)).toContain(
      "hs_rule_version_not_matched"
    );
  });

  it("uses product tax category VAT override when configured", () => {
    const localRules: RulesConfig = {
      ...rules,
      productTaxCategories: [
        { id: "books", name: "图书" },
      ],
      countries: rules.countries.map((country) =>
        country.code === "DE"
          ? {
              ...country,
              vatRule: {
                defaultVat: country.vat,
                categoryRates: { books: 0.07 },
              },
            }
          : country
      ),
    };

    const result = calculate({
      rules: localRules,
      itemValue: 100,
      shipping: 10,
      currency: "EUR",
      country: "DE",
      productTaxCategoryId: "books",
      paymentMethod: "credit_card",
      taxMode: "arrival",
      dutyMode: "policy",
      clearanceProvider: "policy_default",
      calculationDate: "2026-03-01",
      rates,
    });

    expect(result.productTaxCategoryName).toBe("图书");
    expect(result.vatRate).toBe(0.07);
    expect(result.warnings.map((warning) => warning.code)).not.toContain(
      "vat_category_rate_not_found"
    );
  });

  it("returns warning when selected product tax category has no country VAT override", () => {
    const localRules: RulesConfig = {
      ...rules,
      productTaxCategories: [
        { id: "books", name: "图书" },
      ],
      countries: rules.countries.map((country) =>
        country.code === "DE"
          ? {
              ...country,
              vatRule: {
                defaultVat: country.vat,
                categoryRates: {},
              },
            }
          : country
      ),
    };

    const result = calculate({
      rules: localRules,
      itemValue: 100,
      shipping: 10,
      currency: "EUR",
      country: "DE",
      productTaxCategoryId: "books",
      paymentMethod: "credit_card",
      taxMode: "arrival",
      dutyMode: "policy",
      clearanceProvider: "policy_default",
      calculationDate: "2026-03-01",
      rates,
    });

    expect(result.vatRate).toBe(0.19);
    expect(result.warnings.map((warning) => warning.code)).toContain(
      "vat_category_rate_not_found"
    );
  });

  // --- Confidence + cost range ---

  it("marks policy-default duty above threshold as low confidence with a range", () => {
    const result = calculate({
      rules,
      itemValue: 200,
      shipping: 20,
      currency: "EUR",
      country: "DE",
      paymentMethod: "credit_card",
      taxMode: "arrival",
      dutyMode: "policy",
      clearanceProvider: "policy_default",
      calculationDate: "2026-03-01",
      rates,
    });

    expect(result.dutyRange.confidence).toBe("low");
    expect(result.dutyRange.min).toBe(0);
    expect(result.dutyRange.max).toBeGreaterThan(result.duty);
    expect(result.overallConfidence).toBe("low");
    expect(result.totalEURMin).toBeLessThan(result.totalEUR);
    expect(result.totalEURMax).toBeGreaterThan(result.totalEUR);
  });

  it("rates duty high confidence when below threshold (no guess)", () => {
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

    expect(result.dutyRange.confidence).toBe("high");
    expect(result.dutyRange.min).toBe(0);
    expect(result.dutyRange.max).toBe(0);
    expect(result.overallConfidence).toBe("high");
  });

  it("rates HS-code-matched duty as medium with a prefix-length-scaled band", () => {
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

    expect(result.dutyRange.confidence).toBe("medium");
    expect(result.dutyRange.min).toBeLessThan(result.duty);
    expect(result.dutyRange.max).toBeGreaterThan(result.duty);
  });

  it("keeps the cascade correct: point estimate sits inside the range", () => {
    // The policy-duty range [0, base*cap] is intentionally asymmetric (the 5%
    // guess skews low within the 0–12% plausible band), so the point estimate is
    // NOT the range midpoint. What must hold: total point ∈ [totalMin, totalMax]
    // and VAT/payment rows track duty at both extremes.
    const result = calculate({
      rules,
      itemValue: 200,
      shipping: 20,
      currency: "EUR",
      country: "DE",
      paymentMethod: "credit_card",
      taxMode: "arrival",
      dutyMode: "policy",
      clearanceProvider: "policy_default",
      calculationDate: "2026-03-01",
      rates,
    });

    expect(result.totalEURMin).toBeLessThanOrEqual(result.totalEUR);
    expect(result.totalEUR).toBeLessThanOrEqual(result.totalEURMax);
  });

  it("propagates duty range through VAT and payment rows", () => {
    const result = calculate({
      rules,
      itemValue: 200,
      shipping: 20,
      currency: "EUR",
      country: "DE",
      paymentMethod: "credit_card",
      taxMode: "arrival",
      dutyMode: "policy",
      clearanceProvider: "policy_default",
      calculationDate: "2026-03-01",
      rates,
    });

    const dutyRow = result.breakdown.find((item) =>
      item.label.startsWith("欧盟关税")
    );
    const vatRow = result.breakdown.find((item) =>
      item.label.startsWith("欧盟增值税")
    );

    expect(dutyRow?.amountEURMin).toBe(0);
    expect(vatRow?.amountEURMin).toBeLessThan(vatRow?.amountEUR ?? Infinity);
    expect(vatRow?.amountEURMax).toBeGreaterThan(vatRow?.amountEUR ?? -Infinity);
  });

  it("forces low confidence and exposes range when currency rate is missing", () => {
    const result = calculate({
      rules,
      itemValue: 100,
      shipping: 10,
      currency: "XXX",
      country: "DE",
      paymentMethod: "credit_card",
      taxMode: "arrival",
      dutyMode: "policy",
      clearanceProvider: "policy_default",
      calculationDate: "2026-03-01",
      rates,
    });

    expect(result.warnings.map((w) => w.code)).toContain(
      "currency_rate_not_found"
    );
    expect(result.overallConfidence).toBe("low");
  });
});
