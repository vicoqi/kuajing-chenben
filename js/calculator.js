/**
 * 纯计算引擎 — 零副作用，零 DOM 操作
 * 输入参数对象，返回完整的成本拆分结果
 */
window.Calculator = {
  calculate: function(params) {
    var itemValue = params.itemValue || 0;
    var shipping = params.shipping || 0;
    var currency = params.currency;
    var country = params.country;
    var paymentMethod = params.paymentMethod;
    var rates = params.rates;

    var countryConfig = CONFIG.countries.find(function(c) { return c.code === country; });
    var vatRate = countryConfig ? countryConfig.vat : 0.20;

    var paymentConfig = CONFIG.paymentMethods.find(function(p) { return p.id === paymentMethod; });
    var paymentRate = paymentConfig ? paymentConfig.rate : 0.015;

    var currencyConfig = CONFIG.currencies.find(function(c) { return c.code === currency; });
    var symbol = currencyConfig ? currencyConfig.symbol : '';

    var eurRate = rates[currency] || 1;
    var declaredEUR = (itemValue + shipping) / eurRate;

    var duty = declaredEUR > CONFIG.dutyThresholdEUR
      ? declaredEUR * CONFIG.dutyRate
      : 0;

    var customsFee = CONFIG.customsFeeEUR;

    var vat = (declaredEUR + duty + customsFee) * vatRate;

    var subtotalEUR = declaredEUR + duty + customsFee + vat;
    var paymentCostEUR = subtotalEUR * paymentRate;

    var totalEUR = subtotalEUR + paymentCostEUR;

    var totalInCurrency = totalEUR * eurRate;

    var itemInCurrency = itemValue;
    var shippingInCurrency = shipping;
    var vatInCurrency = vat * eurRate;
    var customsFeeInCurrency = customsFee * eurRate;
    var paymentCostInCurrency = paymentCostEUR * eurRate;

    var vatLabel = '欧盟增值税 (' + (vatRate * 100).toFixed(0) + '%)';
    var breakdown = [
      { label: '商品本金', amountEUR: itemValue / eurRate, amount: itemInCurrency, currency: currency, symbol: symbol },
      { label: '国际运费', amountEUR: shipping / eurRate, amount: shippingInCurrency, currency: currency, symbol: symbol },
      { label: vatLabel, amountEUR: vat, amount: vatInCurrency, currency: currency, symbol: symbol },
      { label: '欧盟海关处理费', amountEUR: customsFee, amount: customsFeeInCurrency, currency: currency, symbol: symbol },
      { label: '支付与汇损', amountEUR: paymentCostEUR, amount: paymentCostInCurrency, currency: currency, symbol: symbol }
    ];

    return {
      declaredEUR: declaredEUR,
      duty: duty,
      customsFee: customsFee,
      vat: vat,
      vatRate: vatRate,
      paymentCostEUR: paymentCostEUR,
      totalEUR: totalEUR,
      totalInCurrency: totalInCurrency,
      currency: currency,
      symbol: symbol,
      breakdown: breakdown
    };
  }
};
