import {
  RuleDraftImportError,
  createRuleDraftFromRawJson,
} from "../src/lib/rule-production/create-rule-draft";
import { normalizeRulesConfig } from "../src/lib/rule-production/normalize-rules";
import {
  RuleDraftPublishError,
  publishRuleDraft,
} from "../src/lib/rule-production/publish-rule-draft";

const minimalValidRules = {
  version: "2026.04.11",
  countries: [{ code: "DE", name: "德国", flag: "🇩🇪", vat: 0.19 }],
  currencies: [{ code: "EUR", name: "欧元", symbol: "€" }],
  productTaxCategories: [],
  paymentMethods: [
    {
      id: "credit_card",
      name: "信用卡",
      rate: 0.015,
      checkoutRate: 0.015,
      importTaxRate: 0.015,
    },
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
const normalizedMinimalValidRules = normalizeRulesConfig(minimalValidRules);

describe("rule production draft import", () => {
  it("creates snapshot and draft from raw JSON string", async () => {
    const db = {
      sourceSnapshot: {
        create: jest.fn().mockResolvedValue({
          id: "snapshot_1",
          sourceType: "rules_import",
          sourceKey: "manual_upload",
          sourceUrl: "https://example.com/rules.json",
          fetchedAt: new Date("2026-04-11T10:00:00.000Z"),
          status: "parsed",
          rawContent: JSON.stringify(minimalValidRules),
          parsedContent: JSON.stringify(minimalValidRules),
          parseError: null,
          createdAt: new Date("2026-04-11T10:00:00.000Z"),
          updatedAt: new Date("2026-04-11T10:00:00.000Z"),
        }),
      },
      ruleDraft: {
        create: jest.fn().mockResolvedValue({
          id: "draft_1",
          version: "draft-20260411T100000Z",
          status: "draft",
          content: JSON.stringify(normalizedMinimalValidRules),
          validationSummary: "valid: 0 errors, 0 warnings",
          diffSummary: null,
          generatedFromSnapshotIds: '["snapshot_1"]',
          createdAt: new Date("2026-04-11T10:00:01.000Z"),
          updatedAt: new Date("2026-04-11T10:00:01.000Z"),
        }),
      },
    };

    const result = await createRuleDraftFromRawJson(
      {
        sourceType: "rules_import",
        sourceKey: "manual_upload",
        sourceUrl: "https://example.com/rules.json",
        rawJson: JSON.stringify(minimalValidRules),
      },
      {
        db,
        now: new Date("2026-04-11T10:00:00.000Z"),
      }
    );

    expect(db.sourceSnapshot.create).toHaveBeenCalledWith({
      data: {
        sourceType: "rules_import",
        sourceKey: "manual_upload",
        sourceUrl: "https://example.com/rules.json",
        status: "parsed",
        rawContent: JSON.stringify(minimalValidRules),
        parsedContent: JSON.stringify(minimalValidRules),
      },
    });
    expect(db.ruleDraft.create).toHaveBeenCalledWith({
      data: {
        version: "draft-20260411T100000Z",
        status: "draft",
        content: JSON.stringify(normalizedMinimalValidRules),
        validationSummary: "valid: 0 errors, 0 warnings",
        generatedFromSnapshotIds: '["snapshot_1"]',
      },
    });
    expect(result.content.version).toBe("2026.04.11");
    expect(result.validation.isPublishable).toBe(true);
  });

  it("accepts already parsed JSON objects and explicit versions", async () => {
    const db = {
      sourceSnapshot: {
        create: jest.fn().mockResolvedValue({
          id: "snapshot_2",
          sourceType: "vat_source",
          sourceKey: "eu_vat",
          sourceUrl: null,
          fetchedAt: new Date("2026-04-11T11:00:00.000Z"),
          status: "parsed",
          rawContent: JSON.stringify(minimalValidRules, null, 2),
          parsedContent: JSON.stringify(minimalValidRules),
          parseError: null,
          createdAt: new Date("2026-04-11T11:00:00.000Z"),
          updatedAt: new Date("2026-04-11T11:00:00.000Z"),
        }),
      },
      ruleDraft: {
        create: jest.fn().mockResolvedValue({
          id: "draft_2",
          version: "manual-v2",
          status: "draft",
          content: JSON.stringify(normalizedMinimalValidRules),
          validationSummary: "valid: 0 errors, 0 warnings",
          diffSummary: null,
          generatedFromSnapshotIds: '["snapshot_2"]',
          createdAt: new Date("2026-04-11T11:00:01.000Z"),
          updatedAt: new Date("2026-04-11T11:00:01.000Z"),
        }),
      },
    };

    await createRuleDraftFromRawJson(
      {
        sourceType: "vat_source",
        sourceKey: "eu_vat",
        rawJson: {
          ...minimalValidRules,
          version: "manual-v2",
        },
        version: "manual-v2",
      },
      { db }
    );

    expect(db.ruleDraft.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        version: "manual-v2",
        validationSummary: "valid: 0 errors, 0 warnings",
      }),
    });
  });

  it("creates invalid drafts but marks them as not publishable", async () => {
    const db = {
      sourceSnapshot: {
        create: jest.fn().mockResolvedValue({
          id: "snapshot_3",
          sourceType: "rules_import",
          sourceKey: "invalid_upload",
          sourceUrl: null,
          fetchedAt: new Date("2026-04-11T12:00:00.000Z"),
          status: "parsed",
          rawContent: '{"version":"broken"}',
          parsedContent: '{"version":"broken"}',
          parseError: null,
          createdAt: new Date("2026-04-11T12:00:00.000Z"),
          updatedAt: new Date("2026-04-11T12:00:00.000Z"),
        }),
      },
      ruleDraft: {
        create: jest.fn().mockResolvedValue({
          id: "draft_3",
          version: "draft-invalid",
          status: "draft",
          content: JSON.stringify({
            version: "broken",
            countries: [],
            currencies: [],
            productTaxCategories: [],
            paymentMethods: [],
            taxModes: [],
            dutyModes: [],
            clearanceProviders: [],
            hsDutyRates: {},
            hsDutyRules: [],
            dutyThresholdEUR: 0,
            dutyRate: 0,
            customsFeeEUR: 0,
            policyTimeline: [],
            fallbackRates: {},
          }),
          validationSummary: "invalid: 5 errors, 0 warnings",
          diffSummary: null,
          generatedFromSnapshotIds: '["snapshot_3"]',
          createdAt: new Date("2026-04-11T12:00:01.000Z"),
          updatedAt: new Date("2026-04-11T12:00:01.000Z"),
        }),
      },
    };

    const result = await createRuleDraftFromRawJson(
      {
        sourceType: "rules_import",
        sourceKey: "invalid_upload",
        rawJson: '{"version":"broken"}',
        version: "draft-invalid",
      },
      { db }
    );

    expect(result.validation.isPublishable).toBe(false);
    expect(result.validation.summary.startsWith("invalid:")).toBe(true);
  });

  it("rejects invalid JSON strings", async () => {
    await expect(
      createRuleDraftFromRawJson({
        sourceType: "rules_import",
        sourceKey: "manual_upload",
        rawJson: "{invalid-json}",
      }, {
        db: {
          sourceSnapshot: { create: jest.fn() },
          ruleDraft: { create: jest.fn() },
        },
      })
    ).rejects.toThrow(new RuleDraftImportError("rawJson must be valid JSON"));
  });

  it("rejects empty source metadata", async () => {
    await expect(
      createRuleDraftFromRawJson({
        sourceType: "",
        sourceKey: "manual_upload",
        rawJson: '{"version":"2026.04.11"}',
      }, {
        db: {
          sourceSnapshot: { create: jest.fn() },
          ruleDraft: { create: jest.fn() },
        },
      })
    ).rejects.toThrow(new RuleDraftImportError("sourceType is required"));
  });
});

describe("rule production draft publish", () => {
  it("publishes a draft into active rule config and writes publish log", async () => {
    const tx = {
      ruleDraft: {
        findUnique: jest.fn().mockResolvedValue({
          id: "draft_1",
          version: "2026.04.11",
          status: "draft",
          content: JSON.stringify(normalizedMinimalValidRules),
          validationSummary: null,
          diffSummary: null,
          generatedFromSnapshotIds: '["snapshot_1"]',
          createdAt: new Date("2026-04-11T10:00:00.000Z"),
          updatedAt: new Date("2026-04-11T10:00:00.000Z"),
        }),
        update: jest.fn().mockResolvedValue({
          id: "draft_1",
          version: "2026.04.11",
          status: "published",
          content: JSON.stringify(normalizedMinimalValidRules),
          validationSummary: "valid: 0 errors, 0 warnings",
          diffSummary: null,
          generatedFromSnapshotIds: '["snapshot_1"]',
          createdAt: new Date("2026-04-11T10:00:00.000Z"),
          updatedAt: new Date("2026-04-11T10:01:00.000Z"),
        }),
      },
      ruleConfig: {
        findUnique: jest.fn().mockResolvedValue(null),
        findFirst: jest.fn().mockResolvedValue({
          id: "config_old",
          version: "2026.03.01",
          isActive: true,
          content: '{"version":"2026.03.01"}',
          createdAt: new Date("2026-03-01T10:00:00.000Z"),
          updatedAt: new Date("2026-03-01T10:00:00.000Z"),
        }),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        create: jest.fn().mockResolvedValue({
          id: "config_new",
          version: "2026.04.11",
          isActive: true,
          content: JSON.stringify(minimalValidRules),
          createdAt: new Date("2026-04-11T10:01:00.000Z"),
          updatedAt: new Date("2026-04-11T10:01:00.000Z"),
        }),
      },
      rulePublishLog: {
        create: jest.fn().mockResolvedValue({
          id: "log_1",
          draftId: "draft_1",
          publishedVersion: "2026.04.11",
          operator: "chip",
          notes: "publish test",
          publishedAt: new Date("2026-04-11T10:01:00.000Z"),
          createdAt: new Date("2026-04-11T10:01:00.000Z"),
        }),
      },
    };
    const db = {
      $transaction: jest.fn(async (callback: (dbTx: typeof tx) => Promise<unknown>) => callback(tx)),
    };

    const result = await publishRuleDraft(
      {
        draftId: "draft_1",
        operator: "chip",
        notes: "publish test",
      },
      { db }
    );

    expect(tx.ruleConfig.updateMany).toHaveBeenCalledWith({
      where: { isActive: true },
      data: { isActive: false },
    });
    expect(tx.ruleConfig.create).toHaveBeenCalledWith({
      data: {
        version: "2026.04.11",
        isActive: true,
        content: JSON.stringify(normalizedMinimalValidRules),
      },
    });
    expect(tx.ruleDraft.update).toHaveBeenCalledWith({
      where: { id: "draft_1" },
      data: {
        status: "published",
        content: JSON.stringify(normalizedMinimalValidRules),
        validationSummary: "valid: 0 errors, 0 warnings",
      },
    });
    expect(tx.rulePublishLog.create).toHaveBeenCalledWith({
      data: {
        draftId: "draft_1",
        publishedVersion: "2026.04.11",
        operator: "chip",
        notes: "publish test",
      },
    });
    expect(result.previousActiveVersion).toBe("2026.03.01");
    expect(result.activeConfig.version).toBe("2026.04.11");
    expect(result.draft.status).toBe("published");
  });

  it("rejects missing drafts", async () => {
    const tx = {
      ruleDraft: {
        findUnique: jest.fn().mockResolvedValue(null),
        update: jest.fn(),
      },
      ruleConfig: {
        findUnique: jest.fn(),
        findFirst: jest.fn(),
        updateMany: jest.fn(),
        create: jest.fn(),
      },
      rulePublishLog: {
        create: jest.fn(),
      },
    };
    const db = {
      $transaction: jest.fn(async (callback: (dbTx: typeof tx) => Promise<unknown>) => callback(tx)),
    };

    await expect(
      publishRuleDraft(
        {
          draftId: "missing_draft",
        },
        { db }
      )
    ).rejects.toThrow(new RuleDraftPublishError("Rule draft not found", 404));
  });

  it("rejects already published drafts", async () => {
    const tx = {
      ruleDraft: {
        findUnique: jest.fn().mockResolvedValue({
          id: "draft_1",
          version: "2026.04.11",
          status: "published",
          content: JSON.stringify(normalizedMinimalValidRules),
          validationSummary: null,
          diffSummary: null,
          generatedFromSnapshotIds: '["snapshot_1"]',
          createdAt: new Date("2026-04-11T10:00:00.000Z"),
          updatedAt: new Date("2026-04-11T10:01:00.000Z"),
        }),
        update: jest.fn(),
      },
      ruleConfig: {
        findUnique: jest.fn(),
        findFirst: jest.fn(),
        updateMany: jest.fn(),
        create: jest.fn(),
      },
      rulePublishLog: {
        create: jest.fn(),
      },
    };
    const db = {
      $transaction: jest.fn(async (callback: (dbTx: typeof tx) => Promise<unknown>) => callback(tx)),
    };

    await expect(
      publishRuleDraft(
        {
          draftId: "draft_1",
        },
        { db }
      )
    ).rejects.toThrow(new RuleDraftPublishError("Rule draft is already published", 409));
  });

  it("rejects duplicate published versions", async () => {
    const tx = {
      ruleDraft: {
        findUnique: jest.fn().mockResolvedValue({
          id: "draft_1",
          version: "2026.04.11",
          status: "draft",
          content: JSON.stringify(normalizedMinimalValidRules),
          validationSummary: null,
          diffSummary: null,
          generatedFromSnapshotIds: '["snapshot_1"]',
          createdAt: new Date("2026-04-11T10:00:00.000Z"),
          updatedAt: new Date("2026-04-11T10:01:00.000Z"),
        }),
        update: jest.fn(),
      },
      ruleConfig: {
        findUnique: jest.fn().mockResolvedValue({
          id: "config_1",
          version: "2026.04.11",
          isActive: true,
          content: '{"version":"2026.04.11"}',
          createdAt: new Date("2026-04-11T10:01:00.000Z"),
          updatedAt: new Date("2026-04-11T10:01:00.000Z"),
        }),
        findFirst: jest.fn(),
        updateMany: jest.fn(),
        create: jest.fn(),
      },
      rulePublishLog: {
        create: jest.fn(),
      },
    };
    const db = {
      $transaction: jest.fn(async (callback: (dbTx: typeof tx) => Promise<unknown>) => callback(tx)),
    };

    await expect(
      publishRuleDraft(
        {
          draftId: "draft_1",
        },
        { db }
      )
    ).rejects.toThrow(
      new RuleDraftPublishError("A published rule config with this version already exists", 409)
    );
  });

  it("blocks publishing drafts that fail validation", async () => {
    const tx = {
      ruleDraft: {
        findUnique: jest.fn().mockResolvedValue({
          id: "draft_invalid",
          version: "broken",
          status: "draft",
          content: '{"version":"broken"}',
          validationSummary: "invalid: 6 errors, 0 warnings",
          diffSummary: null,
          generatedFromSnapshotIds: '["snapshot_1"]',
          createdAt: new Date("2026-04-11T10:00:00.000Z"),
          updatedAt: new Date("2026-04-11T10:01:00.000Z"),
        }),
        update: jest.fn(),
      },
      ruleConfig: {
        findUnique: jest.fn(),
        findFirst: jest.fn(),
        updateMany: jest.fn(),
        create: jest.fn(),
      },
      rulePublishLog: {
        create: jest.fn(),
      },
    };
    const db = {
      $transaction: jest.fn(async (callback: (dbTx: typeof tx) => Promise<unknown>) => callback(tx)),
    };

    await expect(
      publishRuleDraft(
        {
          draftId: "draft_invalid",
        },
        { db }
      )
    ).rejects.toThrow("Rule draft failed validation: invalid:");
  });
});
