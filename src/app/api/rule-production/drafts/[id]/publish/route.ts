import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { RuleDraftPublishError, publishRuleDraft } from "@/lib/rule-production/publish-rule-draft";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = (await request.json().catch(() => ({}))) as {
      operator?: string;
      notes?: string;
    };

    const result = await publishRuleDraft(
      {
        draftId: id,
        operator: body.operator,
        notes: body.notes,
      },
      {
        db: prisma,
      }
    );

    return NextResponse.json({
      draft: {
        id: result.draft.id,
        version: result.draft.version,
        status: result.draft.status,
        updatedAt: result.draft.updatedAt,
      },
      activeConfig: {
        id: result.activeConfig.id,
        version: result.activeConfig.version,
        isActive: result.activeConfig.isActive,
        createdAt: result.activeConfig.createdAt,
        updatedAt: result.activeConfig.updatedAt,
      },
      publishLog: {
        id: result.publishLog.id,
        publishedVersion: result.publishLog.publishedVersion,
        operator: result.publishLog.operator,
        notes: result.publishLog.notes,
        publishedAt: result.publishLog.publishedAt,
      },
      previousActiveVersion: result.previousActiveVersion,
    });
  } catch (error) {
    if (error instanceof RuleDraftPublishError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }

    return NextResponse.json({ error: "Failed to publish rule draft" }, { status: 500 });
  }
}
