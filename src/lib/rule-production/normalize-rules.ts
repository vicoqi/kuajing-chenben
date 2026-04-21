import type { RulesConfig } from "@/types";

type JsonObject = Record<string, unknown>;

function asObject(value: unknown): JsonObject | null {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as JsonObject)
    : null;
}

function asString(value: unknown, fallback = ""): string {
  return typeof value === "string" ? value.trim() : fallback;
}

function asNumber(value: unknown, fallback = 0): number {
  if (typeof value === "number" && Number.isFinite(value)) {
    return value;
  }
  if (typeof value === "string" && value.trim() !== "") {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) {
      return parsed;
    }
  }
  return fallback;
}

function asBoolean(value: unknown, fallback = false): boolean {
  return typeof value === "boolean" ? value : fallback;
}

function asStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) {
    return [];
  }

  return value
    .map((item) => asString(item))
    .filter(Boolean);
}

function asRateMap(value: unknown): Record<string, number> {
  const record = asObject(value);
  if (!record) {
    return {};
  }

  return Object.entries(record).reduce<Record<string, number>>((acc, [key, nextValue]) => {
    const normalizedKey = key.trim();
    if (!normalizedKey) {
      return acc;
    }

    acc[normalizedKey] = asNumber(nextValue, 0);
    return acc;
  }, {});
}

export function normalizeRulesConfig(raw: JsonObject): RulesConfig {
  return {
    version: asString(raw.version),
    countries: Array.isArray(raw.countries)
      ? raw.countries.map((item) => {
          const country = asObject(item) || {};
          const vat = asNumber(country.vat, 0);
          const vatRule = asObject(country.vatRule);
          return {
            code: asString(country.code),
            name: asString(country.name),
            flag: asString(country.flag),
            vat,
            vatRule: {
              defaultVat: asNumber(vatRule?.defaultVat, vat),
              categoryRates: asRateMap(vatRule?.categoryRates),
            },
          };
        })
      : [],
    currencies: Array.isArray(raw.currencies)
      ? raw.currencies.map((item) => {
          const currency = asObject(item) || {};
          return {
            code: asString(currency.code),
            name: asString(currency.name),
            symbol: asString(currency.symbol),
          };
        })
      : [],
    productTaxCategories: Array.isArray(raw.productTaxCategories)
      ? raw.productTaxCategories.map((item) => {
          const category = asObject(item) || {};
          return {
            id: asString(category.id),
            name: asString(category.name),
            description: asString(category.description) || undefined,
            hsPrefixes: asStringArray(category.hsPrefixes),
          };
        })
      : [],
    paymentMethods: Array.isArray(raw.paymentMethods)
      ? raw.paymentMethods.map((item) => {
          const method = asObject(item) || {};
        return {
          id: asString(method.id),
          name: asString(method.name),
          rate: asNumber(method.rate, 0),
          checkoutRate: asNumber(method.checkoutRate, asNumber(method.rate, 0)),
          importTaxRate: asNumber(method.importTaxRate, asNumber(method.rate, 0)),
          providerKey: asString(method.providerKey) || undefined,
          fixedFeeCurrency: asString(method.fixedFeeCurrency) || undefined,
          fixedFee: asNumber(method.fixedFee, 0),
          checkoutFixedFee: asNumber(method.checkoutFixedFee, asNumber(method.fixedFee, 0)),
          importTaxFixedFee: asNumber(method.importTaxFixedFee, 0),
        };
      })
      : [],
    taxModes: Array.isArray(raw.taxModes)
      ? raw.taxModes.map((item) => {
          const mode = asObject(item) || {};
          return {
            id: asString(mode.id),
            name: asString(mode.name),
          };
        })
      : [],
    dutyModes: Array.isArray(raw.dutyModes)
      ? raw.dutyModes.map((item) => {
          const mode = asObject(item) || {};
          return {
            id: asString(mode.id),
            name: asString(mode.name),
          };
        })
      : [],
    clearanceProviders: Array.isArray(raw.clearanceProviders)
      ? raw.clearanceProviders.map((item) => {
          const provider = asObject(item) || {};
          return {
            id: asString(provider.id),
            name: asString(provider.name),
            description: asString(provider.description) || undefined,
            arrivalFeeEUR: asNumber(provider.arrivalFeeEUR, 0),
            iossFeeEUR: asNumber(provider.iossFeeEUR, 0),
            followPolicy: asBoolean(provider.followPolicy, false),
          };
        })
      : [],
    hsDutyRates: asRateMap(raw.hsDutyRates),
    hsDutyRules: Array.isArray(raw.hsDutyRules)
      ? raw.hsDutyRules.map((item) => {
          const rule = asObject(item) || {};
          return {
            effectiveFrom: asString(rule.effectiveFrom),
            effectiveTo: asString(rule.effectiveTo) || undefined,
            rates: asRateMap(rule.rates),
          };
        })
      : [],
    dutyThresholdEUR: asNumber(raw.dutyThresholdEUR, 0),
    dutyRate: asNumber(raw.dutyRate, 0),
    customsFeeEUR: asNumber(raw.customsFeeEUR, 0),
    policyTimeline: Array.isArray(raw.policyTimeline)
      ? raw.policyTimeline.map((item) => {
          const policy = asObject(item) || {};
          return {
            effectiveFrom: asString(policy.effectiveFrom),
            effectiveTo: asString(policy.effectiveTo) || undefined,
            thresholdBasis: asString(policy.thresholdBasis),
            dutyThresholdEUR: asNumber(policy.dutyThresholdEUR, 0),
            dutyRateAboveThreshold: asNumber(policy.dutyRateAboveThreshold, 0),
            dutyBaseIncludesShipping: asBoolean(policy.dutyBaseIncludesShipping, true),
            smallParcelMaxItemValueEUR: asNumber(policy.smallParcelMaxItemValueEUR, 0),
            smallParcelFixedDutyEUR: asNumber(policy.smallParcelFixedDutyEUR, 0),
            customsClearanceFeeArrivalEUR: asNumber(policy.customsClearanceFeeArrivalEUR, 0),
            customsClearanceFeeIossEUR: asNumber(policy.customsClearanceFeeIossEUR, 0),
            vatBaseIncludesShipping: asBoolean(policy.vatBaseIncludesShipping, true),
            vatBaseIncludesCustomsClearanceFee: asBoolean(
              policy.vatBaseIncludesCustomsClearanceFee,
              true
            ),
          };
        })
      : [],
    fallbackRates: asRateMap(raw.fallbackRates),
  };
}
