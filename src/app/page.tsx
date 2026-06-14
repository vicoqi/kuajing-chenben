"use client";

import { useState, useEffect, useCallback } from "react";
import type {
  RulesConfig,
  CalculateResult,
  FallbackRates,
  Currency,
  CalculationInput,
} from "@/types";
import { calculate } from "@/lib/calculator";
import { fmt, formatDateCN, getTaxDutyLabels } from "@/lib/format";
import InputForm from "@/components/calculator/InputForm";
import ResultPanel from "@/components/calculator/ResultPanel";
import FloatingCard from "@/components/calculator/FloatingCard";
import ProfitPanel from "@/components/calculator/ProfitPanel";
import FlowDiagram from "@/components/calculator/FlowDiagram";

export default function Home() {
  const [rules, setRules] = useState<RulesConfig | null>(null);
  const [rates, setRates] = useState<FallbackRates>({ EUR: 1 });
  const [ratesLoaded, setRatesLoaded] = useState(false);
  const [isLive, setIsLive] = useState(true);
  const [result, setResult] = useState<CalculateResult | null>(null);
  const [activeTab, setActiveTab] = useState<"input" | "result" | "profit" | "viz">("input");
  const [inputCurrency, setInputCurrency] = useState("CNY");
  const [baseInput, setBaseInput] = useState<CalculationInput | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    async function load() {
      try {
        const rulesRes = await fetch("/api/rules");
        const rulesData = await rulesRes.json();
        if (rulesData.content) {
          setRules(rulesData.content);
        }
      } catch {
        // Rules fetch failed
      }

      try {
        const ratesRes = await fetch("/api/rates");
        const ratesData = await ratesRes.json();
        if (ratesData.rates) {
          setRates(ratesData.rates);
          setIsLive(ratesData.isLive !== false);
        } else if (ratesData.isLive === false) {
          setIsLive(false);
          if (ratesData.rates) setRates(ratesData.rates);
        }
      } catch {
        setIsLive(false);
      }
      setRatesLoaded(true);
    }
    load();
  }, []);

  const handleCalculate = useCallback(
    (params: CalculationInput) => {
      if (!rules || !ratesLoaded) return;
      setInputCurrency(params.currency);
      setBaseInput(params);
      const calcResult = calculate({ ...params, rules, rates });
      setResult(calcResult);
    },
    [rules, rates, ratesLoaded]
  );

  const handleCopy = useCallback(() => {
    if (!result) return;
    const { taxModeLabel, dutyModeLabel, dutyDetail } = getTaxDutyLabels(result);
    const summaryLines = [
      `政策日期: ${formatDateCN(result.calculationDate)}`,
      `商品税类: ${result.productTaxCategoryName || "标准税率"}`,
      `税务模式: ${taxModeLabel}`,
      `关税模式: ${dutyModeLabel} · ${dutyDetail}`,
      `清关渠道: ${result.clearanceProviderName || "政策默认"}`,
    ];
    const lines = result.breakdown.map(
      (item) => `${item.label}: ${item.symbol} ${fmt(item.amount)}`
    );
    const warningLines = result.warnings.map(
      (warning) => `提醒: ${warning.message}`
    );
    const total = `订单履约总成本: ${result.symbol} ${fmt(result.totalInCurrency)}`;
    const text = [
      "订单履约成本明细",
      ...summaryLines,
      ...warningLines,
      ...lines,
      total,
    ].join("\n");
    navigator.clipboard.writeText(text).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  }, [result]);

  const handleViewDetail = useCallback(() => {
    setActiveTab("result");
  }, []);

  if (!rules) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <p className="text-fresh-secondary text-base">加载中...</p>
      </div>
    );
  }

  const currencies: Currency[] = rules.currencies || [];

  return (
    <div className="min-h-screen pb-24">
      <div className="px-5 pt-8 pb-4">
        <h1 className="font-serif text-2xl font-bold text-fresh-text">
          跨境卖家履约成本核算
        </h1>
        <p className="text-sm text-fresh-secondary mt-1">
          按国家、政策与渠道快速试算订单履约总成本
        </p>
      </div>

      {!isLive && (
        <div className="mx-5 mb-4 bg-amber-50 border border-amber-200/60 rounded-2xl px-4 py-3 text-sm text-amber-700">
          当前使用离线汇率，数据可能不准确，请参考实际情况判断。
        </div>
      )}

      <div className="segmented-shell mx-5 mb-4 flex">
        <button
          onClick={() => setActiveTab("input")}
          className={`segmented-option flex-1 ${
            activeTab === "input" ? "segmented-option-active" : ""
          }`}
        >
          填写
        </button>
        <button
          onClick={() => setActiveTab("result")}
          className={`segmented-option flex-1 ${
            activeTab === "result" ? "segmented-option-active" : ""
          }`}
        >
          结果
        </button>
        <button
          onClick={() => setActiveTab("profit")}
          className={`segmented-option flex-1 ${
            activeTab === "profit" ? "segmented-option-active" : ""
          }`}
        >
          利润
        </button>
        <button
          onClick={() => setActiveTab("viz")}
          className={`segmented-option flex-1 ${
            activeTab === "viz" ? "segmented-option-active" : ""
          }`}
        >
          流程
        </button>
      </div>

      <div className="px-5">
        <div style={{ display: activeTab === "input" ? "block" : "none" }}>
          <InputForm rules={rules} onCalculate={handleCalculate} />
          <FloatingCard
            result={result}
            rates={rates}
            currency={inputCurrency}
            currencies={currencies}
            onViewDetail={handleViewDetail}
          />
        </div>
        <div style={{ display: activeTab === "result" ? "block" : "none" }}>
          <ResultPanel
            result={result}
            rates={rates}
            currencies={currencies}
            defaultCurrency={inputCurrency}
          />
          {result && (
            <div className="mt-4 mb-8">
              <button
                onClick={handleCopy}
                className={`w-full rounded-2xl px-4 py-3 text-sm font-medium active:scale-[0.98] transition-all ${
                  copied
                    ? "surface-card text-fresh-text"
                    : "primary-cta"
                }`}
              >
                {copied ? "已复制" : "复制履约明细"}
              </button>
            </div>
          )}
        </div>
        <div style={{ display: activeTab === "profit" ? "block" : "none" }}>
          <ProfitPanel
            result={result}
            rules={rules}
            rates={rates}
            currencies={currencies}
            defaultCurrency={inputCurrency}
            baseInput={baseInput}
          />
          <FloatingCard
            result={result}
            rates={rates}
            currency={inputCurrency}
            currencies={currencies}
            onViewDetail={handleViewDetail}
          />
        </div>
        <div style={{ display: activeTab === "viz" ? "block" : "none" }}>
          <FlowDiagram result={result} />
          <FloatingCard
            result={result}
            rates={rates}
            currency={inputCurrency}
            currencies={currencies}
            onViewDetail={handleViewDetail}
          />
        </div>
      </div>

      <div className="px-5 py-6 text-center">
        <p className="text-xs text-fresh-secondary leading-relaxed">
          本工具提供的计算结果仅供参考，实际费用以海关、税务及支付机构官方数据为准。
        </p>
      </div>
    </div>
  );
}
