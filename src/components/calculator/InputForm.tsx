"use client";

import { useState, useCallback, useEffect } from "react";
import type { RulesConfig, CalculationInput, ProductTaxCategory } from "@/types";
import { formatDateCN, findSymbol } from "@/lib/format";
import { PRESETS } from "@/lib/presets";

interface InputFormProps {
  rules: RulesConfig;
  onCalculate: (params: CalculationInput) => void;
}

function formatPolicyLabel(policy: { effectiveFrom: string; effectiveTo?: string }) {
  const from = formatDateCN(policy.effectiveFrom, "");
  const to = policy.effectiveTo ? formatDateCN(policy.effectiveTo, "") : "至今";
  const today = new Date().toISOString().slice(0, 10);
  const suffix = policy.effectiveFrom > today ? "（预计）" : "";
  return `${from} - ${to} 政策${suffix}`;
}

export default function InputForm({ rules, onCalculate }: InputFormProps) {
  const [itemValue, setItemValue] = useState<string>("0");
  const [shipping, setShipping] = useState<string>("0");
  const [otherFulfillmentFee, setOtherFulfillmentFee] = useState<string>("0");
  const [productTaxCategoryId, setProductTaxCategoryId] = useState<string>("");
  const [currency, setCurrency] = useState<string>(
    () => rules.currencies?.[0]?.code || ""
  );
  const [country, setCountry] = useState<string>(
    () => rules.countries?.[0]?.code || ""
  );
  const [paymentMethod, setPaymentMethod] = useState<string>(
    () => rules.paymentMethods?.[0]?.id || ""
  );
  const [taxMode, setTaxMode] = useState<string>(
    () => rules.taxModes?.[0]?.id || ""
  );
  const [dutyMode, setDutyMode] = useState<string>(
    () => rules.dutyModes?.[0]?.id || ""
  );
  const [manualDutyRate, setManualDutyRate] = useState<string>("");
  const [hsCode, setHsCode] = useState<string>("");
  const [clearanceProvider, setClearanceProvider] = useState<string>(
    () => rules.clearanceProviders?.[0]?.id || ""
  );
  const [calculationDate, setCalculationDate] = useState<string>(
    () => new Date().toISOString().slice(0, 10)
  );
  const [shippingHelpOpen, setShippingHelpOpen] = useState(false);
  const [otherFulfillmentFeeHelpOpen, setOtherFulfillmentFeeHelpOpen] = useState(false);
  const [dutyHelpOpen, setDutyHelpOpen] = useState(false);
  const [clearanceHelpOpen, setClearanceHelpOpen] = useState(false);
  const [hasTouchedAmount, setHasTouchedAmount] = useState(false);

  const doCalculate = useCallback(() => {
    if (!hasTouchedAmount) return;
    onCalculate({
      itemValue: parseFloat(itemValue) || 0,
      shipping: parseFloat(shipping) || 0,
      otherFulfillmentFee: parseFloat(otherFulfillmentFee) || 0,
      productTaxCategoryId: productTaxCategoryId || undefined,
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
    itemValue, shipping, otherFulfillmentFee, productTaxCategoryId, currency, country, paymentMethod,
    taxMode, dutyMode, manualDutyRate, hsCode, clearanceProvider,
    calculationDate, onCalculate, hasTouchedAmount,
  ]);

  useEffect(() => {
    if (!currency || !country || !paymentMethod) return;
    const timer = setTimeout(() => {
      doCalculate();
    }, 150);
    return () => clearTimeout(timer);
  }, [doCalculate, currency, country, paymentMethod]);

  const applyPreset = useCallback((overrides: Partial<CalculationInput>) => {
    if (overrides.itemValue !== undefined) setItemValue(String(overrides.itemValue));
    if (overrides.shipping !== undefined) setShipping(String(overrides.shipping));
    if (overrides.otherFulfillmentFee !== undefined)
      setOtherFulfillmentFee(String(overrides.otherFulfillmentFee));
    if (overrides.productTaxCategoryId !== undefined)
      setProductTaxCategoryId(overrides.productTaxCategoryId);
    if (overrides.currency) setCurrency(overrides.currency);
    if (overrides.country) setCountry(overrides.country);
    if (overrides.paymentMethod) setPaymentMethod(overrides.paymentMethod);
    if (overrides.taxMode) setTaxMode(overrides.taxMode);
    if (overrides.dutyMode) setDutyMode(overrides.dutyMode);
    if (overrides.manualDutyRate !== undefined)
      setManualDutyRate(String(overrides.manualDutyRate));
    if (overrides.hsCode) setHsCode(overrides.hsCode);
    if (overrides.clearanceProvider) setClearanceProvider(overrides.clearanceProvider);
    setHasTouchedAmount(true);
  }, []);

  const [activePreset, setActivePreset] = useState<string>("");

  const currencies = rules.currencies || [];
  const countries = rules.countries || [];
  const productTaxCategories: ProductTaxCategory[] =
    rules.productTaxCategories || [];
  const paymentMethods = rules.paymentMethods || [];
  const taxModes = rules.taxModes || [];
  const dutyModes = rules.dutyModes || [];
  const clearanceProviders = rules.clearanceProviders || [];
  const policyTimeline = rules.policyTimeline || [];

  const sortedTimeline = [...policyTimeline].sort((a, b) =>
    a.effectiveFrom.localeCompare(b.effectiveFrom)
  );

  const selectedCurrencySymbol = findSymbol(currencies, currency);

  return (
    <div className="space-y-4">
      <div className="bg-white rounded-2xl shadow-sm p-4">
        <p className="text-xs text-fresh-secondary mb-2">快速场景预设</p>
        <div className="flex flex-wrap gap-2">
          {PRESETS.map((preset) => (
            <button
              key={preset.id}
              onClick={() => {
                applyPreset(preset.overrides);
                setActivePreset(preset.id);
              }}
              className={`pill-chip transition-colors ${
                activePreset === preset.id
                  ? "border-fresh-accent text-fresh-accent bg-fresh-cream"
                  : "text-fresh-text"
              }`}
            >
              <span className="mr-1">{preset.icon}</span>
              {preset.label}
            </button>
          ))}
        </div>
      </div>
      <div className="bg-white rounded-2xl shadow-sm p-5 space-y-4">
        <div>
          <label className="text-sm font-medium text-fresh-text mb-1.5 block">
            商品价值
          </label>
          <div className="flex gap-2">
            <input
              type="number"
              inputMode="decimal"
              value={itemValue}
              onChange={(e) => { setItemValue(e.target.value); setHasTouchedAmount(true); }}
              className="soft-field flex-1"
              placeholder="0.00"
            />
            <select
              value={currency}
              onChange={(e) => setCurrency(e.target.value)}
              className="soft-field w-[132px] sm:w-[148px]"
            >
              {currencies.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.code} ({c.symbol})
                </option>
              ))}
            </select>
          </div>
        </div>

        {productTaxCategories.length > 0 && (
          <div>
            <label className="text-sm font-medium text-fresh-text mb-1.5 block">
              商品税类
            </label>
            <select
              value={productTaxCategoryId}
              onChange={(e) => setProductTaxCategoryId(e.target.value)}
              className="soft-field w-full"
            >
              <option value="">标准税率</option>
              {productTaxCategories.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                </option>
              ))}
            </select>
          </div>
        )}

        <div>
          <div className="flex items-center gap-2 mb-1.5">
            <label className="text-sm font-medium text-fresh-text">
              物流成本
            </label>
            <button
              type="button"
              onClick={() => setShippingHelpOpen(!shippingHelpOpen)}
              className="soft-inline-action"
              aria-label="查看物流成本说明"
            >
              <span className="soft-help">?</span>
              {shippingHelpOpen ? "收起" : "说明"}
            </button>
          </div>
          {shippingHelpOpen && (
            <div className="soft-note soft-note-accent mb-2">
              默认按全链路物流总成本理解，通常可包含国内集货、国际运输和末端派送。
              如果你的报价已经是整包物流价，就不要再单独重复计入头程或尾程。
            </div>
          )}
          <div className="flex gap-2">
            <input
              type="number"
              inputMode="decimal"
              value={shipping}
              onChange={(e) => { setShipping(e.target.value); setHasTouchedAmount(true); }}
              className="soft-field flex-1"
              placeholder="0.00"
            />
            <div className="soft-field pointer-events-none flex min-w-[72px] items-center justify-center px-4 text-base text-fresh-secondary">
              {selectedCurrencySymbol || currency}
            </div>
          </div>
        </div>

        <div>
          <div className="flex items-center gap-2 mb-1.5">
            <label className="text-sm font-medium text-fresh-text">
              其他履约费用
            </label>
            <button
              type="button"
              onClick={() =>
                setOtherFulfillmentFeeHelpOpen(!otherFulfillmentFeeHelpOpen)
              }
              className="soft-inline-action"
              aria-label="查看其他履约费用说明"
            >
              <span className="soft-help">?</span>
              {otherFulfillmentFeeHelpOpen ? "收起" : "说明"}
            </button>
          </div>
          {otherFulfillmentFeeHelpOpen && (
            <div className="soft-note soft-note-accent mb-2">
              用于录入按单发生、但不属于商品成本、物流、税费、清关费或支付汇损的其他履约成本，
              例如保险费、特殊申报费、偏远地区附加费或临时渠道附加费。
            </div>
          )}
          <div className="flex gap-2">
            <input
              type="number"
              inputMode="decimal"
              value={otherFulfillmentFee}
              onChange={(e) => { setOtherFulfillmentFee(e.target.value); setHasTouchedAmount(true); }}
              className="soft-field flex-1"
              placeholder="0.00"
            />
            <div className="soft-field pointer-events-none flex min-w-[72px] items-center justify-center px-4 text-base text-fresh-secondary">
              {selectedCurrencySymbol || currency}
            </div>
          </div>
        </div>
      </div>

      <div className="bg-white rounded-2xl shadow-sm p-5 space-y-4">
        <div>
          <h2 className="text-sm font-medium text-fresh-text">目的地与政策</h2>
          <p className="text-xs text-fresh-secondary mt-1">
            按目的国和政策日期确定税费适用口径。
          </p>
        </div>

        <div>
          <label className="text-sm font-medium text-fresh-text mb-1.5 block">
            目的国
          </label>
          <select
            value={country}
            onChange={(e) => setCountry(e.target.value)}
            className="soft-field w-full"
          >
            {countries.map((c) => (
              <option key={c.code} value={c.code}>
                {c.flag} {c.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="text-sm font-medium text-fresh-text mb-1.5 block">
            政策日期
          </label>
          <select
            value={calculationDate}
            onChange={(e) => setCalculationDate(e.target.value)}
            className="soft-field w-full"
          >
            {sortedTimeline.map((policy) => {
              const from = policy.effectiveFrom;
              return (
                <option key={from} value={from}>
                  {formatPolicyLabel(policy)}
                </option>
              );
            })}
          </select>
        </div>
      </div>

      <div className="bg-white rounded-2xl shadow-sm p-5 space-y-4">
        <div>
          <h2 className="text-sm font-medium text-fresh-text">税务与渠道</h2>
          <p className="text-xs text-fresh-secondary mt-1">
            选择收款、税务、关税和清关方式，系统会实时重算结果。
          </p>
        </div>

        <div>
          <label className="text-sm font-medium text-fresh-text mb-1.5 block">
            收款方式
          </label>
          <select
            value={paymentMethod}
            onChange={(e) => setPaymentMethod(e.target.value)}
            className="soft-field w-full"
          >
            {paymentMethods.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
          {paymentMethod === "wise" && (
            <p className="text-xs text-fresh-secondary mt-1.5">
              Wise 费率为参考估值，实际费用因走廊和金额而异。
            </p>
          )}
        </div>

        <div>
          <label className="text-sm font-medium text-fresh-text mb-1.5 block">
            税务模式
          </label>
          <select
            value={taxMode}
            onChange={(e) => setTaxMode(e.target.value)}
            className="soft-field w-full"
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
            <label className="text-sm font-medium text-fresh-text">
              关税模式
            </label>
            <button
              type="button"
              onClick={() => setDutyHelpOpen(!dutyHelpOpen)}
              className="soft-inline-action"
            >
              <span className="soft-help">?</span>
              {dutyHelpOpen ? "收起" : "说明"}
            </button>
          </div>
          {dutyHelpOpen && (
            <div className="soft-note soft-note-accent mb-2">
              选择关税计算方式。「按政策」将根据目的地国家政策自动判断关税税率，「手动输入」允许您直接指定税率，「HS编码」将根据商品编码匹配对应税率。
            </div>
          )}
          <select
            value={dutyMode}
            onChange={(e) => setDutyMode(e.target.value)}
            className="soft-field w-full"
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
            <label className="text-sm font-medium text-fresh-text mb-1.5 block">
              手动关税率 (%)
            </label>
            <input
              type="number"
              inputMode="decimal"
              step="0.01"
              value={manualDutyRate}
              onChange={(e) => setManualDutyRate(e.target.value)}
              className="soft-field w-full"
              placeholder="例如 5 表示 5%"
            />
          </div>
        )}

        {dutyMode === "hs_code" && (
          <div>
            <label className="text-sm font-medium text-fresh-text mb-1.5 block">
              HS Code
            </label>
            <input
              type="text"
              value={hsCode}
              onChange={(e) => setHsCode(e.target.value)}
              className="soft-field w-full"
              placeholder="输入商品 HS 编码"
            />
          </div>
        )}

        <div>
          <div className="flex items-center gap-2 mb-1.5">
            <label className="text-sm font-medium text-fresh-text">
              清关渠道
            </label>
            <button
              type="button"
              onClick={() => setClearanceHelpOpen(!clearanceHelpOpen)}
              className="soft-inline-action"
            >
              <span className="soft-help">?</span>
              {clearanceHelpOpen ? "收起" : "说明"}
            </button>
          </div>
          {clearanceHelpOpen && (
            <div className="soft-note soft-note-accent mb-2">
              选择清关服务提供商。不同渠道的清关费用可能不同，部分渠道遵循政策默认费用。
            </div>
          )}
          <select
            value={clearanceProvider}
            onChange={(e) => setClearanceProvider(e.target.value)}
            className="soft-field w-full"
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
