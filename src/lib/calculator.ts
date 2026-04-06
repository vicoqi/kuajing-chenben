/**
 * Pure calculation engine — zero side effects, zero DOM operations
 * Takes a parameter object, returns a complete cost breakdown result
 */
import type {
  CalculateParams,
  CalculateResult,
  PolicyTimeline,
  HsDutyRates,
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
): Partial<PolicyTimeline> {
  const timeline = rules.policyTimeline || [];
  if (!timeline.length) return {};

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

  if (matched) return matched;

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

  return latestBefore || timeline[0] || {};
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

export function calculate(params: CalculateParams): CalculateResult {
  const rules = params.rules || ({} as CalculateParams["rules"]);
  const itemValue = params.itemValue || 0;
  const shipping = params.shipping || 0;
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
  const policy = resolvePolicy(rules, calculationDate);

  const countries = rules.countries || [];
  const paymentMethods = rules.paymentMethods || [];
  const currencies = rules.currencies || [];
  const clearanceProviders = rules.clearanceProviders || [];

  const countryConfig = countries.find(function (c) {
    return c.code === country;
  });
  const vatRate = countryConfig ? countryConfig.vat : 0.2;

  const paymentConfig = paymentMethods.find(function (p) {
    return p.id === paymentMethod;
  });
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

  const currencyConfig = currencies.find(function (c) {
    return c.code === currency;
  });
  const symbol = currencyConfig ? currencyConfig.symbol : "";

  let eurRate = rates[currency] || 1;
  if (eurRate <= 0) eurRate = 1;

  const itemValueEUR = itemValue / eurRate;
  const shippingEUR = shipping / eurRate;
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
  const hsDutyMatch = resolveHSDutyRate(
    rules.hsDutyRates || {},
    hsCodeInput
  );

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
    if (isNumber(hsDutyMatch.rate)) {
      dutyRate = hsDutyMatch.rate!;
      dutyRateSource = "hs_code";
    } else {
      dutyRateSource = "policy_fallback_hs_not_found";
    }
  }
  dutyRate = dutyRate < 0 ? 0 : dutyRate;

  const dutyBaseIncludesShipping =
    policy.dutyBaseIncludesShipping !== false;
  const dutyBaseEUR = dutyBaseIncludesShipping ? declaredEUR : itemValueEUR;

  const thresholdBasis = (policy.thresholdBasis as string) || "item_only";
  const thresholdBasisValueEUR =
    thresholdBasis === "item_plus_shipping" ? declaredEUR : itemValueEUR;

  const dutyAdValoremEUR =
    thresholdBasisValueEUR > dutyThresholdEUR
      ? dutyBaseEUR * dutyRate
      : 0;
  let dutyFixedEUR = 0;

  if (
    isNumber(policy.smallParcelFixedDutyEUR) &&
    isNumber(policy.smallParcelMaxItemValueEUR) &&
    policy.smallParcelFixedDutyEUR! > 0 &&
    itemValueEUR <= policy.smallParcelMaxItemValueEUR!
  ) {
    dutyFixedEUR = policy.smallParcelFixedDutyEUR!;
  }
  const duty = dutyAdValoremEUR + dutyFixedEUR;

  let customsFeeArrivalEUR = asNumber(
    policy.customsClearanceFeeArrivalEUR,
    asNumber(rules.customsFeeEUR, 3)
  );
  let customsFeeIossEUR = asNumber(policy.customsClearanceFeeIossEUR, 0);
  const clearanceConfig = clearanceProviders.find(function (provider) {
    return provider.id === clearanceProvider;
  });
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

  let vatBaseEUR = declaredEUR + duty;
  if (
    taxMode !== "ioss" &&
    policy.vatBaseIncludesCustomsClearanceFee !== false
  ) {
    vatBaseEUR += customsFee;
  }
  const vat = vatBaseEUR * vatRate;

  const checkoutBaseEUR =
    declaredEUR + (taxMode === "ioss" ? vat : 0);
  const importBaseEUR =
    duty + customsFee + (taxMode === "arrival" ? vat : 0);
  const paymentCostEUR =
    checkoutBaseEUR * checkoutRate + importBaseEUR * importTaxRate;

  const totalEUR =
    declaredEUR + duty + customsFee + vat + paymentCostEUR;

  const totalInCurrency = totalEUR * eurRate;

  const itemInCurrency = itemValue;
  const shippingInCurrency = shipping;
  const dutyInCurrency = duty * eurRate;
  const vatInCurrency = vat * eurRate;
  const customsFeeInCurrency = customsFee * eurRate;
  const paymentCostInCurrency = paymentCostEUR * eurRate;

  const dutyLabel = dutyFixedEUR > 0
    ? "欧盟关税（比例 + 固定）"
    : "欧盟关税 (" + (dutyRate * 100).toFixed(1) + "%)";
  const vatLabel =
    taxMode === "ioss"
      ? "欧盟增值税 IOSS (" +
        (vatRate * 100).toFixed(0) +
        "%)"
      : "欧盟增值税 (" +
        (vatRate * 100).toFixed(0) +
        "%)";
  const breakdown = [
    {
      label: "商品本金",
      amountEUR: itemValueEUR,
      amount: itemInCurrency,
      currency: currency,
      symbol: symbol,
    },
    {
      label: "国际运费",
      amountEUR: shippingEUR,
      amount: shippingInCurrency,
      currency: currency,
      symbol: symbol,
    },
    {
      label: dutyLabel,
      amountEUR: duty,
      amount: dutyInCurrency,
      currency: currency,
      symbol: symbol,
    },
    {
      label: vatLabel,
      amountEUR: vat,
      amount: vatInCurrency,
      currency: currency,
      symbol: symbol,
    },
    {
      label: "清关代办费",
      amountEUR: customsFee,
      amount: customsFeeInCurrency,
      currency: currency,
      symbol: symbol,
    },
    {
      label: "支付与汇损",
      amountEUR: paymentCostEUR,
      amount: paymentCostInCurrency,
      currency: currency,
      symbol: symbol,
    },
  ];

  return {
    declaredEUR: declaredEUR,
    itemValueEUR: itemValueEUR,
    shippingEUR: shippingEUR,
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
    calculationDate: calculationDate,
    policy: policy,
    breakdown: breakdown,
  };
}
