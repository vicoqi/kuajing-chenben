import {
  FallbackRateCollectorError,
  collectFallbackRates,
} from "../src/lib/rule-production/collect-fallback-rates";

const activeRules = {
  version: "2026.04.12",
  countries: [{ code: "DE", name: "德国", flag: "🇩🇪", vat: 0.19 }],
  currencies: [
    { code: "EUR", name: "欧元", symbol: "€" },
    { code: "USD", name: "美元", symbol: "$" },
    { code: "GBP", name: "英镑", symbol: "£" },
  ],
  productTaxCategories: [],
  paymentMethods: [
    { id: "credit_card", name: "信用卡", rate: 0.015, checkoutRate: 0.015, importTaxRate: 0.015 },
  ],
  taxModes: [{ id: "arrival", name: "到件征税" }],
  dutyModes: [{ id: "policy", name: "按政策估算" }],
  clearanceProviders: [{ id: "policy_default", name: "政策默认", followPolicy: true }],
  hsDutyRates: { "4202": 0.08 },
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
  fallbackRates: { EUR: 1, USD: 1.08, GBP: 0.86 },
};

describe("fallback rate collector", () => {
  it("updates fallbackRates and keeps EUR at 1", async () => {
    const db = {
      ruleConfig: {
        findFirst: jest.fn().mockResolvedValue({
          id: "config_1",
          version: "2026.04.12",
          isActive: true,
          content: JSON.stringify(activeRules),
          createdAt: new Date("2026-04-12T09:00:00.000Z"),
          updatedAt: new Date("2026-04-12T09:00:00.000Z"),
        }),
      },
      sourceSnapshot: {
        create: jest.fn().mockResolvedValue({
          id: "snapshot_fx_1",
          sourceType: "fallback_rate_table",
          sourceKey: "ecb-exr",
          sourceUrl: "https://data-api.ecb.europa.eu/service/data",
          fetchedAt: new Date("2026-04-12T10:00:00.000Z"),
          status: "imported",
          rawContent: "",
          parsedContent: "",
          parseError: null,
          createdAt: new Date("2026-04-12T10:00:00.000Z"),
          updatedAt: new Date("2026-04-12T10:00:00.000Z"),
        }),
      },
      ruleDraft: {
        create: jest.fn().mockResolvedValue({
          id: "draft_fx_1",
          version: "fx-patch-1",
          status: "draft",
          content: "",
          validationSummary: "valid: 0 errors, 0 warnings",
          diffSummary: "patch keys: fallbackRates",
          generatedFromSnapshotIds: '["snapshot_fx_1"]',
          createdAt: new Date("2026-04-12T10:00:01.000Z"),
          updatedAt: new Date("2026-04-12T10:00:01.000Z"),
        }),
      },
    };

    const result = await collectFallbackRates(
      {
        sourceKey: "ecb-exr",
        sourceUrl: "https://data-api.ecb.europa.eu/service/data",
        version: "fx-patch-1",
        rows: [
          { code: "USD", rate: 1.1 },
          { code: "GBP", rate: 0.85 },
        ],
      },
      { db }
    );

    expect(result.content.fallbackRates.USD).toBe(1.1);
    expect(result.content.fallbackRates.GBP).toBe(0.85);
    expect(result.content.fallbackRates.EUR).toBe(1);
  });

  it("rejects invalid rates", async () => {
    const db = {
      ruleConfig: {
        findFirst: jest.fn().mockResolvedValue({
          id: "config_1",
          version: "2026.04.12",
          isActive: true,
          content: JSON.stringify(activeRules),
          createdAt: new Date("2026-04-12T09:00:00.000Z"),
          updatedAt: new Date("2026-04-12T09:00:00.000Z"),
        }),
      },
      sourceSnapshot: { create: jest.fn() },
      ruleDraft: { create: jest.fn() },
    };

    await expect(
      collectFallbackRates(
        {
          sourceKey: "ecb-exr",
          rows: [{ code: "USD", rate: 0 }],
        },
        { db }
      )
    ).rejects.toThrow(new FallbackRateCollectorError("Currency USD requires a valid positive rate"));
  });
});
