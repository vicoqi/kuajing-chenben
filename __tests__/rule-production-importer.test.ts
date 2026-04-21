import { importCollectedRules, CollectedRuleImportError } from "../src/lib/rule-production/import-collected-rules";

const activeRules = {
  version: "2026.04.11",
  countries: [{ code: "DE", name: "德国", flag: "🇩🇪", vat: 0.19 }],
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

describe("rule production collected importer", () => {
  it("imports a full rules config payload into a draft", async () => {
    const db = {
      sourceSnapshot: {
        create: jest.fn().mockResolvedValue({
          id: "snapshot_import_1",
          sourceType: "collector_import",
          sourceKey: "daily_job",
          sourceUrl: null,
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
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest.fn().mockResolvedValue({
          id: "draft_import_1",
          version: "2026.04.12",
          status: "draft",
          content: JSON.stringify(activeRules),
          validationSummary: "valid: 0 errors, 0 warnings",
          diffSummary: "full import keys: version, countries",
          generatedFromSnapshotIds: '["snapshot_import_1"]',
          createdAt: new Date("2026-04-12T10:00:01.000Z"),
          updatedAt: new Date("2026-04-12T10:00:01.000Z"),
        }),
      },
      ruleConfig: {
        findFirst: jest.fn().mockResolvedValue({
          id: "config_1",
          version: "2026.04.11",
          isActive: true,
          content: JSON.stringify(activeRules),
          createdAt: new Date("2026-04-11T10:00:00.000Z"),
          updatedAt: new Date("2026-04-11T10:00:00.000Z"),
        }),
      },
    };

    const result = await importCollectedRules(
      {
        sourceType: "collector_import",
        sourceKey: "daily_job",
        format: "full_rules_config_v1",
        payload: {
          ...activeRules,
          version: "2026.04.12",
        },
        version: "2026.04.12",
      },
      { db, now: new Date("2026-04-12T10:00:00.000Z") }
    );

    expect(result.baseVersion).toBeNull();
    expect(result.validation.isPublishable).toBe(true);
    expect(db.ruleDraft.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        version: "2026.04.12",
        diffSummary: expect.stringContaining("full import keys"),
      }),
    });
  });

  it("merges patch payloads on top of the active config", async () => {
    const db = {
      sourceSnapshot: {
        create: jest.fn().mockResolvedValue({
          id: "snapshot_import_2",
          sourceType: "collector_import",
          sourceKey: "vat_job",
          sourceUrl: null,
          fetchedAt: new Date("2026-04-12T11:00:00.000Z"),
          status: "imported",
          rawContent: "",
          parsedContent: "",
          parseError: null,
          createdAt: new Date("2026-04-12T11:00:00.000Z"),
          updatedAt: new Date("2026-04-12T11:00:00.000Z"),
        }),
      },
      ruleDraft: {
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest.fn().mockResolvedValue({
          id: "draft_import_2",
          version: "2026.04.12-patch",
          status: "draft",
          content: "",
          validationSummary: "valid: 0 errors, 0 warnings",
          diffSummary: "patch keys: countries",
          generatedFromSnapshotIds: '["snapshot_import_2"]',
          createdAt: new Date("2026-04-12T11:00:01.000Z"),
          updatedAt: new Date("2026-04-12T11:00:01.000Z"),
        }),
      },
      ruleConfig: {
        findFirst: jest.fn().mockResolvedValue({
          id: "config_1",
          version: "2026.04.11",
          isActive: true,
          content: JSON.stringify(activeRules),
          createdAt: new Date("2026-04-11T10:00:00.000Z"),
          updatedAt: new Date("2026-04-11T10:00:00.000Z"),
        }),
      },
    };

    const result = await importCollectedRules(
      {
        sourceType: "collector_import",
        sourceKey: "vat_job",
        format: "rules_patch_v1",
        payload: {
          countries: [{ code: "DE", name: "德国", flag: "🇩🇪", vat: 0.2 }],
        },
        version: "2026.04.12-patch",
      },
      { db, now: new Date("2026-04-12T11:00:00.000Z") }
    );

    expect(result.baseVersion).toBe("2026.04.11");
    expect(result.content.countries[0].vat).toBe(0.2);
    expect(db.ruleDraft.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        diffSummary: "patch keys: countries",
      }),
    });
  });

  it("skips draft creation when the imported patch does not change the active rules", async () => {
    const db = {
      sourceSnapshot: {
        create: jest.fn().mockResolvedValue({
          id: "snapshot_import_unchanged",
          sourceType: "collector_import",
          sourceKey: "vat_job",
          sourceUrl: null,
          fetchedAt: new Date("2026-04-12T11:30:00.000Z"),
          status: "unchanged",
          rawContent: "",
          parsedContent: "",
          parseError: null,
          createdAt: new Date("2026-04-12T11:30:00.000Z"),
          updatedAt: new Date("2026-04-12T11:30:00.000Z"),
        }),
      },
      ruleDraft: {
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest.fn(),
      },
      ruleConfig: {
        findFirst: jest.fn().mockResolvedValue({
          id: "config_1",
          version: "2026.04.11",
          isActive: true,
          content: JSON.stringify(activeRules),
          createdAt: new Date("2026-04-11T10:00:00.000Z"),
          updatedAt: new Date("2026-04-11T10:00:00.000Z"),
        }),
      },
    };

    const result = await importCollectedRules(
      {
        sourceType: "collector_import",
        sourceKey: "vat_job",
        format: "rules_patch_v1",
        payload: {
          countries: activeRules.countries,
        },
      },
      { db, now: new Date("2026-04-12T11:30:00.000Z") }
    );

    expect(result.skipped).toBe(true);
    expect(result.skipReason).toBe("no_rule_changes");
    expect(result.draft).toBeNull();
    expect(db.sourceSnapshot.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        status: "unchanged",
      }),
    });
    expect(db.ruleDraft.create).not.toHaveBeenCalled();
  });

  it("skips draft creation when the same content already exists in the latest pending draft", async () => {
    const nextRules = {
      ...activeRules,
      countries: [{ code: "DE", name: "德国", flag: "🇩🇪", vat: 0.2 }],
    };

    const db = {
      sourceSnapshot: {
        create: jest.fn().mockResolvedValue({
          id: "snapshot_import_duplicate_draft",
          sourceType: "collector_import",
          sourceKey: "vat_job",
          sourceUrl: null,
          fetchedAt: new Date("2026-04-12T12:00:00.000Z"),
          status: "unchanged",
          rawContent: "",
          parsedContent: "",
          parseError: null,
          createdAt: new Date("2026-04-12T12:00:00.000Z"),
          updatedAt: new Date("2026-04-12T12:00:00.000Z"),
        }),
      },
      ruleDraft: {
        findFirst: jest.fn().mockResolvedValue({
          id: "draft_pending_1",
          version: "2026.04.12-patch",
          status: "draft",
          content: JSON.stringify(nextRules),
          validationSummary: "valid: 0 errors, 0 warnings",
          diffSummary: "patch keys: countries",
          generatedFromSnapshotIds: '["snapshot_import_2"]',
          createdAt: new Date("2026-04-12T11:00:01.000Z"),
          updatedAt: new Date("2026-04-12T11:00:01.000Z"),
        }),
        create: jest.fn(),
      },
      ruleConfig: {
        findFirst: jest.fn().mockResolvedValue({
          id: "config_1",
          version: "2026.04.11",
          isActive: true,
          content: JSON.stringify(activeRules),
          createdAt: new Date("2026-04-11T10:00:00.000Z"),
          updatedAt: new Date("2026-04-11T10:00:00.000Z"),
        }),
      },
    };

    const result = await importCollectedRules(
      {
        sourceType: "collector_import",
        sourceKey: "vat_job",
        format: "rules_patch_v1",
        payload: {
          countries: [{ code: "DE", name: "德国", flag: "🇩🇪", vat: 0.2 }],
        },
      },
      { db, now: new Date("2026-04-12T12:00:00.000Z") }
    );

    expect(result.skipped).toBe(true);
    expect(result.skipReason).toBe("matches_latest_draft");
    expect(result.draft).toBeNull();
    expect(db.ruleDraft.create).not.toHaveBeenCalled();
  });

  it("rejects patch imports without an active base config", async () => {
    const db = {
      sourceSnapshot: {
        create: jest.fn(),
      },
      ruleDraft: {
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest.fn(),
      },
      ruleConfig: {
        findFirst: jest.fn().mockResolvedValue(null),
      },
    };

    await expect(
      importCollectedRules(
        {
          sourceType: "collector_import",
          sourceKey: "vat_job",
          format: "rules_patch_v1",
          payload: {
            countries: [{ code: "DE", name: "德国", flag: "🇩🇪", vat: 0.2 }],
          },
        },
        { db }
      )
    ).rejects.toThrow(
      new CollectedRuleImportError("rules_patch_v1 requires an active RuleConfig as merge base", 409)
    );
  });
});
