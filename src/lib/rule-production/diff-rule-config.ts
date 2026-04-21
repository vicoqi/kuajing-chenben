import type { PaymentMethod, RulesConfig } from "@/types";

type NumericDiffItem = {
  key: string;
  before: number | null;
  after: number | null;
};

export type RuleDraftDiffItem = {
  key: string;
  label: string;
  before: string;
  after: string;
  details?: string[];
};

export type RuleDraftDiff = {
  hasChanges: boolean;
  summary: string;
  vatChanges: RuleDraftDiffItem[];
  paymentMethodChanges: RuleDraftDiffItem[];
  fallbackRateChanges: RuleDraftDiffItem[];
};

function formatRate(value: number | null) {
  if (value === null) {
    return "-";
  }
  return `${(value * 100).toFixed(2).replace(/\.00$/, "")}%`;
}

function formatDecimal(value: number | null) {
  if (value === null) {
    return "-";
  }
  return String(value);
}

function compareNumericField(
  key: string,
  before: number | undefined,
  after: number | undefined
): NumericDiffItem | null {
  const normalizedBefore = typeof before === "number" ? before : null;
  const normalizedAfter = typeof after === "number" ? after : null;

  if (normalizedBefore === normalizedAfter) {
    return null;
  }

  return {
    key,
    before: normalizedBefore,
    after: normalizedAfter,
  };
}

function buildVatChanges(activeConfig: RulesConfig | null, draftConfig: RulesConfig) {
  const activeCountryMap = new Map((activeConfig?.countries || []).map((country) => [country.code, country]));
  const draftCountryMap = new Map(draftConfig.countries.map((country) => [country.code, country]));
  const allCodes = Array.from(new Set([...activeCountryMap.keys(), ...draftCountryMap.keys()])).sort();

  return allCodes.flatMap((code) => {
    const before = activeCountryMap.get(code);
    const after = draftCountryMap.get(code);
    const beforeVat = before?.vatRule?.defaultVat ?? before?.vat;
    const afterVat = after?.vatRule?.defaultVat ?? after?.vat;

    if (beforeVat === afterVat) {
      return [];
    }

    return [
      {
        key: code,
        label: `${code} VAT`,
        before: formatRate(typeof beforeVat === "number" ? beforeVat : null),
        after: formatRate(typeof afterVat === "number" ? afterVat : null),
      } satisfies RuleDraftDiffItem,
    ];
  });
}

function getPaymentMethodLabel(method: PaymentMethod | undefined) {
  if (!method) {
    return "";
  }

  return method.name || method.id;
}

function buildPaymentMethodChanges(activeConfig: RulesConfig | null, draftConfig: RulesConfig) {
  const activeMethodMap = new Map((activeConfig?.paymentMethods || []).map((method) => [method.id, method]));
  const draftMethodMap = new Map(draftConfig.paymentMethods.map((method) => [method.id, method]));
  const allIds = Array.from(new Set([...activeMethodMap.keys(), ...draftMethodMap.keys()])).sort();

  return allIds.flatMap((id) => {
    const before = activeMethodMap.get(id);
    const after = draftMethodMap.get(id);
    const numericDiffs = [
      compareNumericField("rate", before?.rate, after?.rate),
      compareNumericField("checkoutRate", before?.checkoutRate, after?.checkoutRate),
      compareNumericField("importTaxRate", before?.importTaxRate, after?.importTaxRate),
      compareNumericField("fixedFee", before?.fixedFee, after?.fixedFee),
      compareNumericField("checkoutFixedFee", before?.checkoutFixedFee, after?.checkoutFixedFee),
      compareNumericField("importTaxFixedFee", before?.importTaxFixedFee, after?.importTaxFixedFee),
    ].filter((item): item is NumericDiffItem => Boolean(item));

    const beforeCurrency = before?.fixedFeeCurrency || null;
    const afterCurrency = after?.fixedFeeCurrency || null;
    const providerChanged = (before?.providerKey || null) !== (after?.providerKey || null);
    const currencyChanged = beforeCurrency !== afterCurrency;

    if (!numericDiffs.length && !providerChanged && !currencyChanged) {
      return [];
    }

    const details = [
      ...numericDiffs.map((item) => {
        const formatter = item.key.includes("Rate") || item.key === "rate" ? formatRate : formatDecimal;
        return `${item.key}: ${formatter(item.before)} -> ${formatter(item.after)}`;
      }),
    ];

    if (providerChanged) {
      details.push(`providerKey: ${before?.providerKey || "-"} -> ${after?.providerKey || "-"}`);
    }

    if (currencyChanged) {
      details.push(`fixedFeeCurrency: ${beforeCurrency || "-"} -> ${afterCurrency || "-"}`);
    }

    return [
      {
        key: id,
        label: getPaymentMethodLabel(after || before),
        before: before ? "configured" : "-",
        after: after ? "configured" : "-",
        details,
      } satisfies RuleDraftDiffItem,
    ];
  });
}

function buildFallbackRateChanges(activeConfig: RulesConfig | null, draftConfig: RulesConfig) {
  const activeRates = activeConfig?.fallbackRates || {};
  const draftRates = draftConfig.fallbackRates || {};
  const allCodes = Array.from(new Set([...Object.keys(activeRates), ...Object.keys(draftRates)])).sort();

  return allCodes.flatMap((code) => {
    const before = typeof activeRates[code] === "number" ? activeRates[code] : null;
    const after = typeof draftRates[code] === "number" ? draftRates[code] : null;

    if (before === after) {
      return [];
    }

    return [
      {
        key: code,
        label: `${code} 汇率`,
        before: formatDecimal(before),
        after: formatDecimal(after),
      } satisfies RuleDraftDiffItem,
    ];
  });
}

function buildSummary(parts: Array<{ label: string; count: number }>) {
  const usedParts = parts.filter((part) => part.count > 0);
  if (!usedParts.length) {
    return "无关键字段变化";
  }

  return usedParts.map((part) => `${part.label} ${part.count} 项`).join(" | ");
}

export function diffRuleConfig(activeConfig: RulesConfig | null, draftConfig: RulesConfig): RuleDraftDiff {
  const vatChanges = buildVatChanges(activeConfig, draftConfig);
  const paymentMethodChanges = buildPaymentMethodChanges(activeConfig, draftConfig);
  const fallbackRateChanges = buildFallbackRateChanges(activeConfig, draftConfig);
  const hasChanges = vatChanges.length > 0 || paymentMethodChanges.length > 0 || fallbackRateChanges.length > 0;

  return {
    hasChanges,
    summary: buildSummary([
      { label: "VAT", count: vatChanges.length },
      { label: "支付", count: paymentMethodChanges.length },
      { label: "汇率", count: fallbackRateChanges.length },
    ]),
    vatChanges,
    paymentMethodChanges,
    fallbackRateChanges,
  };
}
