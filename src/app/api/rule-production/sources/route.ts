import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const sources = await prisma.sourceRegistry.findMany({
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json(sources);
}

export async function POST(request: NextRequest) {
  const body = (await request.json()) as {
    key?: string;
    name?: string;
    sourceType?: string;
    sourceUrl?: string;
    collectorKind?: string;
    fetchMode?: string;
    parserKind?: string;
    config?: Record<string, unknown>;
    isEnabled?: boolean;
  };

  if (
    !body.key ||
    !body.name ||
    !body.sourceType ||
    !body.sourceUrl ||
    !body.collectorKind ||
    !body.parserKind
  ) {
    return NextResponse.json(
      {
        error: "key, name, sourceType, sourceUrl, collectorKind and parserKind are required",
      },
      { status: 400 }
    );
  }

  const source = await prisma.sourceRegistry.create({
    data: {
      key: body.key.trim(),
      name: body.name.trim(),
      sourceType: body.sourceType.trim(),
      sourceUrl: body.sourceUrl.trim(),
      collectorKind: body.collectorKind.trim(),
      fetchMode: body.fetchMode?.trim() || "json",
      parserKind: body.parserKind.trim(),
      config: body.config ? JSON.stringify(body.config) : undefined,
      isEnabled: body.isEnabled ?? true,
    },
  });

  return NextResponse.json(source, { status: 201 });
}
