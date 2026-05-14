import { normalizeRulesConfig } from "@/lib/rule-production/normalize-rules";
import { validateRulesConfig, type RuleValidationResult } from "@/lib/rule-production/validate-rules";

type SourceSnapshotRecord = {
  id: string;
  sourceType: string;
  sourceKey: string;
  sourceUrl: string | null;
  fetchedAt: Date;
  status: string;
  rawContent: string;
  parsedContent: string | null;
  parseError: string | null;
  createdAt: Date;
  updatedAt: Date;
};

type RuleDraftRecord = {
  id: string;
  version: string;
  status: string;
  content: string;
  validationSummary: string | null;
  diffSummary: string | null;
  generatedFromSnapshotIds: string | null;
  createdAt: Date;
  updatedAt: Date;
};

type RuleConfigRecord = {
  id: string;
  version: string;
  isActive: boolean;
  content: string;
  createdAt: Date;
  updatedAt: Date;
};

export type CollectedRuleImportDb = {
  sourceSnapshot: {
    create(args: {
      data: {
        sourceType: string;
        sourceKey: string;
        sourceUrl?: string;
        status: string;
        rawContent: string;
        parsedContent: string;
      };
    }): Promise<SourceSnapshotRecord>;
  };
  ruleDraft: {
    findFirst?: (args: {
      where: { status: string };
      orderBy: { createdAt: "asc" | "desc" };
    }) => Promise<RuleDraftRecord | null>;
    create(args: {
      data: {
        version: string;
        status: string;
        content: string;
        validationSummary?: string;
        diffSummary?: string;
        generatedFromSnapshotIds: string;
      };
    }): Promise<RuleDraftRecord>;
  };
  ruleConfig: {
    findFirst(args: {
      where: { isActive: boolean };
      orderBy: { createdAt: "asc" | "desc" };
    }): Promise<RuleConfigRecord | null>;
  };
};

export type CollectedRuleImportInput = {
  sourceType: string;
  sourceKey: string;
  sourceUrl?: string;
  version?: string;
  format: "full_rules_config_v1" | "rules_patch_v1";
  payload: Record<string, unknown>;
};

export type CollectedRuleImportResult = {
  snapshot: SourceSnapshotRecord;
  draft: RuleDraftRecord | null;
  content: Record<string, unknown> | import("@/types").RulesConfig;
  validation: RuleValidationResult;
  baseVersion: string | null;
  skipped: boolean;
  skipReason: string | null;
};

export class CollectedRuleImportError extends Error {
  status: number;

  constructor(message: string, status = 400) {
    super(message);
    this.name = "CollectedRuleImportError";
    this.status = status;
  }
}

function formatDraftVersion(now: Date) {
  const compact = now.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
  return `draft-${compact}`;
}

function isObject(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function deepMergeRecords(
  base: Record<string, unknown>,
  patch: Record<string, unknown>
): Record<string, unknown> {
  const result: Record<string, unknown> = { ...base };

  Object.entries(patch).forEach(([key, patchValue]) => {
    const baseValue = result[key];
    if (isObject(baseValue) && isObject(patchValue)) {
      result[key] = deepMergeRecords(baseValue, patchValue);
      return;
    }

    result[key] = patchValue;
  });

  return result;
}

function createDiffSummary(format: CollectedRuleImportInput["format"], payload: Record<string, unknown>) {
  const topLevelKeys = Object.keys(payload);
  if (!topLevelKeys.length) {
    return "no top-level changes";
  }

  const prefix = format === "rules_patch_v1" ? "patch keys" : "full import keys";
  return `${prefix}: ${topLevelKeys.join(", ")}`;
}

export async function importCollectedRules(
  input: CollectedRuleImportInput,
  options: {
    db: CollectedRuleImportDb;
    now?: Date;
  }
): Promise<CollectedRuleImportResult> {
  const { db } = options;
  const now = options.now ?? new Date();
  const sourceType = input.sourceType?.trim();
  const sourceKey = input.sourceKey?.trim();
  const format = input.format;

  if (!sourceType) {
    throw new CollectedRuleImportError("sourceType is required");
  }
  if (!sourceKey) {
    throw new CollectedRuleImportError("sourceKey is required");
  }
  if (!isObject(input.payload)) {
    throw new CollectedRuleImportError("payload must be a JSON object");
  }

  const activeConfig = await db.ruleConfig.findFirst({
    where: { isActive: true },
    orderBy: { createdAt: "desc" },
  });
  const latestPendingDraft = db.ruleDraft.findFirst
    ? await db.ruleDraft.findFirst({
        where: { status: "draft" },
        orderBy: { createdAt: "desc" },
      })
    : null;

  let mergedContent = input.payload;
  let baseVersion: string | null = null;
  let activeNormalizedContent: Record<string, unknown> | null = null;
  let baseContent: Record<string, unknown> | null = null;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const asRecord = (v: unknown): Record<string, unknown> => v as Record<string, unknown>;

  if (activeConfig) {
    let parsedActiveContent: unknown;
    try {
      parsedActiveContent = JSON.parse(activeConfig.content);
    } catch {
      throw new CollectedRuleImportError("Active RuleConfig content is not valid JSON", 500);
    }

    if (!isObject(parsedActiveContent)) {
      throw new CollectedRuleImportError("Active RuleConfig content must be a JSON object", 500);
    }

    baseContent = parsedActiveContent;
    activeNormalizedContent = asRecord(normalizeRulesConfig(parsedActiveContent));
  }

  if (format === "rules_patch_v1") {
    if (!activeConfig) {
      throw new CollectedRuleImportError("rules_patch_v1 requires an active RuleConfig as merge base", 409);
    }

    if (!baseContent) {
      throw new CollectedRuleImportError("Active RuleConfig content must be a JSON object", 500);
    }

    mergedContent = deepMergeRecords(baseContent, input.payload);
    baseVersion = activeConfig.version;
  }

  const normalizedContent = normalizeRulesConfig(mergedContent);
  const validation = validateRulesConfig(normalizedContent);
  const serializedNormalizedContent = JSON.stringify(normalizedContent);
  const latestPendingDraftMatches = (() => {
    if (!latestPendingDraft) {
      return false;
    }

    try {
      const parsedDraftContent = JSON.parse(latestPendingDraft.content) as unknown;
      if (!isObject(parsedDraftContent)) {
        return false;
      }
      return JSON.stringify(normalizeRulesConfig(parsedDraftContent)) === serializedNormalizedContent;
    } catch {
      return false;
    }
  })();
  const isUnchangedAgainstActive =
    activeNormalizedContent !== null &&
    JSON.stringify(activeNormalizedContent) === serializedNormalizedContent;
  const isUnchanged = isUnchangedAgainstActive || latestPendingDraftMatches;
  const skipReason = isUnchangedAgainstActive
    ? "no_rule_changes"
    : latestPendingDraftMatches
      ? "matches_latest_draft"
      : null;
  const rawEnvelope = {
    format,
    payload: input.payload,
    baseVersion,
  };

  const snapshot = await db.sourceSnapshot.create({
    data: {
      sourceType,
      sourceKey,
      sourceUrl: input.sourceUrl?.trim() || undefined,
      status: isUnchanged ? "unchanged" : "imported",
      rawContent: JSON.stringify(rawEnvelope, null, 2),
      parsedContent: JSON.stringify({
        format,
        normalizedContent,
        baseVersion,
      }),
    },
  });

  if (isUnchanged) {
    return {
      snapshot,
      draft: null,
      content: normalizedContent,
      validation,
      baseVersion,
      skipped: true,
      skipReason,
    };
  }

  const draft = await db.ruleDraft.create({
    data: {
      version: input.version?.trim() || normalizedContent.version || formatDraftVersion(now),
      status: "draft",
      content: serializedNormalizedContent,
      validationSummary: validation.summary,
      diffSummary: createDiffSummary(format, input.payload),
      generatedFromSnapshotIds: JSON.stringify([snapshot.id]),
    },
  });

  return {
    snapshot,
    draft,
    content: normalizedContent,
    validation,
    baseVersion,
    skipped: false,
    skipReason: null,
  };
}
