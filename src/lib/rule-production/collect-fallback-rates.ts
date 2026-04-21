import { importCollectedRules, type CollectedRuleImportResult } from "@/lib/rule-production/import-collected-rules";

type RuleConfigRecord = {
  id: string;
  version: string;
  isActive: boolean;
  content: string;
  createdAt: Date;
  updatedAt: Date;
};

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

type FallbackRateCollectorDb = {
  ruleConfig: {
    findFirst(args: {
      where: { isActive: boolean };
      orderBy: { createdAt: "asc" | "desc" };
    }): Promise<RuleConfigRecord | null>;
  };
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
        diffSummary?: string;
        generatedFromSnapshotIds: string;
      };
    }): Promise<RuleDraftRecord>;
  };
};

export type FallbackRateRow = {
  code: string;
  rate: number | string;
};

export type CollectFallbackRatesInput = {
  sourceKey: string;
  sourceUrl?: string;
  version?: string;
  rows: FallbackRateRow[];
};

export class FallbackRateCollectorError extends Error {
  status: number;

  constructor(message: string, status = 400) {
    super(message);
    this.name = "FallbackRateCollectorError";
    this.status = status;
  }
}

function normalizeRate(value: number | string | undefined) {
  if (typeof value === "number" && Number.isFinite(value)) {
    return value;
  }
  if (typeof value === "string" && value.trim() !== "") {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) {
      return parsed;
    }
  }
  return undefined;
}

export async function collectFallbackRates(
  input: CollectFallbackRatesInput,
  options: {
    db: FallbackRateCollectorDb;
    now?: Date;
  }
): Promise<CollectedRuleImportResult> {
  const sourceKey = input.sourceKey?.trim();
  if (!sourceKey) {
    throw new FallbackRateCollectorError("sourceKey is required");
  }
  if (!input.rows.length) {
    throw new FallbackRateCollectorError("rows must contain at least one fallback rate");
  }

  const activeConfig = await options.db.ruleConfig.findFirst({
    where: { isActive: true },
    orderBy: { createdAt: "desc" },
  });

  if (!activeConfig) {
    throw new FallbackRateCollectorError("Fallback rate collector requires an active RuleConfig base", 409);
  }

  let activeContent: unknown;
  try {
    activeContent = JSON.parse(activeConfig.content);
  } catch {
    throw new FallbackRateCollectorError("Active RuleConfig content is not valid JSON", 500);
  }

  if (
    !activeContent ||
    typeof activeContent !== "object" ||
    Array.isArray(activeContent) ||
    !("fallbackRates" in activeContent)
  ) {
    throw new FallbackRateCollectorError("Active RuleConfig fallbackRates is not available", 500);
  }

  const fallbackRatesPatch = input.rows.reduce<Record<string, number>>((acc, row) => {
    const code = row.code?.trim().toUpperCase();
    if (!code) {
      throw new FallbackRateCollectorError("Each fallback rate row requires a currency code");
    }

    const rate = normalizeRate(row.rate);
    if (rate === undefined || rate <= 0) {
      throw new FallbackRateCollectorError(`Currency ${code} requires a valid positive rate`);
    }

    acc[code] = rate;
    return acc;
  }, {});

  fallbackRatesPatch.EUR = 1;

  return importCollectedRules(
    {
      sourceType: "fallback_rate_table",
      sourceKey,
      sourceUrl: input.sourceUrl,
      version: input.version,
      format: "rules_patch_v1",
      payload: {
        fallbackRates: fallbackRatesPatch,
      },
    },
    {
      db: options.db,
      now: options.now,
    }
  );
}
