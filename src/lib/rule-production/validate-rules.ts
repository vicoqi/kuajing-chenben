import type { RulesConfig } from "@/types";

export type RuleValidationResult = {
  errors: string[];
  warnings: string[];
  isPublishable: boolean;
  summary: string;
};

function isIsoDate(value: string) {
  return /^\d{4}-\d{2}-\d{2}$/.test(value);
}

function isRate(value: number) {
  return Number.isFinite(value) && value >= 0 && value <= 1;
}

export function formatRuleValidationSummary(result: {
  errors: string[];
  warnings: string[];
}) {
  const status = result.errors.length > 0 ? "invalid" : "valid";
  return `${status}: ${result.errors.length} errors, ${result.warnings.length} warnings`;
}

export function validateRulesConfig(rules: RulesConfig): RuleValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];

  if (!rules.version) {
    errors.push("version is required");
  }

  if (!rules.countries.length) {
    errors.push("countries must contain at least one entry");
  }
  if (!rules.currencies.length) {
    errors.push("currencies must contain at least one entry");
  }
  if (!rules.paymentMethods.length) {
    errors.push("paymentMethods must contain at least one entry");
  }
  if (!rules.clearanceProviders.length) {
    errors.push("clearanceProviders must contain at least one entry");
  }
  if (!rules.policyTimeline.length) {
    errors.push("policyTimeline must contain at least one entry");
  }
  if (!Object.keys(rules.fallbackRates || {}).length) {
    errors.push("fallbackRates must contain at least one entry");
  }

  const categoryIds = new Set<string>();
  rules.productTaxCategories?.forEach((category, index) => {
    if (!category.id) {
      errors.push(`productTaxCategories[${index}].id is required`);
    } else if (categoryIds.has(category.id)) {
      errors.push(`productTaxCategories id ${category.id} must be unique`);
    } else {
      categoryIds.add(category.id);
    }
    if (!category.name) {
      errors.push(`productTaxCategories[${index}].name is required`);
    }
  });

  rules.countries.forEach((country, index) => {
    if (!country.code) {
      errors.push(`countries[${index}].code is required`);
    }
    if (!country.name) {
      errors.push(`countries[${index}].name is required`);
    }
    if (!isRate(country.vat)) {
      errors.push(`countries[${index}].vat must be between 0 and 1`);
    }
    if (!isRate(country.vatRule?.defaultVat ?? country.vat)) {
      errors.push(`countries[${index}].vatRule.defaultVat must be between 0 and 1`);
    }

    Object.keys(country.vatRule?.categoryRates || {}).forEach((categoryId) => {
      if (!categoryIds.has(categoryId)) {
        errors.push(`countries[${index}].vatRule.categoryRates references unknown category ${categoryId}`);
      }
    });
  });

  rules.currencies.forEach((currency, index) => {
    if (!currency.code) {
      errors.push(`currencies[${index}].code is required`);
    }
    if (!currency.name) {
      errors.push(`currencies[${index}].name is required`);
    }
    if (!currency.symbol) {
      warnings.push(`currencies[${index}].symbol is empty`);
    }
  });

  rules.paymentMethods.forEach((method, index) => {
    if (!method.id) {
      errors.push(`paymentMethods[${index}].id is required`);
    }
    if (!method.name) {
      errors.push(`paymentMethods[${index}].name is required`);
    }
    if (!isRate(method.rate)) {
      errors.push(`paymentMethods[${index}].rate must be between 0 and 1`);
    }
    if (!isRate(method.checkoutRate)) {
      errors.push(`paymentMethods[${index}].checkoutRate must be between 0 and 1`);
    }
    if (!isRate(method.importTaxRate)) {
      errors.push(`paymentMethods[${index}].importTaxRate must be between 0 and 1`);
    }
    if ((method.fixedFee ?? 0) < 0) {
      errors.push(`paymentMethods[${index}].fixedFee must be >= 0`);
    }
    if ((method.checkoutFixedFee ?? 0) < 0) {
      errors.push(`paymentMethods[${index}].checkoutFixedFee must be >= 0`);
    }
    if ((method.importTaxFixedFee ?? 0) < 0) {
      errors.push(`paymentMethods[${index}].importTaxFixedFee must be >= 0`);
    }
  });

  rules.clearanceProviders.forEach((provider, index) => {
    if (!provider.id) {
      errors.push(`clearanceProviders[${index}].id is required`);
    }
    if (!provider.name) {
      errors.push(`clearanceProviders[${index}].name is required`);
    }
    if ((provider.arrivalFeeEUR ?? 0) < 0) {
      errors.push(`clearanceProviders[${index}].arrivalFeeEUR must be >= 0`);
    }
    if ((provider.iossFeeEUR ?? 0) < 0) {
      errors.push(`clearanceProviders[${index}].iossFeeEUR must be >= 0`);
    }
  });

  rules.policyTimeline.forEach((policy, index) => {
    if (!policy.effectiveFrom) {
      errors.push(`policyTimeline[${index}].effectiveFrom is required`);
    } else if (!isIsoDate(policy.effectiveFrom)) {
      errors.push(`policyTimeline[${index}].effectiveFrom must be YYYY-MM-DD`);
    }

    if (policy.effectiveTo && !isIsoDate(policy.effectiveTo)) {
      errors.push(`policyTimeline[${index}].effectiveTo must be YYYY-MM-DD`);
    }
    if (policy.effectiveFrom && policy.effectiveTo && policy.effectiveTo < policy.effectiveFrom) {
      errors.push(`policyTimeline[${index}] has effectiveTo earlier than effectiveFrom`);
    }
    if (!policy.thresholdBasis) {
      errors.push(`policyTimeline[${index}].thresholdBasis is required`);
    }
    if (policy.dutyThresholdEUR < 0) {
      errors.push(`policyTimeline[${index}].dutyThresholdEUR must be >= 0`);
    }
    if (!isRate(policy.dutyRateAboveThreshold)) {
      errors.push(`policyTimeline[${index}].dutyRateAboveThreshold must be between 0 and 1`);
    }
  });

  (rules.hsDutyRules || []).forEach((rule, index) => {
    if (!rule.effectiveFrom) {
      errors.push(`hsDutyRules[${index}].effectiveFrom is required`);
    } else if (!isIsoDate(rule.effectiveFrom)) {
      errors.push(`hsDutyRules[${index}].effectiveFrom must be YYYY-MM-DD`);
    }
    if (rule.effectiveTo && !isIsoDate(rule.effectiveTo)) {
      errors.push(`hsDutyRules[${index}].effectiveTo must be YYYY-MM-DD`);
    }
    if (rule.effectiveFrom && rule.effectiveTo && rule.effectiveTo < rule.effectiveFrom) {
      errors.push(`hsDutyRules[${index}] has effectiveTo earlier than effectiveFrom`);
    }
    Object.entries(rule.rates || {}).forEach(([prefix, rate]) => {
      if (!prefix) {
        errors.push(`hsDutyRules[${index}].rates contains empty prefix`);
      }
      if (!isRate(rate)) {
        errors.push(`hsDutyRules[${index}].rates.${prefix} must be between 0 and 1`);
      }
    });
  });

  Object.entries(rules.hsDutyRates || {}).forEach(([prefix, rate]) => {
    if (!prefix) {
      errors.push("hsDutyRates contains empty prefix");
    }
    if (!isRate(rate)) {
      errors.push(`hsDutyRates.${prefix} must be between 0 and 1`);
    }
  });

  Object.entries(rules.fallbackRates || {}).forEach(([currencyCode, rate]) => {
    if (!currencyCode) {
      errors.push("fallbackRates contains empty currency code");
    }
    if (!(rate > 0)) {
      errors.push(`fallbackRates.${currencyCode} must be > 0`);
    }
  });

  if (!("EUR" in (rules.fallbackRates || {}))) {
    errors.push("fallbackRates.EUR is required");
  }

  const summary = formatRuleValidationSummary({ errors, warnings });
  return {
    errors,
    warnings,
    isPublishable: errors.length === 0,
    summary,
  };
}
