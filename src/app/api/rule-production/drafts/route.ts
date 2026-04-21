import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { RuleDraftImportError, createRuleDraftFromRawJson } from "@/lib/rule-production/create-rule-draft";

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as {
      sourceType?: string;
      sourceKey?: string;
      sourceUrl?: string;
      rawJson?: string | Record<string, unknown>;
      version?: string;
    };

    const result = await createRuleDraftFromRawJson({
      sourceType: body.sourceType ?? "",
      sourceKey: body.sourceKey ?? "",
      sourceUrl: body.sourceUrl,
      rawJson: body.rawJson ?? "",
      version: body.version,
    }, {
      db: prisma,
    });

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
        draft: {
          id: result.draft.id,
          version: result.draft.version,
          status: result.draft.status,
          validationSummary: result.validation.summary,
          isPublishable: result.validation.isPublishable,
          createdAt: result.draft.createdAt,
          updatedAt: result.draft.updatedAt,
          generatedFromSnapshotIds: result.draft.generatedFromSnapshotIds
            ? JSON.parse(result.draft.generatedFromSnapshotIds)
            : [],
        },
        content: result.content,
      },
      { status: 201 }
    );
  } catch (error) {
    if (error instanceof RuleDraftImportError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }

    return NextResponse.json({ error: "Failed to create rule draft" }, { status: 500 });
  }
}
