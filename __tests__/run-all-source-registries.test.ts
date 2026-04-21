import { runAllSourceRegistries } from "../src/lib/rule-production/run-all-source-registries";

const activeRules = {
  version: "2026.04.12",
  countries: [{ code: "DE", name: "德国", flag: "🇩🇪", vat: 0.19, vatRule: { defaultVat: 0.19, categoryRates: {} } }],
  currencies: [{ code: "EUR", name: "欧元", symbol: "€" }],
  productTaxCategories: [],
  paymentMethods: [
    { id: "credit_card", name: "信用卡", rate: 0.015, checkoutRate: 0.015, importTaxRate: 0.015 },
    { id: "wise", name: "Wise", rate: 0.004, checkoutRate: 0.004, importTaxRate: 0.004 },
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

describe("run all source registries", () => {
  it("runs all enabled sources and aggregates success/failure", async () => {
    const db = {
      sourceRegistry: {
        findMany: jest.fn().mockResolvedValue([
          {
            id: "source_payment",
            key: "payment_source",
            name: "Payment Source",
            sourceType: "payment_method_fee_table",
            sourceUrl: "https://example.com/payment.json",
            collectorKind: "payment_method_rates",
            fetchMode: "json",
            parserKind: "payment_method_rates_json_v1",
            config: null,
            isEnabled: true,
            lastFetchedAt: null,
            lastRunStatus: null,
            lastError: null,
            createdAt: new Date("2026-04-12T09:00:00.000Z"),
            updatedAt: new Date("2026-04-12T09:00:00.000Z"),
          },
          {
            id: "source_broken",
            key: "broken_source",
            name: "Broken Source",
            sourceType: "payment_method_fee_table",
            sourceUrl: "https://example.com/broken.json",
            collectorKind: "payment_method_rates",
            fetchMode: "json",
            parserKind: "payment_method_rates_json_v1",
            config: null,
            isEnabled: true,
            lastFetchedAt: null,
            lastRunStatus: null,
            lastError: null,
            createdAt: new Date("2026-04-12T09:01:00.000Z"),
            updatedAt: new Date("2026-04-12T09:01:00.000Z"),
          },
        ]),
        findUnique: jest.fn().mockImplementation(async ({ where }: { where: { key: string } }) => {
          if (where.key === "payment_source") {
            return {
              id: "source_payment",
              key: "payment_source",
              name: "Payment Source",
              sourceType: "payment_method_fee_table",
              sourceUrl: "https://example.com/payment.json",
              collectorKind: "payment_method_rates",
              fetchMode: "json",
              parserKind: "payment_method_rates_json_v1",
              config: null,
              isEnabled: true,
              lastFetchedAt: null,
              lastRunStatus: null,
              lastError: null,
              createdAt: new Date("2026-04-12T09:00:00.000Z"),
              updatedAt: new Date("2026-04-12T09:00:00.000Z"),
            };
          }
          return {
            id: "source_broken",
            key: "broken_source",
            name: "Broken Source",
            sourceType: "payment_method_fee_table",
            sourceUrl: "https://example.com/broken.json",
            collectorKind: "payment_method_rates",
            fetchMode: "json",
            parserKind: "payment_method_rates_json_v1",
            config: null,
            isEnabled: true,
            lastFetchedAt: null,
            lastRunStatus: null,
            lastError: null,
            createdAt: new Date("2026-04-12T09:01:00.000Z"),
            updatedAt: new Date("2026-04-12T09:01:00.000Z"),
          };
        }),
        update: jest.fn().mockImplementation(async ({ where, data }: { where: { key: string }; data: Record<string, unknown> }) => ({
          id: where.key,
          key: where.key,
          name: where.key,
          sourceType: "payment_method_fee_table",
          sourceUrl: `https://example.com/${where.key}.json`,
          collectorKind: "payment_method_rates",
          fetchMode: "json",
          parserKind: "payment_method_rates_json_v1",
          config: null,
          isEnabled: true,
          lastFetchedAt: data.lastFetchedAt as Date,
          lastRunStatus: data.lastRunStatus as string,
          lastError: (data.lastError as string | null) ?? null,
          createdAt: new Date("2026-04-12T09:00:00.000Z"),
          updatedAt: new Date("2026-04-12T09:00:00.000Z"),
        })),
      },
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
          id: "snapshot_1",
          sourceType: "payment_method_fee_table",
          sourceKey: "payment_source",
          sourceUrl: "https://example.com/payment.json",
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
          id: "draft_1",
          version: "payment-fetch-1",
          status: "draft",
          content: "",
          validationSummary: "valid: 0 errors, 0 warnings",
          diffSummary: "patch keys: paymentMethods",
          generatedFromSnapshotIds: '["snapshot_1"]',
          createdAt: new Date("2026-04-12T10:00:01.000Z"),
          updatedAt: new Date("2026-04-12T10:00:01.000Z"),
        }),
      },
    };

    const fetchImpl = jest.fn().mockImplementation(async (url: string) => {
      if (url.includes("broken")) {
        return {
          ok: false,
          status: 500,
          json: async () => ({}),
        };
      }

      return {
        ok: true,
        json: async () => ({
          version: "payment-fetch-1",
          rows: [{ id: "wise", rate: 0.005 }],
        }),
      };
    });

    const result = await runAllSourceRegistries({
      db,
      fetchImpl: fetchImpl as unknown as typeof fetch,
      now: new Date("2026-04-12T10:00:00.000Z"),
    });

    expect(db.sourceRegistry.findMany).toHaveBeenCalledWith({
      where: { isEnabled: true },
      orderBy: { createdAt: "asc" },
    });

    expect(result.total).toBe(2);
    expect(result.successCount).toBe(1);
    expect(result.skippedCount).toBe(0);
    expect(result.failureCount).toBe(1);
    expect(result.results).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          key: "payment_source",
          status: "success",
          draftVersion: "payment-fetch-1",
        }),
        expect.objectContaining({
          key: "broken_source",
          status: "failed",
          error: "Source fetch failed with status 500",
        }),
      ])
    );
  });

  it("counts unchanged sources as skipped instead of creating duplicate drafts", async () => {
    const paymentSourceRegistry = {
      id: "source_payment",
      key: "payment_source",
      name: "Payment Source",
      sourceType: "payment_method_fee_table",
      sourceUrl: "https://example.com/payment.json",
      collectorKind: "payment_method_rates",
      fetchMode: "json",
      parserKind: "payment_method_rates_json_v1",
      config: null,
      isEnabled: true,
      lastFetchedAt: null,
      lastRunStatus: null,
      lastError: null,
      createdAt: new Date("2026-04-12T09:00:00.000Z"),
      updatedAt: new Date("2026-04-12T09:00:00.000Z"),
    };

    const db = {
      sourceRegistry: {
        findMany: jest.fn().mockResolvedValue([paymentSourceRegistry]),
        findUnique: jest.fn().mockResolvedValue(paymentSourceRegistry),
        update: jest.fn().mockResolvedValue({
          ...paymentSourceRegistry,
          lastFetchedAt: new Date("2026-04-12T10:30:00.000Z"),
          lastRunStatus: "skipped",
          updatedAt: new Date("2026-04-12T10:30:00.000Z"),
        }),
      },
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
          id: "snapshot_unchanged",
          sourceType: "payment_method_fee_table",
          sourceKey: "payment_source",
          sourceUrl: "https://example.com/payment.json",
          fetchedAt: new Date("2026-04-12T10:30:00.000Z"),
          status: "unchanged",
          rawContent: "",
          parsedContent: "",
          parseError: null,
          createdAt: new Date("2026-04-12T10:30:00.000Z"),
          updatedAt: new Date("2026-04-12T10:30:00.000Z"),
        }),
      },
      ruleDraft: {
        create: jest.fn(),
      },
    };

    const fetchImpl = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        version: "payment-fetch-1",
        rows: [{ id: "wise", rate: 0.004 }],
      }),
    });

    const result = await runAllSourceRegistries({
      db,
      fetchImpl: fetchImpl as unknown as typeof fetch,
      now: new Date("2026-04-12T10:30:00.000Z"),
    });

    expect(result.total).toBe(1);
    expect(result.successCount).toBe(0);
    expect(result.skippedCount).toBe(1);
    expect(result.failureCount).toBe(0);
    expect(result.results).toEqual([
      {
        key: "payment_source",
        status: "skipped",
        skipReason: "no_rule_changes",
        validationSummary: "valid: 0 errors, 0 warnings",
        isPublishable: true,
        mode: "run",
      },
    ]);
    expect(db.ruleDraft.create).not.toHaveBeenCalled();
  });

  it("defers sources that are not due yet when scheduler cadence is enabled", async () => {
    const paymentSourceRegistry = {
      id: "source_payment",
      key: "payment_source",
      name: "Payment Source",
      sourceType: "payment_method_fee_table",
      sourceUrl: "https://example.com/payment.json",
      collectorKind: "payment_method_rates",
      fetchMode: "json",
      parserKind: "payment_method_rates_json_v1",
      config: JSON.stringify({
        method: "GET",
        scheduler: {
          minIntervalMinutes: 1440,
        },
      }),
      isEnabled: true,
      lastFetchedAt: new Date("2026-04-12T10:00:00.000Z"),
      lastRunStatus: "success",
      lastError: null,
      createdAt: new Date("2026-04-12T09:00:00.000Z"),
      updatedAt: new Date("2026-04-12T10:00:00.000Z"),
    };

    const db = {
      sourceRegistry: {
        findMany: jest.fn().mockResolvedValue([paymentSourceRegistry]),
        findUnique: jest.fn(),
        update: jest.fn(),
      },
      ruleConfig: {
        findFirst: jest.fn(),
      },
      sourceSnapshot: {
        create: jest.fn(),
      },
      ruleDraft: {
        create: jest.fn(),
      },
    };

    const fetchImpl = jest.fn();

    const result = await runAllSourceRegistries({
      db,
      fetchImpl: fetchImpl as unknown as typeof fetch,
      now: new Date("2026-04-12T12:00:00.000Z"),
      respectMinInterval: true,
    });

    expect(result.total).toBe(1);
    expect(result.successCount).toBe(0);
    expect(result.skippedCount).toBe(1);
    expect(result.failureCount).toBe(0);
    expect(result.results).toEqual([
      {
        key: "payment_source",
        status: "skipped",
        skipReason: "not_due_yet",
        validationSummary: "deferred by scheduler cadence",
        isPublishable: true,
        mode: "run",
      },
    ]);
    expect(fetchImpl).not.toHaveBeenCalled();
    expect(db.sourceRegistry.findUnique).not.toHaveBeenCalled();
    expect(db.ruleDraft.create).not.toHaveBeenCalled();
  });
});
