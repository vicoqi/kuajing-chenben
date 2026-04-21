import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { CollectedRuleImportError, importCollectedRules } from "@/lib/rule-production/import-collected-rules";

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as {
      sourceType?: string;
      sourceKey?: string;
      sourceUrl?: string;
      version?: string;
      format?: "full_rules_config_v1" | "rules_patch_v1";
      payload?: Record<string, unknown>;
    };

    const result = await importCollectedRules(
      {
        sourceType: body.sourceType ?? "",
        sourceKey: body.sourceKey ?? "",
        sourceUrl: body.sourceUrl,
        version: body.version,
        format: body.format ?? "full_rules_config_v1",
        payload: body.payload ?? {},
      },
      {
        db: prisma,
      }
    );

    return NextResponse.json(
      {
        snapshot: {
          id: result.snapshot.id,
          sourceType: result.snapshot.sourceType,
          sourceKey: result.snapshot.sourceKey,
          sourceUrl: result.snapshot.sourceUrl,
          status: result.snapshot.status,
          fetchedAt: result.snapshot.fetchedAt,
          createdAt: result.snapshot.createdAt,
          updatedAt: result.snapshot.updatedAt,
        },
        skipped: result.skipped,
        skipReason: result.skipReason,
        draft: result.draft
          ? {
              id: result.draft.id,
              version: result.draft.version,
              status: result.draft.status,
              validationSummary: result.validation.summary,
              isPublishable: result.validation.isPublishable,
              diffSummary: result.draft.diffSummary,
              createdAt: result.draft.createdAt,
              updatedAt: result.draft.updatedAt,
              generatedFromSnapshotIds: result.draft.generatedFromSnapshotIds
                ? JSON.parse(result.draft.generatedFromSnapshotIds)
                : [],
            }
          : null,
        baseVersion: result.baseVersion,
        content: result.content,
      },
      { status: result.skipped ? 200 : 201 }
    );
  } catch (error) {
    if (error instanceof CollectedRuleImportError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }

    return NextResponse.json({ error: "Failed to import collected rules" }, { status: 500 });
  }
}
