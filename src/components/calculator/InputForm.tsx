"use client";

import { useState, useCallback, useEffect } from "react";
import type { RulesConfig } from "@/types";

interface InputFormProps {
  rules: RulesConfig;
  onCalculate: (params: {
    itemValue: number;
    shipping: number;
    currency: string;
    country: string;
    paymentMethod: string;
    taxMode: string;
    dutyMode: string;
    manualDutyRate: string;
    hsCode: string;
    clearanceProvider: string;
    calculationDate: string;
  }) => void;
}

function formatDateISO(dateStr: string): string {
  if (!dateStr) return "";
  const parts = dateStr.split("-");
  if (parts.length !== 3) return dateStr;
  return `${parts[0]}年${parts[1]}月${parts[2]}日`;
}

function formatPolicyLabel(policy: { effectiveFrom: string; effectiveTo?: string }) {
  const from = formatDateISO(policy.effectiveFrom);
  const to = policy.effectiveTo ? formatDateISO(policy.effectiveTo) : "至今";
  return `${from} - ${to} 政策`;
}

export default function InputForm({ rules, onCalculate }: InputFormProps) {
  const [itemValue, setItemValue] = useState<string>("0");
  const [shipping, setShipping] = useState<string>("0");
  const [currency, setCurrency] = useState<string>("");
  const [country, setCountry] = useState<string>("");
  const [paymentMethod, setPaymentMethod] = useState<string>("");
  const [taxMode, setTaxMode] = useState<string>("");
  const [dutyMode, setDutyMode] = useState<string>("");
  const [manualDutyRate, setManualDutyRate] = useState<string>("");
  const [hsCode, setHsCode] = useState<string>("");
  const [clearanceProvider, setClearanceProvider] = useState<string>("");
  const [calculationDate, setCalculationDate] = useState<string>("");
  const [dutyHelpOpen, setDutyHelpOpen] = useState(false);
  const [clearanceHelpOpen, setClearanceHelpOpen] = useState(false);

  // Initialize defaults from rules
  useEffect(() => {
    if (!rules) return;
    const currencies = rules.currencies || [];
    const countries = rules.countries || [];
    const paymentMethods = rules.paymentMethods || [];
    const taxModes = rules.taxModes || [];
    const dutyModes = rules.dutyModes || [];
    const clearanceProviders = rules.clearanceProviders || [];

    if (currencies.length > 0 && !currency) setCurrency(currencies[0].code);
    if (countries.length > 0 && !country) setCountry(countries[0].code);
    if (paymentMethods.length > 0 && !paymentMethod) setPaymentMethod(paymentMethods[0].id);
    if (taxModes.length > 0 && !taxMode) setTaxMode(taxModes[0].id);
    if (dutyModes.length > 0 && !dutyMode) setDutyMode(dutyModes[0].id);
    if (clearanceProviders.length > 0 && !clearanceProvider) setClearanceProvider(clearanceProviders[0].id);

    // Default calculation date to today
    if (!calculationDate) {
      const today = new Date().toISOString().slice(0, 10);
      setCalculationDate(today);
    }
  }, [rules]);

  // Auto-calculate on every input change
  const doCalculate = useCallback(() => {
    onCalculate({
      itemValue: parseFloat(itemValue) || 0,
      shipping: parseFloat(shipping) || 0,
      currency: currency,
      country: country,
      paymentMethod: paymentMethod,
      taxMode: taxMode,
      dutyMode: dutyMode,
      manualDutyRate: manualDutyRate,
      hsCode: hsCode,
      clearanceProvider: clearanceProvider,
      calculationDate: calculationDate,
    });
  }, [
    itemValue, shipping, currency, country, paymentMethod,
    taxMode, dutyMode, manualDutyRate, hsCode, clearanceProvider,
    calculationDate, onCalculate,
  ]);

  useEffect(() => {
    if (!currency || !country || !paymentMethod) return;
    const timer = setTimeout(() => {
      doCalculate();
    }, 150);
    return () => clearTimeout(timer);
  }, [doCalculate, currency, country, paymentMethod]);

  const currencies = rules.currencies || [];
  const countries = rules.countries || [];
  const paymentMethods = rules.paymentMethods || [];
  const taxModes = rules.taxModes || [];
  const dutyModes = rules.dutyModes || [];
  const clearanceProviders = rules.clearanceProviders || [];
  const policyTimeline = rules.policyTimeline || [];

  const sortedTimeline = [...policyTimeline].sort((a, b) =>
    a.effectiveFrom.localeCompare(b.effectiveFrom)
  );

  const selectedCurrencySymbol =
    currencies.find((c) => c.code === currency)?.symbol || "";

  return (
    <div className="space-y-4">
      {/* Card 1: Item Value + Shipping */}
      <div className="bg-white rounded-2xl shadow-sm p-5 space-y-4">
        <div>
          <label className="text-sm font-medium text-apple-text mb-1.5 block">
            商品价值
          </label>
          <div className="flex gap-2">
            <input
              type="number"
              inputMode="decimal"
              value={itemValue}
              onChange={(e) => setItemValue(e.target.value)}
              className="flex-1 bg-apple-bg rounded-xl px-4 py-3 text-base outline-none focus:ring-2 focus:ring-apple-blue"
              placeholder="0.00"
            />
            <select
              value={currency}
              onChange={(e) => setCurrency(e.target.value)}
              className="bg-apple-bg rounded-xl px-4 py-3 text-base outline-none focus:ring-2 focus:ring-apple-blue"
            >
              {currencies.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.code} ({c.symbol})
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label className="text-sm font-medium text-apple-text mb-1.5 block">
            国际运费
          </label>
          <div className="flex gap-2">
            <input
              type="number"
              inputMode="decimal"
              value={shipping}
              onChange={(e) => setShipping(e.target.value)}
              className="flex-1 bg-apple-bg rounded-xl px-4 py-3 text-base outline-none focus:ring-2 focus:ring-apple-blue"
              placeholder="0.00"
            />
            <div className="bg-apple-bg rounded-xl px-4 py-3 text-base text-apple-secondary flex items-center min-w-[60px] justify-center">
              {selectedCurrencySymbol || currency}
            </div>
          </div>
        </div>
      </div>

      {/* Card 2: Country + Policy Date */}
      <div className="bg-white rounded-2xl shadow-sm p-5 space-y-4">
        <div>
          <label className="text-sm font-medium text-apple-text mb-1.5 block">
            目的国
          </label>
          <select
            value={country}
            onChange={(e) => setCountry(e.target.value)}
            className="w-full bg-apple-bg rounded-xl px-4 py-3 text-base outline-none focus:ring-2 focus:ring-apple-blue"
          >
            {countries.map((c) => (
              <option key={c.code} value={c.code}>
                {c.flag} {c.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="text-sm font-medium text-apple-text mb-1.5 block">
            政策日期
          </label>
          <select
            value={calculationDate}
            onChange={(e) => setCalculationDate(e.target.value)}
            className="w-full bg-apple-bg rounded-xl px-4 py-3 text-base outline-none focus:ring-2 focus:ring-apple-blue"
          >
            {sortedTimeline.map((policy) => {
              const from = policy.effectiveFrom;
              // Use effectiveFrom as the value
              return (
                <option key={from} value={from}>
                  {formatPolicyLabel(policy)}
                </option>
              );
            })}
          </select>
        </div>
      </div>

      {/* Card 3: Payment, Tax, Duty, Clearance */}
      <div className="bg-white rounded-2xl shadow-sm p-5 space-y-4">
        <div>
          <label className="text-sm font-medium text-apple-text mb-1.5 block">
            支付渠道
          </label>
          <select
            value={paymentMethod}
            onChange={(e) => setPaymentMethod(e.target.value)}
            className="w-full bg-apple-bg rounded-xl px-4 py-3 text-base outline-none focus:ring-2 focus:ring-apple-blue"
          >
            {paymentMethods.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="text-sm font-medium text-apple-text mb-1.5 block">
            税务模式
          </label>
          <select
            value={taxMode}
            onChange={(e) => setTaxMode(e.target.value)}
            className="w-full bg-apple-bg rounded-xl px-4 py-3 text-base outline-none focus:ring-2 focus:ring-apple-blue"
          >
            {taxModes.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <div className="flex items-center gap-2 mb-1.5">
            <label className="text-sm font-medium text-apple-text">
              关税模式
            </label>
            <button
              type="button"
              onClick={() => setDutyHelpOpen(!dutyHelpOpen)}
              className="w-5 h-5 rounded-full bg-apple-secondary/20 text-apple-secondary text-xs flex items-center justify-center"
            >
              ?
            </button>
          </div>
          {dutyHelpOpen && (
            <div className="bg-apple-bg rounded-xl p-3 text-sm text-apple-secondary mb-2">
              选择关税计算方式。「按政策」将根据目的地国家政策自动判断关税税率，「手动输入」允许您直接指定税率，「HS编码」将根据商品编码匹配对应税率。
            </div>
          )}
          <select
            value={dutyMode}
            onChange={(e) => setDutyMode(e.target.value)}
            className="w-full bg-apple-bg rounded-xl px-4 py-3 text-base outline-none focus:ring-2 focus:ring-apple-blue"
          >
            {dutyModes.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </select>
        </div>

        {dutyMode === "manual_rate" && (
          <div>
            <label className="text-sm font-medium text-apple-text mb-1.5 block">
              手动关税率 (%)
            </label>
            <input
              type="number"
              inputMode="decimal"
              step="0.01"
              value={manualDutyRate}
              onChange={(e) => setManualDutyRate(e.target.value)}
              className="w-full bg-apple-bg rounded-xl px-4 py-3 text-base outline-none focus:ring-2 focus:ring-apple-blue"
              placeholder="例如 5 表示 5%"
            />
          </div>
        )}

        {dutyMode === "hs_code" && (
          <div>
            <label className="text-sm font-medium text-apple-text mb-1.5 block">
              HS Code
            </label>
            <input
              type="text"
              value={hsCode}
              onChange={(e) => setHsCode(e.target.value)}
              className="w-full bg-apple-bg rounded-xl px-4 py-3 text-base outline-none focus:ring-2 focus:ring-apple-blue"
              placeholder="输入商品 HS 编码"
            />
          </div>
        )}

        <div>
          <div className="flex items-center gap-2 mb-1.5">
            <label className="text-sm font-medium text-apple-text">
              清关渠道
            </label>
            <button
              type="button"
              onClick={() => setClearanceHelpOpen(!clearanceHelpOpen)}
              className="w-5 h-5 rounded-full bg-apple-secondary/20 text-apple-secondary text-xs flex items-center justify-center"
            >
              ?
            </button>
          </div>
          {clearanceHelpOpen && (
            <div className="bg-apple-bg rounded-xl p-3 text-sm text-apple-secondary mb-2">
              选择清关服务提供商。不同渠道的清关费用可能不同，部分渠道遵循政策默认费用。
            </div>
          )}
          <select
            value={clearanceProvider}
            onChange={(e) => setClearanceProvider(e.target.value)}
            className="w-full bg-apple-bg rounded-xl px-4 py-3 text-base outline-none focus:ring-2 focus:ring-apple-blue"
          >
            {clearanceProviders.map((cp) => (
              <option key={cp.id} value={cp.id}>
                {cp.name}
              </option>
            ))}
          </select>
        </div>
      </div>
    </div>
  );
}
