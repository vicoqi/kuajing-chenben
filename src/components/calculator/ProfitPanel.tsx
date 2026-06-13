"use client";

import { useState, useMemo, useCallback, useEffect } from "react";
import type {
  CalculateResult,
  RulesConfig,
  FallbackRates,
  Currency,
  CalculationInput,
  ProfitResult,
  PricingResult,
  ScenarioConfig,
  ScenarioResult,
} from "@/types";
import { calculate } from "@/lib/calculator";
import { calculateProfit, recommendPrice } from "@/lib/profit";
import { fmt, fmtPercent, findSymbol } from "@/lib/format";

interface ProfitPanelProps {
  result: CalculateResult | null;
  rules: RulesConfig;
  rates: FallbackRates;
  currencies: Currency[];
  defaultCurrency: string;
  baseInput: CalculationInput | null;
}

export default function ProfitPanel({
  result,
  rules,
  rates,
  currencies,
  defaultCurrency,
  baseInput,
}: ProfitPanelProps) {
  const [sellingPrice, setSellingPrice] = useState("");
  const [targetMargin, setTargetMargin] = useState("");
  const [profitCurrency, setProfitCurrency] = useState(defaultCurrency);
  const [scenarios, setScenarios] = useState<ScenarioConfig[]>([]);

  useEffect(() => {
    setProfitCurrency(defaultCurrency);
  }, [defaultCurrency]);

  const [addCountry, setAddCountry] = useState("");
  const [addPaymentMethod, setAddPaymentMethod] = useState("");
  const [addTaxMode, setAddTaxMode] = useState("");
  const profitResult: ProfitResult | null = useMemo(() => {
    if (!result || !sellingPrice || parseFloat(sellingPrice) <= 0) return null;
    return calculateProfit(
      result,
      parseFloat(sellingPrice),
      profitCurrency,
      rates,
      currencies
    );
  }, [result, sellingPrice, profitCurrency, rates, currencies]);

  const pricingResult: PricingResult | null = useMemo(() => {
    if (!result || !targetMargin) return null;
    const margin = parseFloat(targetMargin);
    if (isNaN(margin) || margin <= 0 || margin >= 100) return null;
    return recommendPrice(
      result,
      margin / 100,
      profitCurrency,
      rates,
      currencies
    );
  }, [result, targetMargin, profitCurrency, rates, currencies]);

  const scenarioResults: ScenarioResult[] = useMemo(() => {
    if (!baseInput) return [];
    const all: ScenarioResult[] = [];

    if (result) {
      all.push({
        config: { id: "__base__", label: "当前配置（基准）", overrides: {} },
        result,
        isCheapest: false,
        isMostExpensive: false,
      });
    }

    for (const sc of scenarios) {
      const merged: CalculationInput = { ...baseInput, ...sc.overrides };
      const r = calculate({ ...merged, rules, rates });
      all.push({
        config: sc,
        result: r,
        isCheapest: false,
        isMostExpensive: false,
      });
    }

    if (all.length >= 2) {
      const totals = all.map((s) => s.result.totalEUR);
      const min = Math.min(...totals);
      const max = Math.max(...totals);
      for (const s of all) {
        s.isCheapest = s.result.totalEUR === min;
        s.isMostExpensive = s.result.totalEUR === max;
      }
    }

    return all;
  }, [baseInput, scenarios, rules, rates, result]);

  const handleAddScenario = useCallback(() => {
    const overrides: Partial<CalculationInput> = {};
    const parts: string[] = [];

    if (addCountry) {
      const c = rules.countries?.find((x) => x.code === addCountry);
      if (c) {
        overrides.country = addCountry;
        parts.push(c.name);
      }
    }
    if (addPaymentMethod) {
      const p = rules.paymentMethods?.find((x) => x.id === addPaymentMethod);
      if (p) {
        overrides.paymentMethod = addPaymentMethod;
        parts.push(p.name);
      }
    }
    if (addTaxMode) {
      const t = rules.taxModes?.find((x) => x.id === addTaxMode);
      if (t) {
        overrides.taxMode = addTaxMode;
        parts.push(t.name);
      }
    }

    if (parts.length === 0) return;

    const id = `sc_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
    setScenarios((prev) => [
      ...prev,
      { id, label: parts.join(" · "), overrides },
    ]);
    setAddCountry("");
    setAddPaymentMethod("");
    setAddTaxMode("");
  }, [addCountry, addPaymentMethod, addTaxMode, rules]);

  const handleRemoveScenario = useCallback((id: string) => {
    setScenarios((prev) => prev.filter((s) => s.id !== id));
  }, []);

  const symbol = findSymbol(currencies, profitCurrency);

  if (!result) {
    return (
      <div className="text-center text-fresh-secondary py-12 text-sm">
        请先填写订单信息并完成成本核算
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="bg-white rounded-2xl shadow-sm p-5 space-y-4">
        <div>
          <h2 className="text-sm font-medium text-fresh-text">利润测算</h2>
          <p className="text-xs text-fresh-secondary mt-1">
            输入售价，实时计算利润和利润率。
          </p>
        </div>
        <div className="flex gap-2">
          <input
            type="number"
            inputMode="decimal"
            value={sellingPrice}
            onChange={(e) => setSellingPrice(e.target.value)}
            className="soft-field flex-1"
            placeholder="输入售价"
          />
          <select
            value={profitCurrency}
            onChange={(e) => setProfitCurrency(e.target.value)}
            className="soft-field w-[100px]"
          >
            {currencies.map((c) => (
              <option key={c.code} value={c.code}>
                {c.code}
              </option>
            ))}
          </select>
        </div>
        {profitResult && (
          <div className="space-y-2 pt-2 border-t border-fresh-border">
            <div className="flex justify-between items-center">
              <span className="text-sm text-fresh-secondary">履约总成本</span>
              <span className="text-sm font-mono text-fresh-text">
                {symbol} {fmt(profitResult.totalCostInCurrency)}
              </span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-sm text-fresh-secondary">利润</span>
              <span
                className={`text-lg font-serif font-bold font-mono ${
                  profitResult.profitInCurrency >= 0
                    ? "text-green-600"
                    : "text-red-500"
                }`}
              >
                {symbol} {fmt(profitResult.profitInCurrency)}
              </span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-sm text-fresh-secondary">利润率</span>
              <span
                className={`pill-chip ${
                  profitResult.profitMargin >= 0
                    ? "bg-green-50 border-green-200 text-green-700"
                    : "bg-red-50 border-red-200 text-red-600"
                }`}
              >
                {fmtPercent(profitResult.profitMargin)}
              </span>
            </div>
          </div>
        )}
      </div>

      <div className="bg-white rounded-2xl shadow-sm p-5 space-y-4">
        <div>
          <h2 className="text-sm font-medium text-fresh-text">定价建议</h2>
          <p className="text-xs text-fresh-secondary mt-1">
            输入目标利润率，反推建议售价。
          </p>
        </div>
        <div className="flex gap-2">
          <input
            type="number"
            inputMode="decimal"
            value={targetMargin}
            onChange={(e) => setTargetMargin(e.target.value)}
            className="soft-field flex-1"
            placeholder="目标利润率"
          />
          <div className="soft-field pointer-events-none flex min-w-[48px] items-center justify-center px-4 text-base text-fresh-secondary">
            %
          </div>
        </div>
        {pricingResult && (
          <div className="space-y-2 pt-2 border-t border-fresh-border">
            <div className="flex justify-between items-center">
              <span className="text-sm text-fresh-secondary">建议售价</span>
              <span className="text-lg font-serif font-bold text-fresh-text">
                {symbol} {fmt(pricingResult.recommendedPriceInCurrency)}
              </span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-sm text-fresh-secondary">对应利润</span>
              <span className="text-sm font-mono text-green-600">
                {symbol} {fmt(pricingResult.profitInCurrency)}
              </span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-sm text-fresh-secondary">成本占比</span>
              <span className="text-sm font-mono text-fresh-secondary">
                {fmtPercent(1 - pricingResult.targetMargin)}
              </span>
            </div>
          </div>
        )}
      </div>

      <div className="bg-white rounded-2xl shadow-sm p-5 space-y-4">
        <div>
          <h2 className="text-sm font-medium text-fresh-text">多场景对比</h2>
          <p className="text-xs text-fresh-secondary mt-1">
            对比不同国家、收款方式或税务模式的成本差异。
          </p>
        </div>

        <div className="space-y-2">
          <div className="flex gap-2">
            <select
              value={addCountry}
              onChange={(e) => setAddCountry(e.target.value)}
              className="soft-field flex-1 text-xs"
            >
              <option value="">目的国</option>
              {rules.countries?.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.flag} {c.name}
                </option>
              ))}
            </select>
            <select
              value={addPaymentMethod}
              onChange={(e) => setAddPaymentMethod(e.target.value)}
              className="soft-field flex-1 text-xs"
            >
              <option value="">收款方式</option>
              {rules.paymentMethods?.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
            <select
              value={addTaxMode}
              onChange={(e) => setAddTaxMode(e.target.value)}
              className="soft-field flex-1 text-xs"
            >
              <option value="">税务模式</option>
              {rules.taxModes?.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          </div>
          <button
            onClick={handleAddScenario}
            className="w-full soft-field text-center text-sm text-fresh-accent font-medium hover:bg-fresh-cream transition-colors cursor-pointer"
          >
            + 添加对比场景
          </button>
        </div>

        {scenarios.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {scenarios.map((sc) => (
              <span key={sc.id} className="pill-chip">
                {sc.label}
                <button
                  onClick={() => handleRemoveScenario(sc.id)}
                  className="ml-1 text-fresh-secondary hover:text-red-400"
                >
                  ×
                </button>
              </span>
            ))}
          </div>
        )}

        {scenarioResults.length >= 2 && (
          <div className="space-y-3 pt-2 border-t border-fresh-border">
            {scenarioResults.map((sr) => {
              const baseTotal = scenarioResults[0].result.totalInCurrency;
              const diff = sr.result.totalInCurrency - baseTotal;
              const diffPct =
                baseTotal > 0 ? diff / baseTotal : 0;
              const srSymbol = sr.result.symbol;
              const borderColor = sr.isCheapest
                ? "border-l-4 border-green-400"
                : sr.isMostExpensive
                ? "border-l-4 border-red-400"
                : "border-l-4 border-transparent";

              return (
                <div
                  key={sr.config.id}
                  className={`${borderColor} pl-3 py-2 rounded-r-xl bg-fresh-bg`}
                >
                  <div className="flex justify-between items-center">
                    <div>
                      <span className="text-sm text-fresh-text font-medium">
                        {sr.config.label}
                      </span>
                      {sr.isCheapest && (
                        <span className="ml-2 text-xs text-green-600 font-medium">
                          最低成本
                        </span>
                      )}
                      {sr.isMostExpensive && !sr.isCheapest && (
                        <span className="ml-2 text-xs text-red-500 font-medium">
                          最高成本
                        </span>
                      )}
                    </div>
                    <span className="text-sm font-mono font-medium text-fresh-text">
                      {srSymbol} {fmt(sr.result.totalInCurrency)}
                    </span>
                  </div>
                  {sr.config.id !== "__base__" && (
                    <div className="mt-1 text-xs text-fresh-secondary">
                      较基准{" "}
                      <span
                        className={
                          diff > 0
                            ? "text-red-500"
                            : diff < 0
                            ? "text-green-600"
                            : ""
                        }
                      >
                        {diff > 0 ? "+" : ""}
                        {srSymbol} {fmt(diff)} ({fmtPercent(diffPct)})
                      </span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {scenarios.length === 0 && (
          <p className="text-xs text-fresh-secondary text-center py-2">
            选择不同的国家、收款方式或税务模式添加对比场景
          </p>
        )}
      </div>
    </div>
  );
}
