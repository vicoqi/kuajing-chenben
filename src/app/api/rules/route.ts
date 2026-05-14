import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { rateLimit } from "@/lib/rate-limit";

export async function GET(request: NextRequest) {
  const ip = request.headers.get("x-forwarded-for") || request.headers.get("x-real-ip") || "unknown";
  const { allowed } = rateLimit(`rules:${ip}`, 60);
  if (!allowed) {
    return NextResponse.json({ error: "请求过于频繁，请稍后再试" }, { status: 429 });
  }
  const active = await prisma.ruleConfig.findFirst({
    where: { isActive: true },
    orderBy: { createdAt: "desc" },
  });
  if (!active) {
    return NextResponse.json({ error: "No active config found" }, { status: 404 });
  }
  return NextResponse.json({
    id: active.id,
    version: active.version,
    isActive: active.isActive,
    content: JSON.parse(active.content),
    createdAt: active.createdAt,
    updatedAt: active.updatedAt,
  });
}

export async function PUT(request: NextRequest) {
  const body = await request.json();
  const { version, content } = body;
  if (!version || !content) {
    return NextResponse.json({ error: "version and content are required" }, { status: 400 });
  }
  await prisma.ruleConfig.updateMany({ where: { isActive: true }, data: { isActive: false } });
  const newConfig = await prisma.ruleConfig.create({
    data: { version, isActive: true, content: JSON.stringify(content) },
  });
  return NextResponse.json({
    id: newConfig.id,
    version: newConfig.version,
    isActive: newConfig.isActive,
    content: JSON.parse(newConfig.content),
    createdAt: newConfig.createdAt,
    updatedAt: newConfig.updatedAt,
  });
}
