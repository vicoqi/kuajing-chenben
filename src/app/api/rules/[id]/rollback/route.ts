import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function POST(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const target = await prisma.ruleConfig.findUnique({ where: { id } });
  if (!target) {
    return NextResponse.json({ error: "Config not found" }, { status: 404 });
  }
  await prisma.ruleConfig.updateMany({ where: { isActive: true }, data: { isActive: false } });
  await prisma.ruleConfig.update({ where: { id }, data: { isActive: true } });
  return NextResponse.json({ success: true, activeVersion: target.version });
}
