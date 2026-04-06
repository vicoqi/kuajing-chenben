import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const config = await prisma.ruleConfig.findUnique({ where: { id } });
  if (!config) {
    return NextResponse.json({ error: "Config not found" }, { status: 404 });
  }
  return NextResponse.json({
    id: config.id,
    version: config.version,
    isActive: config.isActive,
    content: JSON.parse(config.content),
    createdAt: config.createdAt,
    updatedAt: config.updatedAt,
  });
}
