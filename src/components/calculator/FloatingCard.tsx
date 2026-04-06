"use client";

import type { CalculateResult, FallbackRates } from "@/types";

function fmt(n: number): string {
  return n.toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
}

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

  // Convert total to the given currency
  const srcRate = rates[result.currency] || 1;
  const dstRate = rates[currency] || 1;
  const totalInDisplay =
    currency === result.currency
      ? result.totalInCurrency
      : result.totalEUR * dstRate;

  // Find the symbol for the display currency from the result breakdown
  const symbol =
    currency === result.currency
      ? result.symbol
      : result.breakdown.length > 0 && currency === result.breakdown[0].currency
      ? result.breakdown[0].symbol
      : currency;

  return (
    <div className="fixed bottom-0 left-0 right-0 bg-white shadow-[0_-2px_20px_rgba(0,0,0,0.08)] px-5 py-4 z-50">
      <div className="max-w-lg mx-auto flex items-center justify-between">
        <div>
          <div className="text-xs text-apple-secondary">预估总成本</div>
          <div className="text-xl font-bold text-apple-text">
            {symbol} {fmt(totalInDisplay)}
          </div>
        </div>
        <button
          onClick={onViewDetail}
          className="bg-apple-blue text-white px-6 py-2.5 rounded-full text-sm font-medium active:bg-apple-blue-active active:scale-95 transition-all"
        >
          查看明细
        </button>
      </div>
    </div>
  );
}
