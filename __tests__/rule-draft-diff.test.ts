import { diffRuleConfig } from "../src/lib/rule-production/diff-rule-config";
import type { RulesConfig } from "../src/types";

const baseRules: RulesConfig = {
  version: "2026.04.21",
  countries: [
    { code: "DE", name: "Germany", flag: "🇩🇪", vat: 0.19, vatRule: { defaultVat: 0.19, categoryRates: {} } },
    { code: "FR", name: "France", flag: "🇫🇷", vat: 0.2, vatRule: { defaultVat: 0.2, categoryRates: {} } },
  ],
  currencies: [{ code: "EUR", name: "Euro", symbol: "€" }],
  productTaxCategories: [],
  paymentMethods: [
    {
      id: "wise",
      name: "Wise",
      providerKey: "wise",
      rate: 0.004,
      checkoutRate: 0.004,
      importTaxRate: 0.004,
      fixedFeeCurrency: "EUR",
      fixedFee: 0,
      checkoutFixedFee: 0,
      importTaxFixedFee: 0,
    },
  ],
  taxModes: [{ id: "arrival", name: "到件征税" }],
  dutyModes: [{ id: "policy", name: "按政策估算" }],
  clearanceProviders: [{ id: "policy_default", name: "政策默认", followPolicy: true }],
  hsDutyRates: { "4202": 0.08 },
  hsDutyRules: [],
  dutyThresholdEUR: 150,
  dutyRate: 0.05,
  customsFeeEUR: 3,
  policyTimeline: [
    {
      effectiveFrom: "2026-01-01",
      thresholdBasis: "item_only",
      dutyThresholdEUR: 150,
      dutyRateAboveThreshold: 0.05,
      dutyBaseIncludesShipping: true,
      smallParcelMaxItemValueEUR: 150,
      smallParcelFixedDutyEUR: 0,
      customsClearanceFeeArrivalEUR: 3,
      customsClearanceFeeIossEUR: 0,
      vatBaseIncludesShipping: true,
      vatBaseIncludesCustomsClearanceFee: true,
    },
  ],
  fallbackRates: {
    EUR: 1,
    USD: 1.1,
  },
};

describe("rule draft diff", () => {
  it("extracts VAT, payment method, and fallback rate changes", () => {
    const nextRules: RulesConfig = {
      ...baseRules,
      countries: [
        { code: "DE", name: "Germany", flag: "🇩🇪", vat: 0.2, vatRule: { defaultVat: 0.2, categoryRates: {} } },
        baseRules.countries[1],
      ],
      paymentMethods: [
        {
          ...baseRules.paymentMethods[0],
          rate: 0.005,
          checkoutRate: 0.005,
          importTaxRate: 0.005,
        },
      ],
      fallbackRates: {
        ...baseRules.fallbackRates,
        USD: 1.08,
      },
    };

    const diff = diffRuleConfig(baseRules, nextRules);

    expect(diff.hasChanges).toBe(true);
    expect(diff.summary).toBe("VAT 1 项 | 支付 1 项 | 汇率 1 项");
    expect(diff.vatChanges).toEqual([
      {
        key: "DE",
        label: "DE VAT",
        before: "19%",
        after: "20%",
      },
    ]);
    expect(diff.paymentMethodChanges[0]).toEqual(
      expect.objectContaining({
        key: "wise",
        label: "Wise",
        before: "configured",
        after: "configured",
        details: expect.arrayContaining([
          "rate: 0.40% -> 0.50%",
          "checkoutRate: 0.40% -> 0.50%",
          "importTaxRate: 0.40% -> 0.50%",
        ]),
      })
    );
    expect(diff.fallbackRateChanges).toEqual([
      {
        key: "USD",
        label: "USD 汇率",
        before: "1.1",
        after: "1.08",
      },
    ]);
  });

  it("returns no changes when draft matches active rules", () => {
    const diff = diffRuleConfig(baseRules, baseRules);

    expect(diff.hasChanges).toBe(false);
    expect(diff.summary).toBe("无关键字段变化");
    expect(diff.vatChanges).toEqual([]);
    expect(diff.paymentMethodChanges).toEqual([]);
    expect(diff.fallbackRateChanges).toEqual([]);
  });
});
