"use client";

import { useState, useEffect, useCallback } from "react";
import type {
  RulesConfig,
  CalculateResult,
  FallbackRates,
  Currency,
} from "@/types";
import { calculate } from "@/lib/calculator";
import InputForm from "@/components/calculator/InputForm";
import ResultPanel from "@/components/calculator/ResultPanel";
import FloatingCard from "@/components/calculator/FloatingCard";

function fmt(n: number): string {
  return n.toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
}

function formatDateLabel(dateStr: string): string {
  if (!dateStr) return "-";
  const parts = dateStr.split("-");
  if (parts.length !== 3) return dateStr;
  return `${parts[0]}年${parts[1]}月${parts[2]}日`;
}

export default function Home() {
  const [rules, setRules] = useState<RulesConfig | null>(null);
  const [rates, setRates] = useState<FallbackRates>({ EUR: 1 });
  const [isLive, setIsLive] = useState(true);
  const [result, setResult] = useState<CalculateResult | null>(null);
  const [activeTab, setActiveTab] = useState<"input" | "result">("input");
  const [inputCurrency, setInputCurrency] = useState("CNY");
  const [copied, setCopied] = useState(false);

  // Fetch rules and rates on mount
  useEffect(() => {
    async function load() {
      try {
        const rulesRes = await fetch("/api/rules");
        const rulesData = await rulesRes.json();
        if (rulesData.content) {
          setRules(rulesData.content);
        }
      } catch {
        // Rules fetch failed, will show loading state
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
    }
    load();
  }, []);

  const handleCalculate = useCallback(
    (params: {
      itemValue: number;
      shipping: number;
      otherFulfillmentFee: number;
      productTaxCategoryId?: string;
      currency: string;
      country: string;
      paymentMethod: string;
      taxMode: string;
      dutyMode: string;
      manualDutyRate: string;
      hsCode: string;
      clearanceProvider: string;
      calculationDate: string;
    }) => {
      if (!rules) return;
      setInputCurrency(params.currency);
      const calcResult = calculate({
        rules,
        itemValue: params.itemValue,
        shipping: params.shipping,
        otherFulfillmentFee: params.otherFulfillmentFee,
        productTaxCategoryId: params.productTaxCategoryId,
        currency: params.currency,
        country: params.country,
        paymentMethod: params.paymentMethod,
        taxMode: params.taxMode,
        dutyMode: params.dutyMode,
        manualDutyRate: params.manualDutyRate,
        hsCode: params.hsCode,
        clearanceProvider: params.clearanceProvider,
        calculationDate: params.calculationDate,
        rates,
      });
      setResult(calcResult);
    },
    [rules, rates]
  );

  const handleCopy = useCallback(() => {
    if (!result) return;
    const taxModeLabel = result.taxMode === "ioss" ? "IOSS" : "到岸";
    const dutyModeLabel =
      result.dutyMode === "manual_rate"
        ? "手动税率"
        : result.dutyMode === "hs_code"
        ? "HS编码"
        : "按政策";
    const dutyDetail =
      result.dutyMode === "manual_rate"
        ? `${(result.dutyRate * 100).toFixed(2)}%`
        : result.dutyMode === "hs_code"
        ? result.hsMatchedPrefix
          ? `HS ${result.hsMatchedPrefix}`
          : result.hsCode || "未匹配到税率"
        : "按当前政策规则";
    const summaryLines = [
      `政策日期: ${formatDateLabel(result.calculationDate)}`,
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
        <p className="text-apple-secondary text-base">加载中...</p>
      </div>
    );
  }

  const currencies: Currency[] = rules.currencies || [];
  const defaultCurrency = inputCurrency;

  return (
    <div className="min-h-screen pb-24">
      {/* Header */}
      <div className="px-5 pt-8 pb-4">
        <h1 className="text-2xl font-bold text-apple-text">
          跨境卖家履约成本核算
        </h1>
        <p className="text-sm text-apple-secondary mt-1">
          按国家、政策与渠道快速试算订单履约总成本
        </p>
      </div>

      {/* Rate warning */}
      {!isLive && (
        <div className="mx-5 mb-4 bg-amber-50 border border-amber-200 rounded-2xl px-4 py-3 text-sm text-amber-700">
          当前使用离线汇率，数据可能不准确，请参考实际情况判断。
        </div>
      )}

      {/* Tab bar */}
      <div className="mx-5 mb-4 bg-apple-bg rounded-xl p-1 flex">
        <button
          onClick={() => setActiveTab("input")}
          className={`flex-1 py-2 text-sm font-medium rounded-lg transition-all ${
            activeTab === "input"
              ? "bg-white text-apple-text shadow-sm"
              : "text-apple-secondary"
          }`}
        >
          填写
        </button>
        <button
          onClick={() => setActiveTab("result")}
          className={`flex-1 py-2 text-sm font-medium rounded-lg transition-all ${
            activeTab === "result"
              ? "bg-white text-apple-text shadow-sm"
              : "text-apple-secondary"
          }`}
        >
          结果
        </button>
      </div>

      {/* Content */}
      <div className="px-5">
        {activeTab === "input" ? (
          <>
            <InputForm rules={rules} onCalculate={handleCalculate} />
            <FloatingCard
              result={result}
              rates={rates}
              currency={inputCurrency}
              onViewDetail={handleViewDetail}
            />
          </>
        ) : (
          <>
            <ResultPanel
              result={result}
              rates={rates}
              currencies={currencies}
              defaultCurrency={defaultCurrency}
            />
            {result && (
              <div className="mt-4 mb-8">
                <button
                  onClick={handleCopy}
                  className="w-full bg-apple-bg rounded-2xl px-4 py-3 text-sm font-medium text-apple-text active:scale-[0.98] transition-all"
                >
                  {copied ? "已复制" : "复制履约明细"}
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
