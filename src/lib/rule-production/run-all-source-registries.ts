import { appendRuleProductionLog } from "@/lib/rule-production/log-run-event";
import { runSourceRegistry, type RunSourceRegistryResult } from "@/lib/rule-production/run-source-registry";

type SourceRegistrySummary = {
  id: string;
  key: string;
  name: string;
  sourceType: string;
  sourceUrl: string;
  collectorKind: string;
  fetchMode: string;
  parserKind: string;
  config: string | null;
  isEnabled: boolean;
  lastFetchedAt: Date | null;
  lastRunStatus: string | null;
  lastError: string | null;
  createdAt: Date;
  updatedAt: Date;
};

function readMinIntervalMinutes(config: string | null) {
  if (!config) {
    return null;
  }

  try {
    const parsed = JSON.parse(config) as unknown;
    if (
      parsed &&
      typeof parsed === "object" &&
      !Array.isArray(parsed) &&
      "scheduler" in parsed &&
      parsed.scheduler &&
      typeof parsed.scheduler === "object" &&
      !Array.isArray(parsed.scheduler) &&
      "minIntervalMinutes" in parsed.scheduler
    ) {
      const value = Number(parsed.scheduler.minIntervalMinutes);
      return Number.isFinite(value) && value > 0 ? value : null;
    }
  } catch {
    return null;
  }

  return null;
}

function shouldDeferRegistry(registry: SourceRegistrySummary, now: Date) {
  const minIntervalMinutes = readMinIntervalMinutes(registry.config);
  if (!minIntervalMinutes || !registry.lastFetchedAt) {
    return false;
  }

  const elapsedMs = now.getTime() - registry.lastFetchedAt.getTime();
  return elapsedMs < minIntervalMinutes * 60 * 1000;
}

type RunAllDb = {
  sourceRegistry: {
    findMany(args: {
      where: { isEnabled: boolean };
      orderBy: { createdAt: "asc" | "desc" };
    }): Promise<SourceRegistrySummary[]>;
    findUnique(args: { where: { key: string } }): Promise<SourceRegistrySummary | null>;
    update(args: {
      where: { key: string };
      data: {
        lastFetchedAt?: Date;
        lastRunStatus?: string;
        lastError?: string | null;
      };
    }): Promise<SourceRegistrySummary>;
  };
  ruleConfig: {
    findFirst(args: {
      where: { isActive: boolean };
      orderBy: { createdAt: "asc" | "desc" };
    }): Promise<{
      id: string;
      version: string;
      isActive: boolean;
      content: string;
      createdAt: Date;
      updatedAt: Date;
    } | null>;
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
    }): Promise<{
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
    }>;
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
    }): Promise<{
      id: string;
      version: string;
      status: string;
      content: string;
      validationSummary: string | null;
      diffSummary: string | null;
      generatedFromSnapshotIds: string | null;
      createdAt: Date;
      updatedAt: Date;
    }>;
  };
};

export type RunAllSourceRegistriesResult = {
  total: number;
  successCount: number;
  skippedCount: number;
  failureCount: number;
  mode: "run" | "probe";
  results: Array<
    | {
        key: string;
        status: "success";
        draftVersion: string;
        validationSummary: string;
        isPublishable: boolean;
        mode: "run" | "probe";
      }
    | {
        key: string;
        status: "skipped";
        skipReason: string | null;
        validationSummary: string;
        isPublishable: boolean;
        mode: "run" | "probe";
      }
    | {
        key: string;
        status: "failed";
        error: string;
        mode: "run" | "probe";
      }
  >;
};

export async function runAllSourceRegistries(
  options: {
    db: RunAllDb;
    fetchImpl?: typeof fetch;
    now?: Date;
    dryRun?: boolean;
    respectMinInterval?: boolean;
  }
): Promise<RunAllSourceRegistriesResult> {
  const mode = options.dryRun ? "probe" : "run";
  const now = options.now ?? new Date();
  const registries = await options.db.sourceRegistry.findMany({
    where: { isEnabled: true },
    orderBy: { createdAt: "asc" },
  });

  const results: RunAllSourceRegistriesResult["results"] = [];

  for (const registry of registries) {
    if (options.respectMinInterval && shouldDeferRegistry(registry, now)) {
      results.push({
        key: registry.key,
        status: "skipped",
        skipReason: "not_due_yet",
        validationSummary: "deferred by scheduler cadence",
        isPublishable: true,
        mode,
      });
      continue;
    }

    try {
      const result: RunSourceRegistryResult = await runSourceRegistry(registry.key, {
        db: options.db,
        fetchImpl: options.fetchImpl,
        now,
        dryRun: options.dryRun,
      });

      if (result.importResult.skipped) {
        results.push({
          key: registry.key,
          status: "skipped",
          skipReason: result.importResult.skipReason,
          validationSummary: result.importResult.validation.summary,
          isPublishable: result.importResult.validation.isPublishable,
          mode: result.mode,
        });
      } else if (result.importResult.draft) {
        results.push({
          key: registry.key,
          status: "success",
          draftVersion: result.importResult.draft.version,
          validationSummary: result.importResult.validation.summary,
          isPublishable: result.importResult.validation.isPublishable,
          mode: result.mode,
        });
      } else {
        results.push({
          key: registry.key,
          status: "failed",
          error: "Import completed without a draft result",
          mode: result.mode,
        });
      }
    } catch (error) {
      results.push({
        key: registry.key,
        status: "failed",
        error: error instanceof Error ? error.message : "Unknown run-all error",
        mode,
      });
    }
  }

  const successCount = results.filter((result) => result.status === "success").length;
  const skippedCount = results.filter((result) => result.status === "skipped").length;
  const failureCount = results.length - successCount - skippedCount;

  await appendRuleProductionLog({
    scope: "batch",
    event: mode === "probe" ? "probe_all_sources_completed" : "run_all_sources_completed",
    mode,
    ranAt: now.toISOString(),
    total: results.length,
    successCount,
    skippedCount,
    failureCount,
    results,
  });

  return {
    total: results.length,
    successCount,
    skippedCount,
    failureCount,
    mode,
    results,
  };
}
