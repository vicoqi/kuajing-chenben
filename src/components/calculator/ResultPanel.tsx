"use client";

import { useState, useMemo } from "react";
import type { CalculateResult, FallbackRates, Currency } from "@/types";
import PieChart from "./PieChart";
import ProportionBar from "./ProportionBar";
import BreakdownList from "./BreakdownList";

function fmt(n: number): string {
  return n.toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
}

interface ResultPanelProps {
  result: CalculateResult | null;
  rates: FallbackRates;
  currencies: Currency[];
  defaultCurrency: string;
}

export default function ResultPanel({
  result,
  rates,
  currencies,
  defaultCurrency,
}: ResultPanelProps) {
  const [displayCurrency, setDisplayCurrency] = useState(defaultCurrency);

  // Convert result amounts to display currency
  const convertedBreakdown = useMemo(() => {
    if (!result) return [];
    const srcRate = rates[result.currency] || 1;
    const dstRate = rates[displayCurrency] || 1;
    const dstConfig = currencies.find((c) => c.code === displayCurrency);
    const symbol = dstConfig ? dstConfig.symbol : displayCurrency;

    if (displayCurrency === result.currency) {
      return result.breakdown;
    }

    // Convert via EUR: src -> EUR -> dst
    return result.breakdown.map((item) => {
      const eurAmount = item.amountEUR;
      const converted = eurAmount * dstRate;
      return {
        ...item,
        amount: converted,
        currency: displayCurrency,
        symbol,
      };
    });
  }, [result, displayCurrency, rates, currencies]);

  const totalDisplay = useMemo(() => {
    if (!result) return 0;
    if (displayCurrency === result.currency) {
      return result.totalInCurrency;
    }
    const dstRate = rates[displayCurrency] || 1;
    return result.totalEUR * dstRate;
  }, [result, displayCurrency, rates]);

  const displaySymbol = useMemo(() => {
    const cfg = currencies.find((c) => c.code === displayCurrency);
    return cfg ? cfg.symbol : displayCurrency;
  }, [displayCurrency, currencies]);

  if (!result) {
    return (
      <div className="text-center text-apple-secondary py-12 text-sm">
        请填写商品信息以查看成本明细
      </div>
    );
  }

  const totalEUR = result.totalEUR;
  const taxModeLabel = result.taxMode === "ioss" ? "IOSS" : "到岸";
  const dutyModeLabel =
    result.dutyMode === "manual_rate"
      ? "手动税率"
      : result.dutyMode === "hs_code"
      ? "HS编码"
      : "按政策";

  return (
    <div className="space-y-4">
      {/* Total price card */}
      <div className="bg-white rounded-2xl shadow-sm p-5">
        <div className="flex items-center justify-between mb-1">
          <span className="text-sm text-apple-secondary">预估总成本</span>
          <select
            value={displayCurrency}
            onChange={(e) => setDisplayCurrency(e.target.value)}
            className="bg-apple-bg rounded-lg px-2 py-1 text-xs outline-none focus:ring-2 focus:ring-apple-blue"
          >
            {currencies.map((c) => (
              <option key={c.code} value={c.code}>
                {c.code}
              </option>
            ))}
          </select>
        </div>
        <div className="text-3xl font-bold text-apple-text">
          {displaySymbol} {fmt(totalDisplay)}
        </div>
        <div className="mt-1 text-xs text-apple-secondary">
          {displayCurrency !== "EUR" && (
            <span>EUR {fmt(totalEUR)} &middot; </span>
          )}
          <span>
            {taxModeLabel}模式 &middot; {dutyModeLabel}
          </span>
          {displayCurrency !== result.currency && result.currency !== "EUR" && (
            <span>
              {" "}
              &middot; 原币 {result.symbol} {fmt(result.totalInCurrency)}
            </span>
          )}
        </div>
      </div>

      {/* Pie chart card */}
      <div className="bg-white rounded-2xl shadow-sm p-5">
        <h3 className="text-sm font-medium text-apple-text mb-3">成本构成</h3>
        <PieChart breakdown={convertedBreakdown} />
      </div>

      {/* Proportion bar card */}
      <div className="bg-white rounded-2xl shadow-sm p-5">
        <h3 className="text-sm font-medium text-apple-text mb-3">比例分布</h3>
        <ProportionBar breakdown={convertedBreakdown} />
      </div>

      {/* Breakdown list card */}
      <div className="bg-white rounded-2xl shadow-sm p-5">
        <h3 className="text-sm font-medium text-apple-text mb-3">明细清单</h3>
        <BreakdownList breakdown={convertedBreakdown} />
      </div>
    </div>
  );
}
