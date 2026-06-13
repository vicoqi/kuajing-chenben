/**
 * Pure calculation engine — zero side effects, zero DOM operations
 * Takes a parameter object, returns a complete cost breakdown result
 */
import type {
  CalculateParams,
  CalculateResult,
  PolicyTimeline,
  HsDutyRates,
  HsDutyRule,
  CalculationWarning,
  Confidence,
  DutyRange,
} from "../types";

function isNumber(value: unknown): value is number {
  return typeof value === "number" && isFinite(value);
}

function asNumber(value: unknown, fallback: number): number {
  return isNumber(value) ? value : fallback;
}

function todayISODate(): string {
  return new Date().toISOString().slice(0, 10);
}

function resolvePolicy(
  rules: { policyTimeline?: PolicyTimeline[] },
  calculationDate: string
): { policy: Partial<PolicyTimeline>; exactMatched: boolean } {
  const timeline = rules.policyTimeline || [];
  if (!timeline.length) return { policy: {}, exactMatched: false };

  const date = calculationDate || todayISODate();
  let matched: PolicyTimeline | null = null;

  timeline.forEach(function (policy) {
    const from = policy.effectiveFrom || "0000-01-01";
    const to = policy.effectiveTo || "9999-12-31";
    if (date >= from && date <= to) {
      if (
        !matched ||
        from > (matched.effectiveFrom || "0000-01-01")
      ) {
        matched = policy;
      }
    }
  });

  if (matched) return { policy: matched, exactMatched: true };

  let latestBefore: PolicyTimeline | null = null;
  timeline.forEach(function (policy) {
    const from = policy.effectiveFrom || "0000-01-01";
    if (from <= date) {
      if (
        !latestBefore ||
        from > (latestBefore.effectiveFrom || "0000-01-01")
      ) {
        latestBefore = policy;
      }
    }
  });

  return {
    policy: latestBefore || timeline[0] || {},
    exactMatched: false,
  };
}

function parseRate(value: unknown): number | null {
  if (isNumber(value)) return value;
  if (typeof value === "string" && value.trim() !== "") {
    const parsed = parseFloat(value);
    if (isFinite(parsed)) return parsed;
  }
  return null;
}

function normalizeRateInput(value: unknown): number | null {
  const parsed = parseRate(value);
  if (!isNumber(parsed)) return null;
  const normalized = parsed! > 1 ? parsed! / 100 : parsed!;
  if (normalized < 0) return 0;
  return normalized;
}

function normalizeHsCode(value: unknown): string {
  return String(value || "").replace(/\D/g, "");
}

function resolveHSDutyRate(
  hsDutyRates: HsDutyRates,
  hsCode: string
): { rate: number | null; hsCode: string; matchedPrefix: string | null } {
  const normalizedCode = normalizeHsCode(hsCode);
  if (!normalizedCode || !hsDutyRates) {
    return { rate: null, hsCode: normalizedCode, matchedPrefix: null };
  }

  for (let len = Math.min(10, normalizedCode.length); len >= 2; len--) {
    const prefix = normalizedCode.slice(0, len);
    const rate = normalizeRateInput(hsDutyRates[prefix]);
    if (isNumber(rate)) {
      return { rate: rate, hsCode: normalizedCode, matchedPrefix: prefix };
    }
  }

  return { rate: null, hsCode: normalizedCode, matchedPrefix: null };
}

function resolveDutyMode(dutyMode: string): string {
  if (dutyMode === "manual_rate" || dutyMode === "hs_code") return dutyMode;
  return "policy";
}

function resolveHsDutyRates(
  rules: { hsDutyRules?: HsDutyRule[]; hsDutyRates?: HsDutyRates },
  calculationDate: string
): {
  rates: HsDutyRates;
  exactMatched: boolean;
  usedVersionedRules: boolean;
} {
  const versionedRules: HsDutyRule[] = rules.hsDutyRules || [];
  if (!versionedRules.length) {
    return {
      rates: rules.hsDutyRates || {},
      exactMatched: true,
      usedVersionedRules: false,
    };
  }

  const date = calculationDate || todayISODate();
  let matched: HsDutyRule | null = null;

  versionedRules.forEach(function (rule) {
    const from = rule.effectiveFrom || "0000-01-01";
    const to = rule.effectiveTo || "9999-12-31";
    if (date >= from && date <= to) {
      if (!matched || from > (matched.effectiveFrom || "0000-01-01")) {
        matched = rule;
      }
    }
  });

  if (matched) {
    const m: HsDutyRule = matched;
    return {
      rates: m.rates || {},
      exactMatched: true,
      usedVersionedRules: true,
    };
  }

  let latestBefore: HsDutyRule | null = null;
  versionedRules.forEach(function (rule) {
    const from = rule.effectiveFrom || "0000-01-01";
    if (from <= date) {
      if (!latestBefore || from > (latestBefore.effectiveFrom || "0000-01-01")) {
        latestBefore = rule;
      }
    }
  });

  return {
    rates: (latestBefore || versionedRules[0] || { rates: {} }).rates || {},
    exactMatched: false,
    usedVersionedRules: true,
  };
}

const DUTY_CAP_CEILING = 0.15;

function computeDutyRange(args: {
  duty: number;
  dutyBaseEUR: number;
  policyDutyRate: number;
  dutyRateSource: string;
  isSmallParcel: boolean;
  dutyFixedEUR: number;
  matchedPrefix: string | null;
}): DutyRange {
  const {
    duty,
    dutyBaseEUR,
    policyDutyRate,
    dutyRateSource,
    isSmallParcel,
    dutyFixedEUR,
    matchedPrefix,
  } = args;

  if (isSmallParcel) {
    return { min: dutyFixedEUR, max: dutyFixedEUR, confidence: "high" };
  }
  // No duty to pay (below threshold or zero-rated) → certain.
  if (duty === 0) {
    return { min: 0, max: 0, confidence: "high" };
  }

  if (dutyRateSource === "hs_code") {
    const len = matchedPrefix ? matchedPrefix.length : 6;
    const band = 0.30 - Math.min(0.2, Math.max(0, len - 6) * 0.05);
    return {
      min: Math.max(0, duty * (1 - band)),
      max: duty * (1 + band),
      confidence: "medium",
    };
  }

  if (dutyRateSource === "manual_rate") {
    return { min: duty * 0.9, max: duty * 1.1, confidence: "medium" };
  }

  // policy default (guess) or policy_fallback_* — actual HS classification unknown.
  const cap = Math.min(policyDutyRate * 2.4, DUTY_CAP_CEILING);
  const max = dutyBaseEUR * cap;
  const isFallback =
    dutyRateSource === "policy_fallback_manual_invalid" ||
    dutyRateSource === "policy_fallback_hs_not_found";
  return {
    min: 0,
    max,
    confidence: "low",
    note: isFallback
      ? "您提供的 HS/手动税率无效，已回退政策默认估算，偏差可能较大"
      : `未做 HS 分类，实际关税可能为 0 至 €${max.toFixed(0)}`,
  };
}

export function calculate(params: CalculateParams): CalculateResult {
  const rules = params.rules || ({} as CalculateParams["rules"]);
  const itemValue = params.itemValue || 0;
  const shipping = params.shipping || 0;
  const otherFulfillmentFeeInput = params.otherFulfillmentFee || 0;
  const productTaxCategoryId = params.productTaxCategoryId || "";
  const currency = params.currency;
  const country = params.country;
  const paymentMethod = params.paymentMethod;
  const taxMode = params.taxMode || "arrival";
  const dutyMode = resolveDutyMode(params.dutyMode);
  const manualDutyRateInput = params.manualDutyRate;
  const hsCodeInput = params.hsCode || "";
  const clearanceProvider = params.clearanceProvider || "policy_default";
  const calculationDate = params.calculationDate || todayISODate();
  const rates = params.rates;
  const resolvedPolicy = resolvePolicy(rules, calculationDate);
  const policy = resolvedPolicy.policy;
  const warnings: CalculationWarning[] = [];

  const countries = rules.countries || [];
  const paymentMethods = rules.paymentMethods || [];
  const currencies = rules.currencies || [];
  const productTaxCategories = rules.productTaxCategories || [];
  const clearanceProviders = rules.clearanceProviders || [];

  const countryConfig = countries.find(function (c) {
    return c.code === country;
  });
  const selectedProductTaxCategory = productTaxCategories.find(function (category) {
    return category.id === productTaxCategoryId;
  });
  if (productTaxCategoryId && !selectedProductTaxCategory) {
    warnings.push({
      code: "product_tax_category_not_found",
      message: `未找到商品税类 ${productTaxCategoryId} 的配置，已回退到国家标准 VAT。`,
    });
  }
  if (!countryConfig) {
    warnings.push({
      code: "country_not_found",
      message: `未找到目的国 ${country} 的税率配置，已回退到默认 VAT 20%。`,
    });
  }
  const defaultVatRate = countryConfig
    ? isNumber(countryConfig.vatRule?.defaultVat)
      ? countryConfig.vatRule!.defaultVat
      : countryConfig.vat
    : 0.2;
  const categoryVatRate =
    selectedProductTaxCategory &&
    countryConfig?.vatRule?.categoryRates &&
    isNumber(countryConfig.vatRule.categoryRates[selectedProductTaxCategory.id])
      ? countryConfig.vatRule.categoryRates[selectedProductTaxCategory.id]
      : null;
  if (
    selectedProductTaxCategory &&
    countryConfig &&
    !isNumber(categoryVatRate)
  ) {
    warnings.push({
      code: "vat_category_rate_not_found",
      message: `目的国 ${country} 未配置商品税类 ${selectedProductTaxCategory.name} 的 VAT，已回退到标准 VAT。`,
    });
  }
  const vatRate = isNumber(categoryVatRate) ? categoryVatRate : defaultVatRate;

  const paymentConfig = paymentMethods.find(function (p) {
    return p.id === paymentMethod;
  });
  if (!paymentConfig) {
    warnings.push({
      code: "payment_method_not_found",
      message: `未找到支付渠道 ${paymentMethod} 的费率配置，已回退到默认费率。`,
    });
  }
  if (paymentConfig && paymentConfig.providerKey === "wise") {
    warnings.push({
      code: "wise_rate_is_estimate",
      message: "Wise 费率为参考估值，实际费用因汇款走廊、金额和支付方式而异，请以 Wise 实际报价为准。",
    });
  }
  const paymentRate = asNumber(
    paymentConfig && paymentConfig.rate,
    0.015
  );
  const checkoutRate = asNumber(
    paymentConfig && paymentConfig.checkoutRate,
    paymentRate
  );
  const importTaxRate = asNumber(
    paymentConfig && paymentConfig.importTaxRate,
    paymentRate
  );
  const fixedFeeCurrency =
    (paymentConfig && paymentConfig.fixedFeeCurrency) || currency;
  const checkoutFixedFee = asNumber(
    paymentConfig && paymentConfig.checkoutFixedFee,
    asNumber(paymentConfig && paymentConfig.fixedFee, 0)
  );
  const importTaxFixedFee = asNumber(
    paymentConfig && paymentConfig.importTaxFixedFee,
    0
  );

  const currencyConfig = currencies.find(function (c) {
    return c.code === currency;
  });
  const symbol = currencyConfig ? currencyConfig.symbol : "";
  if (!currencyConfig || !rates[currency] || rates[currency] <= 0) {
    warnings.push({
      code: "currency_rate_not_found",
      message: `未找到币种 ${currency} 的有效汇率，计算结果可能严重偏差，请确认汇率数据。`,
    });
  }

  let eurRate = rates[currency] || 1;
  if (eurRate <= 0) eurRate = 1;
  let fixedFeeCurrencyRate = rates[fixedFeeCurrency] || 1;
  if (fixedFeeCurrencyRate <= 0) {
    fixedFeeCurrencyRate = 1;
  }
  if ((checkoutFixedFee > 0 || importTaxFixedFee > 0) && (!rates[fixedFeeCurrency] || rates[fixedFeeCurrency] <= 0)) {
    warnings.push({
      code: "payment_fixed_fee_currency_not_found",
      message: `未找到支付固定手续费币种 ${fixedFeeCurrency} 的有效汇率，已回退到默认汇率 1。`,
    });
  }

  const itemValueEUR = itemValue / eurRate;
  const shippingEUR = shipping / eurRate;
  const otherFulfillmentFeeEUR = otherFulfillmentFeeInput / eurRate;
  const declaredEUR = itemValueEUR + shippingEUR;

  const dutyThresholdEUR = asNumber(
    policy.dutyThresholdEUR,
    asNumber(rules.dutyThresholdEUR, 150)
  );
  const policyDutyRate = asNumber(
    policy.dutyRateAboveThreshold,
    asNumber(rules.dutyRate, 0.05)
  );
  const manualDutyRate = normalizeRateInput(manualDutyRateInput);
  const resolvedHsDutyRates = resolveHsDutyRates(rules, calculationDate);
  const hsDutyMatch = resolveHSDutyRate(resolvedHsDutyRates.rates, hsCodeInput);

  let dutyRate: number = policyDutyRate;
  let dutyRateSource: string = "policy";
  if (dutyMode === "manual_rate") {
    if (isNumber(manualDutyRate)) {
      dutyRate = manualDutyRate;
      dutyRateSource = "manual_rate";
    } else {
      dutyRateSource = "policy_fallback_manual_invalid";
    }
  }
  if (dutyMode === "hs_code") {
    if (resolvedHsDutyRates.usedVersionedRules && !resolvedHsDutyRates.exactMatched) {
      warnings.push({
        code: "hs_rule_version_not_matched",
        message: `未找到 ${calculationDate} 的精确 HS 关税规则版本，已回退到最近可用版本。`,
      });
    }
    if (isNumber(hsDutyMatch.rate)) {
      dutyRate = hsDutyMatch.rate!;
      dutyRateSource = "hs_code";
      if (hsDutyMatch.matchedPrefix && hsDutyMatch.hsCode.length > hsDutyMatch.matchedPrefix.length) {
        warnings.push({
          code: "hs_code_coarse_match",
          message: `HS Code ${hsDutyMatch.hsCode} 按 ${hsDutyMatch.matchedPrefix} 位前缀匹配，实际税率可能不同。建议使用更精确的编码。`,
        });
      }
    } else {
      dutyRateSource = "policy_fallback_hs_not_found";
      warnings.push({
        code: "hs_rate_not_found",
        message: hsCodeInput
          ? `未匹配到 HS Code ${hsCodeInput} 的税率，已回退到政策默认关税。`
          : "未提供可匹配的 HS Code，已回退到政策默认关税。",
      });
    }
  }
  dutyRate = dutyRate < 0 ? 0 : dutyRate;

  const dutyBaseIncludesShipping =
    policy.dutyBaseIncludesShipping !== false;
  const dutyBaseEUR = dutyBaseIncludesShipping ? declaredEUR : itemValueEUR;

  const thresholdBasis = (policy.thresholdBasis as string) || "item_only";
  const thresholdBasisValueEUR =
    thresholdBasis === "item_plus_shipping" ? declaredEUR : itemValueEUR;

  const isSmallParcel =
    isNumber(policy.smallParcelFixedDutyEUR) &&
    isNumber(policy.smallParcelMaxItemValueEUR) &&
    policy.smallParcelFixedDutyEUR! > 0 &&
    itemValueEUR <= policy.smallParcelMaxItemValueEUR!;

  const dutyAdValoremEUR =
    thresholdBasisValueEUR > dutyThresholdEUR
      ? dutyBaseEUR * dutyRate
      : 0;
  const dutyFixedEUR = isSmallParcel
    ? policy.smallParcelFixedDutyEUR!
    : 0;
  const duty = isSmallParcel
    ? dutyFixedEUR
    : dutyAdValoremEUR;

  let customsFeeArrivalEUR = asNumber(
    policy.customsClearanceFeeArrivalEUR,
    asNumber(rules.customsFeeEUR, 3)
  );
  let customsFeeIossEUR = asNumber(policy.customsClearanceFeeIossEUR, 0);
  const clearanceConfig = clearanceProviders.find(function (provider) {
    return provider.id === clearanceProvider;
  });
  if (!resolvedPolicy.exactMatched) {
    warnings.push({
      code: "policy_not_matched",
      message: `未找到 ${calculationDate} 的精确政策区间，已回退到最近可用政策。`,
    });
  }
  const today = todayISODate();
  if (calculationDate > today && resolvedPolicy.policy.effectiveFrom && resolvedPolicy.policy.effectiveFrom > today) {
    warnings.push({
      code: "future_policy_provisional",
      message: "所选政策尚未生效，计算结果基于预计政策，实际费率可能变动。",
    });
  }
  if (!clearanceConfig) {
    warnings.push({
      code: "clearance_provider_not_found",
      message: `未找到清关渠道 ${clearanceProvider} 的配置，已回退到政策默认。`,
    });
  }
  const useProviderOverride =
    clearanceConfig &&
    clearanceConfig.id !== "policy_default" &&
    clearanceConfig.followPolicy !== true;
  if (useProviderOverride) {
    customsFeeArrivalEUR = asNumber(
      clearanceConfig!.arrivalFeeEUR,
      customsFeeArrivalEUR
    );
    customsFeeIossEUR = asNumber(
      clearanceConfig!.iossFeeEUR,
      customsFeeIossEUR
    );
  }
  const customsFee =
    taxMode === "ioss" ? customsFeeIossEUR : customsFeeArrivalEUR;

  // Fixed fees are duty-independent — compute once before the closures.
  const checkoutFixedFeeEUR = checkoutFixedFee / fixedFeeCurrencyRate;
  const importTaxFixedFeeEUR = importTaxFixedFee / fixedFeeCurrencyRate;

  // Parameterized VAT & payment: duty feeds both, so ranges must cascade through.
  const vatForDuty = (d: number) => {
    let base = itemValueEUR;
    if (policy.vatBaseIncludesShipping !== false) base += shippingEUR;
    base += d;
    if (
      taxMode !== "ioss" &&
      policy.vatBaseIncludesCustomsClearanceFee !== false
    ) {
      base += customsFee;
    }
    return base * vatRate;
  };
  const paymentForDuty = (d: number) => {
    const v = vatForDuty(d);
    const checkoutBase = declaredEUR + (taxMode === "ioss" ? v : 0);
    const importBase = d + customsFee + (taxMode === "arrival" ? v : 0);
    return (
      checkoutBase * checkoutRate +
      importBase * importTaxRate +
      checkoutFixedFeeEUR +
      importTaxFixedFeeEUR
    );
  };

  const dutyRange = computeDutyRange({
    duty,
    dutyBaseEUR,
    policyDutyRate,
    dutyRateSource,
    isSmallParcel,
    dutyFixedEUR,
    matchedPrefix: hsDutyMatch.matchedPrefix,
  });

  const vat = vatForDuty(duty);
  const vatMin = vatForDuty(dutyRange.min);
  const vatMax = vatForDuty(dutyRange.max);
  const paymentCostEUR = paymentForDuty(duty);
  const paymentMin = paymentForDuty(dutyRange.min);
  const paymentMax = paymentForDuty(dutyRange.max);

  const totalEUR =
    declaredEUR + duty + customsFee + vat + paymentCostEUR + otherFulfillmentFeeEUR;
  const totalEURMin =
    declaredEUR + dutyRange.min + customsFee + vatMin + paymentMin + otherFulfillmentFeeEUR;
  const totalEURMax =
    declaredEUR + dutyRange.max + customsFee + vatMax + paymentMax + otherFulfillmentFeeEUR;

  const totalInCurrency = totalEUR * eurRate;
  const vatBaseEUR = vatRate > 0 ? vat / vatRate : 0;

  const hasWarning = (code: string) =>
    warnings.some((w) => w.code === code);

  const currencyRateMissing = hasWarning("currency_rate_not_found");

  // Per-row confidence. VAT rides duty's uncertainty (its range cascades from duty);
  // payment is deterministic unless it's a Wise estimate or the rate is missing.
  const vatConfidence: Confidence = hasWarning("country_not_found")
    ? "low"
    : hasWarning("vat_category_rate_not_found")
    ? "medium"
    : dutyRange.confidence;
  const paymentConfidence: Confidence =
    hasWarning("wise_rate_is_estimate") || currencyRateMissing
      ? "medium"
      : "high";

  const overallConfidence: Confidence = currencyRateMissing
    ? "low"
    : [dutyRange.confidence, vatConfidence, paymentConfidence].includes("low")
    ? "low"
    : [dutyRange.confidence, vatConfidence, paymentConfidence].includes(
        "medium"
      )
    ? "medium"
    : "high";

  const itemInCurrency = itemValue;
  const shippingInCurrency = shipping;
  const dutyInCurrency = duty * eurRate;
  const vatInCurrency = vat * eurRate;
  const customsFeeInCurrency = customsFee * eurRate;
  const paymentCostInCurrency = paymentCostEUR * eurRate;
  const otherFulfillmentFeeInCurrency = otherFulfillmentFeeEUR * eurRate;

  const dutyLabel = isSmallParcel
    ? "欧盟关税（小包裹固定 €" + dutyFixedEUR.toFixed(0) + "）"
    : "欧盟关税 (" + (dutyRate * 100).toFixed(1) + "%)";
  const vatPct = vatRate * 100;
  const vatPctStr = vatPct === Math.floor(vatPct)
    ? vatPct.toFixed(0)
    : vatPct.toFixed(1);
  const vatLabel =
    taxMode === "ioss"
      ? "欧盟增值税 IOSS (" + vatPctStr + "%)"
      : "欧盟增值税 (" + vatPctStr + "%)";
  const breakdown = [
    {
      label: "商品价值",
      amountEUR: itemValueEUR,
      amountEURMin: itemValueEUR,
      amountEURMax: itemValueEUR,
      amount: itemInCurrency,
      currency: currency,
      symbol: symbol,
      confidence: "high" as Confidence,
    },
    {
      label: "物流成本",
      amountEUR: shippingEUR,
      amountEURMin: shippingEUR,
      amountEURMax: shippingEUR,
      amount: shippingInCurrency,
      currency: currency,
      symbol: symbol,
      confidence: "high" as Confidence,
    },
    {
      label: dutyLabel,
      amountEUR: duty,
      amountEURMin: dutyRange.min,
      amountEURMax: dutyRange.max,
      amount: dutyInCurrency,
      currency: currency,
      symbol: symbol,
      confidence: dutyRange.confidence,
      rangeNote: dutyRange.note,
    },
    {
      label: vatLabel,
      amountEUR: vat,
      amountEURMin: vatMin,
      amountEURMax: vatMax,
      amount: vatInCurrency,
      currency: currency,
      symbol: symbol,
      confidence: vatConfidence,
    },
    {
      label: "清关费",
      amountEUR: customsFee,
      amountEURMin: customsFee,
      amountEURMax: customsFee,
      amount: customsFeeInCurrency,
      currency: currency,
      symbol: symbol,
      confidence: "high" as Confidence,
    },
    {
      label: "支付与汇损",
      amountEUR: paymentCostEUR,
      amountEURMin: paymentMin,
      amountEURMax: paymentMax,
      amount: paymentCostInCurrency,
      currency: currency,
      symbol: symbol,
      confidence: paymentConfidence,
    },
    {
      label: "其他履约费用",
      amountEUR: otherFulfillmentFeeEUR,
      amountEURMin: otherFulfillmentFeeEUR,
      amountEURMax: otherFulfillmentFeeEUR,
      amount: otherFulfillmentFeeInCurrency,
      currency: currency,
      symbol: symbol,
      confidence: "high" as Confidence,
    },
  ];

  return {
    declaredEUR: declaredEUR,
    itemValueEUR: itemValueEUR,
    shippingEUR: shippingEUR,
    otherFulfillmentFee: otherFulfillmentFeeEUR,
    productTaxCategoryId: productTaxCategoryId,
    productTaxCategoryName: selectedProductTaxCategory
      ? selectedProductTaxCategory.name
      : null,
    thresholdBasis: thresholdBasis,
    thresholdBasisValueEUR: thresholdBasisValueEUR,
    dutyBaseEUR: dutyBaseEUR,
    dutyAdValoremEUR: dutyAdValoremEUR,
    dutyFixedEUR: dutyFixedEUR,
    dutyRate: dutyRate,
    dutyRateSource: dutyRateSource,
    manualDutyRate: manualDutyRate,
    hsCode: hsDutyMatch.hsCode,
    hsMatchedPrefix: hsDutyMatch.matchedPrefix,
    vatBaseEUR: vatBaseEUR,
    duty: duty,
    customsFee: customsFee,
    vat: vat,
    vatRate: vatRate,
    paymentCostEUR: paymentCostEUR,
    totalEUR: totalEUR,
    totalInCurrency: totalInCurrency,
    currency: currency,
    symbol: symbol,
    taxMode: taxMode,
    dutyMode: dutyMode,
    clearanceProvider: clearanceProvider,
    clearanceProviderName: clearanceConfig
      ? clearanceConfig.name
      : "政策默认",
    isSmallParcelDuty: isSmallParcel,
    calculationDate: calculationDate,
    policy: policy,
    warnings: warnings,
    breakdown: breakdown,
    overallConfidence: overallConfidence,
    dutyRange: dutyRange,
    totalEURMin: totalEURMin,
    totalEURMax: totalEURMax,
  };
}
