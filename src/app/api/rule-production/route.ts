import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { diffRuleConfig } from "@/lib/rule-production/diff-rule-config";
import { normalizeRulesConfig } from "@/lib/rule-production/normalize-rules";
import { getRuleProductionSourceManifests } from "@/lib/rule-production/source-manifests";
import { validateRulesConfig } from "@/lib/rule-production/validate-rules";

export async function GET() {
  const [activeConfig, drafts, publishLogs, sourceRegistries] = await Promise.all([
    prisma.ruleConfig.findFirst({
      where: { isActive: true },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        version: true,
        isActive: true,
        content: true,
        createdAt: true,
        updatedAt: true,
      },
    }),
    prisma.ruleDraft.findMany({
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        version: true,
        status: true,
        validationSummary: true,
        diffSummary: true,
        generatedFromSnapshotIds: true,
        content: true,
        createdAt: true,
        updatedAt: true,
      },
      take: 20,
    }),
    prisma.rulePublishLog.findMany({
      orderBy: { publishedAt: "desc" },
      select: {
        id: true,
        draftId: true,
        publishedVersion: true,
        operator: true,
        notes: true,
        publishedAt: true,
        createdAt: true,
        draft: {
          select: {
            version: true,
          },
        },
      },
      take: 20,
    }),
    prisma.sourceRegistry.findMany({
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        key: true,
        name: true,
        sourceType: true,
        sourceUrl: true,
        collectorKind: true,
        fetchMode: true,
        parserKind: true,
        isEnabled: true,
        lastFetchedAt: true,
        lastRunStatus: true,
        lastError: true,
        createdAt: true,
        updatedAt: true,
      },
      take: 20,
    }),
  ]);
  const sourceManifests = getRuleProductionSourceManifests().map((manifest) => ({
    key: manifest.key,
    name: manifest.name,
    sourceType: manifest.sourceType,
    sourceUrl: manifest.sourceUrl,
    collectorKind: manifest.collectorKind,
    fetchMode: manifest.fetchMode,
    parserKind: manifest.parserKind,
    isEnabled: manifest.isEnabled ?? true,
    configSummary: {
      method:
        manifest.config && typeof manifest.config.method === "string"
          ? manifest.config.method
          : "GET",
      hasHeaders:
        Boolean(manifest.config) &&
        typeof manifest.config === "object" &&
        manifest.config !== null &&
        "headers" in manifest.config,
      hasBody:
        Boolean(manifest.config) &&
        typeof manifest.config === "object" &&
        manifest.config !== null &&
        "body" in manifest.config,
    },
  }));
  const activeRules = (() => {
    try {
      return activeConfig?.content
        ? normalizeRulesConfig(JSON.parse(activeConfig.content) as Record<string, unknown>)
        : null;
    } catch {
      return null;
    }
  })();

  return NextResponse.json({
    activeConfig: activeConfig
      ? {
          id: activeConfig.id,
          version: activeConfig.version,
          isActive: activeConfig.isActive,
          createdAt: activeConfig.createdAt,
          updatedAt: activeConfig.updatedAt,
        }
      : null,
    sourceManifests,
    sourceRegistries,
    drafts: drafts.map((draft) => {
      const validationState = (() => {
        try {
          const normalizedDraft = normalizeRulesConfig(JSON.parse(draft.content) as Record<string, unknown>);
          const validation = validateRulesConfig(normalizedDraft);
          const diff = diffRuleConfig(activeRules, normalizedDraft);
          return {
            validationSummary: validation.summary,
            isPublishable: validation.isPublishable,
            reviewDiff: diff,
          };
        } catch {
          return {
            validationSummary: "invalid: 1 errors, 0 warnings",
            isPublishable: false,
            reviewDiff: {
              hasChanges: false,
              summary: "无法生成差异预览",
              vatChanges: [],
              paymentMethodChanges: [],
              fallbackRateChanges: [],
            },
          };
        }
      })();

      return {
        id: draft.id,
        version: draft.version,
        status: draft.status,
        validationSummary: validationState.validationSummary,
        isPublishable: validationState.isPublishable,
        diffSummary: draft.diffSummary,
        reviewDiff: validationState.reviewDiff,
        generatedFromSnapshotIds: draft.generatedFromSnapshotIds
          ? JSON.parse(draft.generatedFromSnapshotIds)
          : [],
        createdAt: draft.createdAt,
        updatedAt: draft.updatedAt,
      };
    }),
    publishLogs: publishLogs.map((log) => ({
      ...log,
      draftVersion: log.draft.version,
    })),
  });
}
