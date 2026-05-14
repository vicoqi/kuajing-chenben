import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { calculate } from "@/lib/calculator";
import { fetchRates } from "@/lib/rates";
import { rateLimit } from "@/lib/rate-limit";
import type { RulesConfig } from "@/types";

export async function POST(request: NextRequest) {
  const ip = request.headers.get("x-forwarded-for") || request.headers.get("x-real-ip") || "unknown";
  const { allowed } = rateLimit(`calc:${ip}`, 30);
  if (!allowed) {
    return NextResponse.json({ error: "请求过于频繁，请稍后再试" }, { status: 429 });
  }

  const body = await request.json();
  const active = await prisma.ruleConfig.findFirst({
    where: { isActive: true },
    orderBy: { createdAt: "desc" },
  });
  if (!active) {
    return NextResponse.json({ error: "No active rules config" }, { status: 500 });
  }
  const rules = JSON.parse(active.content) as RulesConfig;
  const { rates } = await fetchRates(rules.fallbackRates);
  const result = calculate({
    rules,
    itemValue: body.itemValue || 0,
    shipping: body.shipping || 0,
    otherFulfillmentFee: body.otherFulfillmentFee || 0,
    productTaxCategoryId: body.productTaxCategoryId,
    currency: body.currency || "CNY",
    country: body.country || "DE",
    paymentMethod: body.paymentMethod || "credit_card",
    taxMode: body.taxMode || "arrival",
    dutyMode: body.dutyMode || "policy",
    manualDutyRate: body.manualDutyRate,
    hsCode: body.hsCode,
    clearanceProvider: body.clearanceProvider || "policy_default",
    calculationDate: body.calculationDate || new Date().toISOString().slice(0, 10),
    rates,
  });
  return NextResponse.json(result);
}
