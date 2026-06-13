"use client";

import { useState, useMemo, useEffect } from "react";
import type {
  CalculateResult,
  FallbackRates,
  Currency,
} from "@/types";
import { fmt, formatDateCN, getTaxDutyLabels, findSymbol, CONFIDENCE_META } from "@/lib/format";
import PieChart from "./PieChart";
import ProportionBar from "./ProportionBar";
import BreakdownList from "./BreakdownList";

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

  useEffect(() => {
    setDisplayCurrency(defaultCurrency);
  }, [defaultCurrency]);

  const convertedBreakdown = useMemo(() => {
    if (!result) return [];
    const dstRate = rates[displayCurrency] || 1;
    const symbol = findSymbol(currencies, displayCurrency);

    if (displayCurrency === result.currency) {
      return result.breakdown;
    }

    return result.breakdown.map((item) => ({
      ...item,
      amount: item.amountEUR * dstRate,
      amountEURMin: item.amountEURMin * dstRate,
      amountEURMax: item.amountEURMax * dstRate,
      currency: displayCurrency,
      symbol,
    }));
  }, [result, displayCurrency, rates, currencies]);

  const dstRate = rates[displayCurrency] || 1;
  const sameCurrency = result ? displayCurrency === result.currency : true;
  const totalDisplay = !result
    ? 0
    : sameCurrency
    ? result.totalInCurrency
    : result.totalEUR * dstRate;
  const totalMinDisplay = !result ? 0 : result.totalEURMin * dstRate;
  const totalMaxDisplay = !result ? 0 : result.totalEURMax * dstRate;

  const displaySymbol = useMemo(() => {
    return findSymbol(currencies, displayCurrency);
  }, [displayCurrency, currencies]);

  if (!result) {
    return (
      <div className="text-center text-fresh-secondary py-12 text-sm">
        请填写订单信息以查看履约成本明细
      </div>
    );
  }

  const totalEUR = result.totalEUR;
  const showRange =
    result.overallConfidence !== "high" &&
    result.warnings.every((w) => w.code !== "currency_rate_not_found");
  const conf = CONFIDENCE_META[result.overallConfidence];
  const { taxModeLabel, dutyModeLabel, dutyDetail } = getTaxDutyLabels(result);

  return (
    <div className="space-y-4">
      {result.warnings.length > 0 && (
        <div className="bg-amber-50 border border-amber-200/60 rounded-2xl px-4 py-3">
          <h3 className="text-sm font-medium text-amber-800 mb-2">计算提醒</h3>
          <div className="space-y-1">
            {result.warnings.map((warning, i) => (
              <p key={warning.code + i} className={`text-sm ${
                warning.code === "currency_rate_not_found"
                  ? "text-red-600 font-medium"
                  : "text-amber-700"
              }`}>
                {warning.message}
              </p>
            ))}
          </div>
        </div>
      )}

      <div className="surface-card p-5">
        <div className="flex items-center justify-between mb-1">
          <span className="text-sm text-fresh-secondary">
            订单履约总成本{showRange ? "（预估区间）" : ""}
          </span>
          <select
            value={displayCurrency}
            onChange={(e) => setDisplayCurrency(e.target.value)}
            className="soft-field w-[80px] px-2 py-1.5 text-xs"
          >
            {currencies.map((c) => (
              <option key={c.code} value={c.code}>
                {c.code}
              </option>
            ))}
          </select>
        </div>
        <div className="font-serif text-3xl font-bold text-fresh-text">
          {showRange ? (
            <>
              {displaySymbol} {fmt(totalMinDisplay)}
              <span className="text-fresh-secondary"> ~ </span>
              {fmt(totalMaxDisplay)}
            </>
          ) : (
            <>
              {displaySymbol} {fmt(totalDisplay)}
            </>
          )}
        </div>
        <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-fresh-secondary">
          {showRange && (
            <span className="pill-chip border-fresh-border">
              <span className={conf.color}>{conf.icon}</span> 置信度{conf.label} · 估算值 {fmt(totalDisplay)}
            </span>
          )}
          {displayCurrency !== "EUR" && (
            <span>EUR {fmt(totalEUR)} &middot;</span>
          )}
          <span>
            {taxModeLabel}模式 &middot; {dutyModeLabel}
          </span>
          {displayCurrency !== result.currency && result.currency !== "EUR" && (
            <span>
              &middot; 原币 {result.symbol} {fmt(result.totalInCurrency)}
            </span>
          )}
        </div>
      </div>

      <div className="bg-white rounded-2xl shadow-sm p-5">
        <h3 className="text-sm font-medium text-fresh-text mb-3">核算口径</h3>
        <div className="space-y-3 text-sm">
          <div className="flex justify-between">
            <span className="text-fresh-secondary">政策日期</span>
            <span className="text-fresh-text">{formatDateCN(result.calculationDate)}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-fresh-secondary">商品税类</span>
            <span className="text-fresh-text">{result.productTaxCategoryName || "标准税率"}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-fresh-secondary">税务模式</span>
            <span className="text-fresh-text">{taxModeLabel}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-fresh-secondary">关税模式</span>
            <span className="text-fresh-text">{dutyModeLabel} &middot; {dutyDetail}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-fresh-secondary">清关渠道</span>
            <span className="text-fresh-text">{result.clearanceProviderName || "政策默认"}</span>
          </div>
        </div>
      </div>

      <div className="bg-white rounded-2xl shadow-sm p-5">
        <h3 className="text-sm font-medium text-fresh-text mb-3">履约成本构成</h3>
        <PieChart breakdown={convertedBreakdown} />
      </div>

      <div className="bg-white rounded-2xl shadow-sm p-5">
        <h3 className="text-sm font-medium text-fresh-text mb-3">履约成本比例</h3>
        <ProportionBar breakdown={convertedBreakdown} />
      </div>

      <div className="bg-white rounded-2xl shadow-sm p-5">
        <h3 className="text-sm font-medium text-fresh-text mb-3">履约成本明细</h3>
        <BreakdownList breakdown={convertedBreakdown} />
      </div>
    </div>
  );
}
