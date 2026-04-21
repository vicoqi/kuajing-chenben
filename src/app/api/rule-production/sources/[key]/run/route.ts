import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { SourceRegistryRunError, runSourceRegistry } from "@/lib/rule-production/run-source-registry";

export async function POST(
  _request: Request,
  context: { params: Promise<{ key: string }> }
) {
  try {
    const { key } = await context.params;
    const result = await runSourceRegistry(key, {
      db: prisma,
    });

    return NextResponse.json({
      registry: {
        key: result.registry.key,
        lastFetchedAt: result.registry.lastFetchedAt,
        lastRunStatus: result.registry.lastRunStatus,
        lastError: result.registry.lastError,
      },
      skipped: result.importResult.skipped,
      skipReason: result.importResult.skipReason,
      draft: result.importResult.draft
        ? {
            id: result.importResult.draft.id,
            version: result.importResult.draft.version,
            status: result.importResult.draft.status,
            validationSummary: result.importResult.validation.summary,
            isPublishable: result.importResult.validation.isPublishable,
            diffSummary: result.importResult.draft.diffSummary,
          }
        : null,
      baseVersion: result.importResult.baseVersion,
    });
  } catch (error) {
    if (error instanceof SourceRegistryRunError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }

    return NextResponse.json({ error: "Failed to run source registry" }, { status: 500 });
  }
}
