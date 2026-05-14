"use client";

import type { CalculateResult, FallbackRates } from "@/types";
import { fmt } from "@/lib/format";

interface FloatingCardProps {
  result: CalculateResult | null;
  rates: FallbackRates;
  currency: string;
  onViewDetail: () => void;
}

export default function FloatingCard({
  result,
  rates,
  currency,
  onViewDetail,
}: FloatingCardProps) {
  if (!result) return null;

  const dstRate = rates[currency] || 1;
  const totalInDisplay =
    currency === result.currency
      ? result.totalInCurrency
      : result.totalEUR * dstRate;

  const symbol =
    currency === result.currency
      ? result.symbol
      : result.breakdown.length > 0 && currency === result.breakdown[0].currency
      ? result.breakdown[0].symbol
      : currency;

  return (
    <div className="fixed bottom-0 left-0 right-0 z-50 bg-white/95 backdrop-blur-sm border-t border-fresh-border px-5 py-4">
      <div className="mx-auto flex max-w-lg items-center justify-between">
        <div>
          <div className="text-xs text-fresh-secondary">订单履约总成本</div>
          <div className="mt-0.5 text-xl font-bold text-fresh-text">
            {symbol} {fmt(totalInDisplay)}
          </div>
        </div>
        <button
          onClick={onViewDetail}
          className="primary-cta px-6 py-2.5 text-sm font-medium active:scale-95 active:bg-fresh-accent-hover"
        >
          查看明细
        </button>
      </div>
    </div>
  );
}
