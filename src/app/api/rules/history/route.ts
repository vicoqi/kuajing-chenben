import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const configs = await prisma.ruleConfig.findMany({
    orderBy: { createdAt: "desc" },
    select: { id: true, version: true, isActive: true, createdAt: true, updatedAt: true },
  });
  return NextResponse.json(configs);
}
