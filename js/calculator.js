/**
 * 纯计算引擎 — 零副作用，零 DOM 操作
 * 输入参数对象，返回完整的成本拆分结果
 */
function isNumber(value) {
  return typeof value === 'number' && isFinite(value);
}

function asNumber(value, fallback) {
  return isNumber(value) ? value : fallback;
}

function todayISODate() {
  return new Date().toISOString().slice(0, 10);
}

function resolvePolicy(rules, calculationDate) {
  var timeline = rules.policyTimeline || [];
  if (!timeline.length) return {};

  var date = calculationDate || todayISODate();
  var matched = null;

  timeline.forEach(function(policy) {
    var from = policy.effectiveFrom || '0000-01-01';
    var to = policy.effectiveTo || '9999-12-31';
    if (date >= from && date <= to) {
      if (!matched || from > (matched.effectiveFrom || '0000-01-01')) {
        matched = policy;
      }
    }
  });

  if (matched) return matched;

  var latestBefore = null;
  timeline.forEach(function(policy) {
    var from = policy.effectiveFrom || '0000-01-01';
    if (from <= date) {
      if (!latestBefore || from > (latestBefore.effectiveFrom || '0000-01-01')) {
        latestBefore = policy;
      }
    }
  });

  return latestBefore || timeline[0] || {};
}

function parseRate(value) {
  if (isNumber(value)) return value;
  if (typeof value === 'string' && value.trim() !== '') {
    var parsed = parseFloat(value);
    if (isFinite(parsed)) return parsed;
  }
  return null;
}

function normalizeRateInput(value) {
  var parsed = parseRate(value);
  if (!isNumber(parsed)) return null;
  var normalized = parsed > 1 ? parsed / 100 : parsed;
  if (normalized < 0) return 0;
  return normalized;
}

function normalizeHsCode(value) {
  return String(value || '').replace(/\D/g, '');
}

function resolveHSDutyRate(hsDutyRates, hsCode) {
  var normalizedCode = normalizeHsCode(hsCode);
  if (!normalizedCode || !hsDutyRates) {
    return { rate: null, hsCode: normalizedCode, matchedPrefix: null };
  }

  for (var len = Math.min(10, normalizedCode.length); len >= 2; len--) {
    var prefix = normalizedCode.slice(0, len);
    var rate = normalizeRateInput(hsDutyRates[prefix]);
    if (isNumber(rate)) {
      return { rate: rate, hsCode: normalizedCode, matchedPrefix: prefix };
    }
  }

  return { rate: null, hsCode: normalizedCode, matchedPrefix: null };
}

function resolveDutyMode(dutyMode) {
  if (dutyMode === 'manual_rate' || dutyMode === 'hs_code') return dutyMode;
  return 'policy';
}

window.Calculator = {
  calculate: function(params) {
    var rules = params.rules || window.CONFIG || {};
    var itemValue = params.itemValue || 0;
    var shipping = params.shipping || 0;
    var currency = params.currency;
    var country = params.country;
    var paymentMethod = params.paymentMethod;
    var taxMode = params.taxMode || 'arrival';
    var dutyMode = resolveDutyMode(params.dutyMode);
    var manualDutyRateInput = params.manualDutyRate;
    var hsCodeInput = params.hsCode || '';
    var clearanceProvider = params.clearanceProvider || 'policy_default';
    var calculationDate = params.calculationDate || todayISODate();
    var rates = params.rates;
    var policy = resolvePolicy(rules, calculationDate);

    var countries = rules.countries || [];
    var paymentMethods = rules.paymentMethods || [];
    var currencies = rules.currencies || [];
    var clearanceProviders = rules.clearanceProviders || [];

    var countryConfig = countries.find(function(c) { return c.code === country; });
    var vatRate = countryConfig ? countryConfig.vat : 0.20;

    var paymentConfig = paymentMethods.find(function(p) { return p.id === paymentMethod; });
    var paymentRate = asNumber(paymentConfig && paymentConfig.rate, 0.015);
    var checkoutRate = asNumber(paymentConfig && paymentConfig.checkoutRate, paymentRate);
    var importTaxRate = asNumber(paymentConfig && paymentConfig.importTaxRate, paymentRate);

    var currencyConfig = currencies.find(function(c) { return c.code === currency; });
    var symbol = currencyConfig ? currencyConfig.symbol : '';

    var eurRate = rates[currency] || 1;
    if (eurRate <= 0) eurRate = 1;

    var itemValueEUR = itemValue / eurRate;
    var shippingEUR = shipping / eurRate;
    var declaredEUR = itemValueEUR + shippingEUR;

    var dutyThresholdEUR = asNumber(policy.dutyThresholdEUR, asNumber(rules.dutyThresholdEUR, 150));
    var policyDutyRate = asNumber(policy.dutyRateAboveThreshold, asNumber(rules.dutyRate, 0.05));
    var manualDutyRate = normalizeRateInput(manualDutyRateInput);
    var hsDutyMatch = resolveHSDutyRate(rules.hsDutyRates || {}, hsCodeInput);

    var dutyRate = policyDutyRate;
    var dutyRateSource = 'policy';
    if (dutyMode === 'manual_rate') {
      if (isNumber(manualDutyRate)) {
        dutyRate = manualDutyRate;
        dutyRateSource = 'manual_rate';
      } else {
        dutyRateSource = 'policy_fallback_manual_invalid';
      }
    }
    if (dutyMode === 'hs_code') {
      if (isNumber(hsDutyMatch.rate)) {
        dutyRate = hsDutyMatch.rate;
        dutyRateSource = 'hs_code';
      } else {
        dutyRateSource = 'policy_fallback_hs_not_found';
      }
    }
    dutyRate = dutyRate < 0 ? 0 : dutyRate;

    var dutyBaseIncludesShipping = policy.dutyBaseIncludesShipping !== false;
    var dutyBaseEUR = dutyBaseIncludesShipping ? declaredEUR : itemValueEUR;

    var thresholdBasis = policy.thresholdBasis || 'item_only';
    var thresholdBasisValueEUR = thresholdBasis === 'item_plus_shipping' ? declaredEUR : itemValueEUR;

    var dutyAdValoremEUR = thresholdBasisValueEUR > dutyThresholdEUR
      ? dutyBaseEUR * dutyRate
      : 0;
    var dutyFixedEUR = 0;

    if (
      isNumber(policy.smallParcelFixedDutyEUR) &&
      isNumber(policy.smallParcelMaxItemValueEUR) &&
      policy.smallParcelFixedDutyEUR > 0 &&
      itemValueEUR <= policy.smallParcelMaxItemValueEUR
    ) {
      dutyFixedEUR = policy.smallParcelFixedDutyEUR;
    }
    var duty = dutyAdValoremEUR + dutyFixedEUR;

    var customsFeeArrivalEUR = asNumber(policy.customsClearanceFeeArrivalEUR, asNumber(rules.customsFeeEUR, 3));
    var customsFeeIossEUR = asNumber(policy.customsClearanceFeeIossEUR, 0);
    var clearanceConfig = clearanceProviders.find(function(provider) {
      return provider.id === clearanceProvider;
    });
    var useProviderOverride = clearanceConfig &&
      clearanceConfig.id !== 'policy_default' &&
      clearanceConfig.followPolicy !== true;
    if (useProviderOverride) {
      customsFeeArrivalEUR = asNumber(clearanceConfig.arrivalFeeEUR, customsFeeArrivalEUR);
      customsFeeIossEUR = asNumber(clearanceConfig.iossFeeEUR, customsFeeIossEUR);
    }
    var customsFee = taxMode === 'ioss' ? customsFeeIossEUR : customsFeeArrivalEUR;

    var vatBaseEUR = declaredEUR + duty;
    if (taxMode !== 'ioss' && policy.vatBaseIncludesCustomsClearanceFee !== false) {
      vatBaseEUR += customsFee;
    }
    var vat = vatBaseEUR * vatRate;

    var checkoutBaseEUR = declaredEUR + (taxMode === 'ioss' ? vat : 0);
    var importBaseEUR = duty + customsFee + (taxMode === 'arrival' ? vat : 0);
    var paymentCostEUR = checkoutBaseEUR * checkoutRate + importBaseEUR * importTaxRate;

    var totalEUR = declaredEUR + duty + customsFee + vat + paymentCostEUR;

    var totalInCurrency = totalEUR * eurRate;

    var itemInCurrency = itemValue;
    var shippingInCurrency = shipping;
    var dutyInCurrency = duty * eurRate;
    var vatInCurrency = vat * eurRate;
    var customsFeeInCurrency = customsFee * eurRate;
    var paymentCostInCurrency = paymentCostEUR * eurRate;

    var dutyLabel = dutyFixedEUR > 0
      ? '欧盟关税（比例 + 固定）'
      : '欧盟关税 (' + (dutyRate * 100).toFixed(1) + '%)';
    var vatLabel = taxMode === 'ioss'
      ? '欧盟增值税 IOSS (' + (vatRate * 100).toFixed(0) + '%)'
      : '欧盟增值税 (' + (vatRate * 100).toFixed(0) + '%)';
    var breakdown = [
      { label: '商品本金', amountEUR: itemValueEUR, amount: itemInCurrency, currency: currency, symbol: symbol },
      { label: '国际运费', amountEUR: shippingEUR, amount: shippingInCurrency, currency: currency, symbol: symbol },
      { label: dutyLabel, amountEUR: duty, amount: dutyInCurrency, currency: currency, symbol: symbol },
      { label: vatLabel, amountEUR: vat, amount: vatInCurrency, currency: currency, symbol: symbol },
      { label: '清关代办费', amountEUR: customsFee, amount: customsFeeInCurrency, currency: currency, symbol: symbol },
      { label: '支付与汇损', amountEUR: paymentCostEUR, amount: paymentCostInCurrency, currency: currency, symbol: symbol }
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
      clearanceProviderName: clearanceConfig ? clearanceConfig.name : '政策默认',
      calculationDate: calculationDate,
      policy: policy,
      breakdown: breakdown
    };
  }
};
