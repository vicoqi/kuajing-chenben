import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { fetchRates } from "@/lib/rates";
import type { RulesConfig, FallbackRates } from "@/types";

export async function GET() {
  const active = await prisma.ruleConfig.findFirst({
    where: { isActive: true },
    orderBy: { createdAt: "desc" },
  });
  let fallbackRates: FallbackRates = { EUR: 1 };
  if (active) {
    const rules = JSON.parse(active.content) as RulesConfig;
    fallbackRates = rules.fallbackRates || fallbackRates;
  }
  const result = await fetchRates(fallbackRates);
  return NextResponse.json(result);
}
