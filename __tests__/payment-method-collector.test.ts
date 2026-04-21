import {
  PaymentMethodCollectorError,
  collectPaymentMethodRates,
} from "../src/lib/rule-production/collect-payment-method-rates";

const activeRules = {
  version: "2026.04.12",
  countries: [{ code: "DE", name: "德国", flag: "🇩🇪", vat: 0.19 }],
  currencies: [{ code: "EUR", name: "欧元", symbol: "€" }],
  productTaxCategories: [],
  paymentMethods: [
    {
      id: "credit_card",
      name: "信用卡",
      providerKey: "paypal_expanded_checkout_cards",
      rate: 0.015,
      checkoutRate: 0.015,
      importTaxRate: 0.015,
    },
    { id: "wise", name: "Wise", providerKey: "wise", rate: 0.004, checkoutRate: 0.004, importTaxRate: 0.004 },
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

describe("payment method collector", () => {
  it("updates active payment methods and creates a patch draft", async () => {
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
          id: "snapshot_payment_1",
          sourceType: "payment_method_fee_table",
          sourceKey: "wise-fee-page",
          sourceUrl: "https://example.com/wise",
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
          id: "draft_payment_1",
          version: "2026.04.12-payment",
          status: "draft",
          content: "",
          validationSummary: "valid: 0 errors, 0 warnings",
          diffSummary: "patch keys: paymentMethods",
          generatedFromSnapshotIds: '["snapshot_payment_1"]',
          createdAt: new Date("2026-04-12T10:00:01.000Z"),
          updatedAt: new Date("2026-04-12T10:00:01.000Z"),
        }),
      },
    };

    const result = await collectPaymentMethodRates(
      {
        sourceKey: "wise-fee-page",
        sourceUrl: "https://example.com/wise",
        version: "2026.04.12-payment",
        rows: [
          {
            id: "wise",
            rate: 0.005,
          },
        ],
      },
      {
        db,
        now: new Date("2026-04-12T10:00:00.000Z"),
      }
    );

    expect(result.baseVersion).toBe("2026.04.12");
    expect(result.content.paymentMethods.find((item) => item.id === "wise")?.rate).toBe(0.005);
    expect(result.content.paymentMethods.find((item) => item.id === "credit_card")?.rate).toBe(0.015);
    expect(db.ruleDraft.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        version: "2026.04.12-payment",
        diffSummary: "patch keys: paymentMethods",
      }),
    });
  });

  it("rejects unknown payment method ids", async () => {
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
      collectPaymentMethodRates(
        {
          sourceKey: "unknown-job",
          rows: [
            {
              id: "missing_method",
              rate: 0.01,
            },
          ],
        },
        { db }
      )
    ).rejects.toThrow(
      new PaymentMethodCollectorError(
        "Unknown payment method ids in collector payload: missing_method"
      )
    );
  });

  it("updates payment methods by providerKey and carries fixed fees", async () => {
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
          id: "snapshot_payment_2",
          sourceType: "payment_method_fee_table",
          sourceKey: "paypal-fees",
          sourceUrl: "https://pep.paypal.com/us/business/fees",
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
          id: "draft_payment_2",
          version: "2026.04.12-paypal",
          status: "draft",
          content: "",
          validationSummary: "valid: 0 errors, 0 warnings",
          diffSummary: "patch keys: paymentMethods",
          generatedFromSnapshotIds: '["snapshot_payment_2"]',
          createdAt: new Date("2026-04-12T10:00:01.000Z"),
          updatedAt: new Date("2026-04-12T10:00:01.000Z"),
        }),
      },
    };

    const result = await collectPaymentMethodRates(
      {
        sourceKey: "paypal-fees",
        sourceUrl: "https://pep.paypal.com/us/business/fees",
        version: "2026.04.12-paypal",
        rows: [
          {
            id: "paypal_expanded_checkout_cards",
            rate: 0.0289,
            checkoutRate: 0.0289,
            importTaxRate: 0.0289,
            fixedFeeCurrency: "USD",
            checkoutFixedFee: 0.29,
          },
        ],
      },
      {
        db,
        now: new Date("2026-04-12T10:00:00.000Z"),
      }
    );

    const updatedMethod = result.content.paymentMethods.find((item) => item.id === "credit_card");
    expect(updatedMethod?.providerKey).toBe("paypal_expanded_checkout_cards");
    expect(updatedMethod?.rate).toBe(0.0289);
    expect(updatedMethod?.checkoutFixedFee).toBe(0.29);
    expect(updatedMethod?.fixedFeeCurrency).toBe("USD");
  });
});
