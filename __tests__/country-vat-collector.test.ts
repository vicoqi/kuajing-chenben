import {
  CountryVatCollectorError,
  collectCountryVatRates,
} from "../src/lib/rule-production/collect-country-vat-rates";

const activeRules = {
  version: "2026.04.12",
  countries: [
    { code: "DE", name: "德国", flag: "🇩🇪", vat: 0.19, vatRule: { defaultVat: 0.19, categoryRates: {} } },
    { code: "FR", name: "法国", flag: "🇫🇷", vat: 0.2, vatRule: { defaultVat: 0.2, categoryRates: {} } },
  ],
  currencies: [{ code: "EUR", name: "欧元", symbol: "€" }],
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
  fallbackRates: { EUR: 1 },
};

describe("country VAT collector", () => {
  it("updates active countries and creates a patch draft", async () => {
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
          id: "snapshot_vat_1",
          sourceType: "country_vat_table",
          sourceKey: "vat-table",
          sourceUrl: "https://example.com/vat",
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
          id: "draft_vat_1",
          version: "2026.04.12-vat",
          status: "draft",
          content: "",
          validationSummary: "valid: 0 errors, 0 warnings",
          diffSummary: "patch keys: countries",
          generatedFromSnapshotIds: '["snapshot_vat_1"]',
          createdAt: new Date("2026-04-12T10:00:01.000Z"),
          updatedAt: new Date("2026-04-12T10:00:01.000Z"),
        }),
      },
    };

    const result = await collectCountryVatRates(
      {
        sourceKey: "vat-table",
        sourceUrl: "https://example.com/vat",
        version: "2026.04.12-vat",
        rows: [
          {
            code: "DE",
            vat: 0.2,
          },
        ],
      },
      {
        db,
        now: new Date("2026-04-12T10:00:00.000Z"),
      }
    );

    expect(result.baseVersion).toBe("2026.04.12");
    expect(result.content.countries.find((item) => item.code === "DE")?.vat).toBe(0.2);
    expect(result.content.countries.find((item) => item.code === "DE")?.vatRule?.defaultVat).toBe(0.2);
    expect(result.content.countries.find((item) => item.code === "FR")?.vat).toBe(0.2);
    expect(db.ruleDraft.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        version: "2026.04.12-vat",
        diffSummary: "patch keys: countries",
      }),
    });
  });

  it("rejects unknown country codes", async () => {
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
        create: jest.fn(),
      },
      ruleDraft: {
        create: jest.fn(),
      },
    };

    await expect(
      collectCountryVatRates(
        {
          sourceKey: "unknown-vat-job",
          rows: [
            {
              code: "ZZ",
              vat: 0.2,
            },
          ],
        },
        { db }
      )
    ).rejects.toThrow(
      new CountryVatCollectorError("Unknown country codes in VAT collector payload: ZZ")
    );
  });
});
