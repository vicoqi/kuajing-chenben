import { normalizeRulesConfig } from "@/lib/rule-production/normalize-rules";
import { validateRulesConfig } from "@/lib/rule-production/validate-rules";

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

type RulePublishLogRecord = {
  id: string;
  draftId: string;
  publishedVersion: string;
  operator: string | null;
  notes: string | null;
  publishedAt: Date;
  createdAt: Date;
};

type RulePublishTxDb = {
  ruleDraft: {
    findUnique(args: { where: { id: string } }): Promise<RuleDraftRecord | null>;
    update(args: {
      where: { id: string };
      data: { status: string; content?: string; validationSummary?: string };
    }): Promise<RuleDraftRecord>;
  };
  ruleConfig: {
    findUnique(args: { where: { version: string } }): Promise<RuleConfigRecord | null>;
    findFirst(args: {
      where: { isActive: boolean };
      orderBy: { createdAt: "asc" | "desc" };
    }): Promise<RuleConfigRecord | null>;
    updateMany(args: {
      where: { isActive: boolean };
      data: { isActive: boolean };
    }): Promise<{ count: number }>;
    create(args: {
      data: { version: string; isActive: boolean; content: string };
    }): Promise<RuleConfigRecord>;
  };
  rulePublishLog: {
    create(args: {
      data: {
        draftId: string;
        publishedVersion: string;
        operator?: string;
        notes?: string;
      };
    }): Promise<RulePublishLogRecord>;
  };
};

export type RulePublishDb = {
  $transaction<T>(callback: (tx: RulePublishTxDb) => Promise<T>): Promise<T>;
};

export type PublishRuleDraftInput = {
  draftId: string;
  operator?: string;
  notes?: string;
};

export type PublishRuleDraftResult = {
  draft: RuleDraftRecord;
  activeConfig: RuleConfigRecord;
  publishLog: RulePublishLogRecord;
  previousActiveVersion: string | null;
};

export class RuleDraftPublishError extends Error {
  status: number;

  constructor(message: string, status = 400) {
    super(message);
    this.name = "RuleDraftPublishError";
    this.status = status;
  }
}

export async function publishRuleDraft(
  input: PublishRuleDraftInput,
  options: { db: RulePublishDb }
): Promise<PublishRuleDraftResult> {
  const draftId = input.draftId?.trim();
  const operator = input.operator?.trim();
  const notes = input.notes?.trim();

  if (!draftId) {
    throw new RuleDraftPublishError("draftId is required");
  }

  return options.db.$transaction(async (tx) => {
    const draft = await tx.ruleDraft.findUnique({
      where: { id: draftId },
    });

    if (!draft) {
      throw new RuleDraftPublishError("Rule draft not found", 404);
    }

    if (draft.status === "published") {
      throw new RuleDraftPublishError("Rule draft is already published", 409);
    }

    let parsedDraftContent: unknown;
    try {
      parsedDraftContent = JSON.parse(draft.content);
    } catch {
      throw new RuleDraftPublishError("Rule draft content is not valid JSON", 400);
    }
    if (!parsedDraftContent || typeof parsedDraftContent !== "object" || Array.isArray(parsedDraftContent)) {
      throw new RuleDraftPublishError("Rule draft content must be a JSON object", 400);
    }

    const normalizedContent = normalizeRulesConfig(parsedDraftContent as Record<string, unknown>);
    const validation = validateRulesConfig(normalizedContent);
    if (!validation.isPublishable) {
      throw new RuleDraftPublishError(
        `Rule draft failed validation: ${validation.summary}`,
        409
      );
    }
    const serializedContent = JSON.stringify(normalizedContent);

    const existingVersion = await tx.ruleConfig.findUnique({
      where: { version: draft.version },
    });

    if (existingVersion) {
      throw new RuleDraftPublishError("A published rule config with this version already exists", 409);
    }

    const previousActive = await tx.ruleConfig.findFirst({
      where: { isActive: true },
      orderBy: { createdAt: "desc" },
    });

    await tx.ruleConfig.updateMany({
      where: { isActive: true },
      data: { isActive: false },
    });

    const activeConfig = await tx.ruleConfig.create({
      data: {
        version: draft.version,
        isActive: true,
        content: serializedContent,
      },
    });

    const updatedDraft = await tx.ruleDraft.update({
      where: { id: draft.id },
      data: {
        status: "published",
        content: serializedContent,
        validationSummary: validation.summary,
      },
    });

    const publishLog = await tx.rulePublishLog.create({
      data: {
        draftId: draft.id,
        publishedVersion: draft.version,
        operator: operator || undefined,
        notes: notes || undefined,
      },
    });

    return {
      draft: updatedDraft,
      activeConfig,
      publishLog,
      previousActiveVersion: previousActive?.version ?? null,
    };
  });
}
