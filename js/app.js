/**
 * 应用入口 — 初始化、事件绑定、Tab 切换、DOM 更新、复制分享
 */
(function() {
  'use strict';

  var state = {
    rates: null,
    isLive: false
  };

  var COLORS = ['#3b82f6', '#60a5fa', '#f59e0b', '#ef4444', '#8b5cf6'];

  function init() {
    populateDropdowns();
    bindEvents();
    RateService.fetchRates().then(function(result) {
      state.rates = result.rates;
      state.isLive = result.isLive;
      if (!result.isLive) {
        document.getElementById('rate-warning').style.display = 'block';
      }
      recalculate();
    });
  }

  function populateDropdowns() {
    var currencySelect = document.getElementById('currency');
    var displayCurrencySelect = document.getElementById('display-currency');
    CONFIG.currencies.forEach(function(c) {
      var opt = document.createElement('option');
      opt.value = c.code;
      opt.textContent = c.symbol + ' ' + c.code;
      currencySelect.appendChild(opt);

      if (displayCurrencySelect) {
        var displayOpt = document.createElement('option');
        displayOpt.value = c.code;
        displayOpt.textContent = c.code;
        displayCurrencySelect.appendChild(displayOpt);
      }
    });
    if (displayCurrencySelect) {
      displayCurrencySelect.value = currencySelect.value;
    }

    // 同步运费单位标签
    updateShippingUnit();

    var countrySelect = document.getElementById('country');
    CONFIG.countries.forEach(function(c) {
      var opt = document.createElement('option');
      opt.value = c.code;
      opt.textContent = c.flag + ' ' + c.name + ' (VAT ' + (c.vat * 100).toFixed(0) + '%)';
      countrySelect.appendChild(opt);
    });
    countrySelect.value = 'DE';

    var paymentSelect = document.getElementById('payment');
    CONFIG.paymentMethods.forEach(function(p) {
      var opt = document.createElement('option');
      opt.value = p.id;
      opt.textContent = p.name + ' (' + (p.rate * 100).toFixed(1) + '%)';
      paymentSelect.appendChild(opt);
    });
  }

  function updateShippingUnit() {
    var code = document.getElementById('currency').value;
    var tag = document.getElementById('shipping-unit');
    if (tag) tag.textContent = code;
  }

  function bindEvents() {
    var tabBtns = document.querySelectorAll('.tab-btn');
    tabBtns.forEach(function(btn) {
      btn.addEventListener('click', function() {
        switchTab(btn.dataset.tab);
      });
    });

    document.getElementById('floating-btn').addEventListener('click', function() {
      switchTab('result');
    });

    var inputs = ['item-value', 'shipping', 'currency', 'country', 'payment'];
    inputs.forEach(function(id) {
      document.getElementById(id).addEventListener('input', recalculate);
      document.getElementById(id).addEventListener('change', recalculate);
    });

    // 币种切换时同步运费单位标签 + 展示币种默认跟随
    document.getElementById('currency').addEventListener('change', function() {
      updateShippingUnit();
      document.getElementById('display-currency').value = this.value;
      recalculate();
    });

    // 展示币种切换
    document.getElementById('display-currency').addEventListener('change', recalculate);

    document.getElementById('copy-btn').addEventListener('click', copyBreakdown);
  }

  function switchTab(tabName) {
    document.querySelectorAll('.tab-btn').forEach(function(btn) {
      btn.classList.toggle('active', btn.dataset.tab === tabName);
    });
    document.querySelectorAll('.tab-content').forEach(function(content) {
      content.classList.toggle('active', content.id === 'tab-' + tabName);
    });
  }

  function recalculate() {
    var itemValue = parseFloat(document.getElementById('item-value').value) || 0;
    var shipping = parseFloat(document.getElementById('shipping').value) || 0;
    var currency = document.getElementById('currency').value;
    var country = document.getElementById('country').value;
    var paymentMethod = document.getElementById('payment').value;

    var itemInput = document.getElementById('item-value');
    itemInput.classList.toggle('error', itemValue <= 0 && itemInput.value !== '');

    if (itemValue <= 0) {
      renderEmpty();
      return;
    }

    var rates = state.rates || CONFIG.fallbackRates;

    var result = Calculator.calculate({
      itemValue: itemValue,
      shipping: shipping,
      currency: currency,
      country: country,
      paymentMethod: paymentMethod,
      rates: rates
    });

    renderResult(result, rates);
  }

  function renderEmpty() {
    document.getElementById('result-total-value').textContent = '--';
    document.getElementById('result-total-sub').textContent = '';
    document.getElementById('floating-value').textContent = '--';
    document.getElementById('proportion-bar').innerHTML = '';
    document.getElementById('proportion-legend').innerHTML = '';
    document.getElementById('breakdown-list').innerHTML = '';
  }

  function renderResult(result, rates) {
    var symbol = result.symbol;
    var fmt = function(n) { return n.toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ','); };

    document.getElementById('result-total-value').textContent =
      symbol + ' ' + fmt(result.totalInCurrency);

    var subParts = [];
    subParts.push('≈ €' + fmt(result.totalEUR));
    if (result.currency !== 'CNY' && rates.CNY) {
      subParts.push('≈ ¥' + fmt(result.totalEUR * rates.CNY));
    }
    if (result.currency !== 'USD' && rates.USD) {
      subParts.push('≈ $' + fmt(result.totalEUR * rates.USD));
    }
    document.getElementById('result-total-sub').textContent = subParts.join('  ');

    document.getElementById('floating-value').textContent =
      symbol + ' ' + fmt(result.totalInCurrency);

    // 结果卡片按展示币种换算
    var displaySelect = document.getElementById('display-currency');
    var displayCode = displaySelect.value || result.currency;
    var displayRate = rates[displayCode] || 1;
    var displayTotal = result.totalEUR * displayRate;
    var displaySymbolMap = { CNY: '¥', USD: '$', EUR: '€', GBP: '£', JPY: '¥', HKD: 'HK$' };
    var displaySymbol = displaySymbolMap[displayCode] || displayCode + ' ';
    document.getElementById('floating-value').textContent =
      displaySymbol + ' ' + fmt(displayTotal);
    displaySelect.value = displayCode;

    var total = 0;
    result.breakdown.forEach(function(item) { total += item.amountEUR; });

    var barHtml = '';
    var legendHtml = '';
    result.breakdown.forEach(function(item, i) {
      var pct = total > 0 ? (item.amountEUR / total * 100) : 0;
      barHtml += '<div class="seg" style="flex:' + pct + ';background:' + COLORS[i] + '"></div>';
      legendHtml += '<span class="legend-item">' +
        '<span class="legend-dot" style="background:' + COLORS[i] + '"></span>' +
        item.label + ' ' + pct.toFixed(0) + '%</span>';
    });
    document.getElementById('proportion-bar').innerHTML = barHtml;
    document.getElementById('proportion-legend').innerHTML = legendHtml;

    var listHtml = '';
    result.breakdown.forEach(function(item, i) {
      var color = i >= 2 ? ' style="color:' + COLORS[i] + '"' : '';
      listHtml += '<div class="breakdown-item">' +
        '<span class="breakdown-item-label">' + item.label + '</span>' +
        '<span class="breakdown-item-amount"' + color + '>' + symbol + ' ' + fmt(item.amount) + '</span>' +
        '</div>';
    });
    document.getElementById('breakdown-list').innerHTML = listHtml;
  }

  function copyBreakdown() {
    var itemValue = parseFloat(document.getElementById('item-value').value) || 0;
    if (itemValue <= 0) return;

    var shipping = parseFloat(document.getElementById('shipping').value) || 0;
    var currency = document.getElementById('currency').value;
    var country = document.getElementById('country').value;
    var paymentMethod = document.getElementById('payment').value;
    var rates = state.rates || CONFIG.fallbackRates;

    var result = Calculator.calculate({
      itemValue: itemValue,
      shipping: shipping,
      currency: currency,
      country: country,
      paymentMethod: paymentMethod,
      rates: rates
    });

    var symbol = result.symbol;
    var fmt = function(n) { return n.toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ','); };

    var lines = [
      '欧盟海淘到手价核算',
      '─────────────'
    ];
    result.breakdown.forEach(function(item) {
      lines.push(item.label + '：' + symbol + fmt(item.amount));
    });
    lines.push('─────────────');
    lines.push('到手总价：' + symbol + fmt(result.totalInCurrency) + ' (≈ €' + fmt(result.totalEUR) + ')');
    lines.push('');
    lines.push('由 EU 终极到手价核算器 生成');

    var text = lines.join('\n');

    navigator.clipboard.writeText(text).then(function() {
      var toast = document.getElementById('copy-toast');
      toast.classList.add('show');
      setTimeout(function() {
        toast.classList.remove('show');
      }, 2000);
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
