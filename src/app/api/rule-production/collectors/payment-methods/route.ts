import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  PaymentMethodCollectorError,
  collectPaymentMethodRates,
  type PaymentMethodRateRow,
} from "@/lib/rule-production/collect-payment-method-rates";

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as {
      sourceKey?: string;
      sourceUrl?: string;
      version?: string;
      rows?: PaymentMethodRateRow[];
    };

    const result = await collectPaymentMethodRates(
      {
        sourceKey: body.sourceKey ?? "",
        sourceUrl: body.sourceUrl,
        version: body.version,
        rows: body.rows ?? [],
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
      { status: 201 }
    );
  } catch (error) {
    if (error instanceof PaymentMethodCollectorError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }

    return NextResponse.json({ error: "Failed to collect payment method rates" }, { status: 500 });
  }
}
