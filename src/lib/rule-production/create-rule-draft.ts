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

export type RuleProductionDb = {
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
    create(args: {
      data: {
        version: string;
        status: string;
        content: string;
        validationSummary?: string;
        generatedFromSnapshotIds: string;
      };
    }): Promise<RuleDraftRecord>;
  };
};

export type CreateRuleDraftInput = {
  sourceType: string;
  sourceKey: string;
  sourceUrl?: string;
  rawJson: string | Record<string, unknown>;
  version?: string;
};

export type CreateRuleDraftResult = {
  snapshot: SourceSnapshotRecord;
  draft: RuleDraftRecord;
  content: Record<string, unknown> | import("@/types").RulesConfig;
  validation: RuleValidationResult;
};

export class RuleDraftImportError extends Error {
  status: number;

  constructor(message: string, status = 400) {
    super(message);
    this.name = "RuleDraftImportError";
    this.status = status;
  }
}

function formatDraftVersion(now: Date) {
  const compact = now.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
  return `draft-${compact}`;
}

function parseRawJson(rawJson: string | Record<string, unknown>) {
  if (typeof rawJson === "string") {
    try {
      const parsed = JSON.parse(rawJson) as unknown;
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
        throw new RuleDraftImportError("rawJson must be a JSON object");
      }
      return {
        rawContent: rawJson,
        content: parsed as Record<string, unknown>,
      };
    } catch (error) {
      if (error instanceof RuleDraftImportError) {
        throw error;
      }
      throw new RuleDraftImportError("rawJson must be valid JSON");
    }
  }

  if (!rawJson || Array.isArray(rawJson)) {
    throw new RuleDraftImportError("rawJson must be a JSON object");
  }

  return {
    rawContent: JSON.stringify(rawJson, null, 2),
    content: rawJson,
  };
}

export async function createRuleDraftFromRawJson(
  input: CreateRuleDraftInput,
  options: {
    db: RuleProductionDb;
    now?: Date;
  }
): Promise<CreateRuleDraftResult> {
  const { sourceType, sourceKey, sourceUrl, rawJson, version } = input;
  const { db } = options;
  const now = options.now ?? new Date();

  if (!sourceType?.trim()) {
    throw new RuleDraftImportError("sourceType is required");
  }
  if (!sourceKey?.trim()) {
    throw new RuleDraftImportError("sourceKey is required");
  }

  const { rawContent, content } = parseRawJson(rawJson);
  const normalizedContent = normalizeRulesConfig(content);
  const validation = validateRulesConfig(normalizedContent);
  const serializedContent = JSON.stringify(normalizedContent);

  const snapshot = await db.sourceSnapshot.create({
    data: {
      sourceType: sourceType.trim(),
      sourceKey: sourceKey.trim(),
      sourceUrl: sourceUrl?.trim() || undefined,
      status: "parsed",
      rawContent,
      parsedContent: JSON.stringify(content),
    },
  });

  const draft = await db.ruleDraft.create({
    data: {
      version: version?.trim() || formatDraftVersion(now),
      status: "draft",
      content: serializedContent,
      validationSummary: validation.summary,
      generatedFromSnapshotIds: JSON.stringify([snapshot.id]),
    },
  });

  return {
    snapshot,
    draft,
    content: normalizedContent,
    validation,
  };
}
