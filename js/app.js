/**
 * 应用入口 — 初始化、事件绑定、Tab 切换、DOM 更新、复制分享
 */
(function() {
  'use strict';

  var state = {
    rates: null,
    isLive: false,
    rules: null
  };

  var COLORS = ['#3b82f6', '#60a5fa', '#f59e0b', '#ef4444', '#8b5cf6', '#14b8a6'];

  function getTodayLocalISODate() {
    var now = new Date();
    var year = now.getFullYear();
    var month = String(now.getMonth() + 1).padStart(2, '0');
    var day = String(now.getDate()).padStart(2, '0');
    return year + '-' + month + '-' + day;
  }

  function formatPolicyDate(dateStr) {
    if (!dateStr || dateStr.length < 10) return dateStr || '';
    return dateStr.slice(0, 4) + '年' + dateStr.slice(5, 7) + '月' + dateStr.slice(8, 10) + '日';
  }

  function populatePolicyDateOptions(rules) {
    var dateSelect = document.getElementById('calc-date');
    if (!dateSelect) return;

    var timeline = (rules.policyTimeline || []).slice().sort(function(a, b) {
      var aFrom = a.effectiveFrom || '';
      var bFrom = b.effectiveFrom || '';
      if (aFrom < bFrom) return -1;
      if (aFrom > bFrom) return 1;
      return 0;
    });

    dateSelect.innerHTML = '';

    if (!timeline.length) {
      var today = getTodayLocalISODate();
      var fallbackOpt = document.createElement('option');
      fallbackOpt.value = today;
      fallbackOpt.textContent = formatPolicyDate(today) + '政策';
      dateSelect.appendChild(fallbackOpt);
      dateSelect.value = today;
      return;
    }

    timeline.forEach(function(policy) {
      var from = policy.effectiveFrom || getTodayLocalISODate();
      var to = policy.effectiveTo || '';
      var opt = document.createElement('option');
      opt.value = from;
      opt.textContent = to
        ? (formatPolicyDate(from) + ' - ' + formatPolicyDate(to) + ' 政策')
        : (formatPolicyDate(from) + ' 起政策');
      dateSelect.appendChild(opt);
    });

    var today = getTodayLocalISODate();
    var selected = timeline[0].effectiveFrom || today;
    timeline.forEach(function(policy) {
      var from = policy.effectiveFrom || '0000-01-01';
      var to = policy.effectiveTo || '9999-12-31';
      if (today >= from && today <= to) {
        selected = from;
      } else if (today >= from) {
        selected = from;
      }
    });
    dateSelect.value = selected;
  }

  function getTaxModes(rules) {
    if (rules && rules.taxModes && rules.taxModes.length) return rules.taxModes;
    return [
      { id: 'arrival', name: '到件征税（到货缴税）' },
      { id: 'ioss', name: 'IOSS（下单预缴 VAT）' }
    ];
  }

  function getDutyModes(rules) {
    if (rules && rules.dutyModes && rules.dutyModes.length) return rules.dutyModes;
    return [
      { id: 'policy', name: '按政策估算' },
      { id: 'manual_rate', name: '手动输入关税率' },
      { id: 'hs_code', name: '按 HS Code 估算' }
    ];
  }

  function getClearanceProviders(rules) {
    if (rules && rules.clearanceProviders && rules.clearanceProviders.length) {
      return rules.clearanceProviders;
    }
    return [
      { id: 'policy_default', name: '政策默认' }
    ];
  }

  function formatEuroAmount(value) {
    return typeof value === 'number' ? value.toFixed(2) : '--';
  }

  function getClearanceProviderHelpText(provider) {
    if (!provider) return '';
    if (provider.id === 'policy_default') {
      return provider.description || '跟随所选政策日期动态使用默认清关费用。';
    }
    var arrivalText = '到件征税清关费 €' + formatEuroAmount(provider.arrivalFeeEUR);
    var iossText = 'IOSS 清关费 €' + formatEuroAmount(provider.iossFeeEUR);
    var feeText = arrivalText + '，' + iossText + '。';
    if (provider.description) return provider.description + '（' + feeText + '）';
    return feeText;
  }

  function populateClearanceProviderHelp(clearanceProviders) {
    var popover = document.getElementById('clearance-help-popover');
    if (!popover) return;

    popover.innerHTML = '';
    var tip = document.createElement('div');
    tip.textContent = '说明：渠道只影响清关代办费，不改变关税率与 VAT 税率。';
    popover.appendChild(tip);

    var providers = clearanceProviders || [];
    if (!providers.length) {
      var fallbackRow = document.createElement('div');
      fallbackRow.textContent = '政策默认：按当前政策日期自动使用默认清关费用。';
      popover.appendChild(fallbackRow);
      return;
    }

    providers.forEach(function(provider) {
      var row = document.createElement('div');
      row.textContent = provider.name + '：' + getClearanceProviderHelpText(provider);
      popover.appendChild(row);
    });
  }

  function updateDutyModeFields() {
    var dutyMode = document.getElementById('duty-mode').value || 'policy';
    var manualGroup = document.getElementById('manual-duty-group');
    var hsGroup = document.getElementById('hs-code-group');
    if (manualGroup) {
      manualGroup.style.display = dutyMode === 'manual_rate' ? 'block' : 'none';
    }
    if (hsGroup) {
      hsGroup.style.display = dutyMode === 'hs_code' ? 'block' : 'none';
    }
  }

  function bindHelpPopover(helpBtnId, popoverId) {
    var helpBtn = document.getElementById(helpBtnId);
    var popover = document.getElementById(popoverId);
    if (!helpBtn || !popover) return;

    function closeOtherPopovers() {
      var allPopovers = document.querySelectorAll('.help-popover');
      allPopovers.forEach(function(otherPopover) {
        if (otherPopover === popover) return;
        otherPopover.hidden = true;
        var controller = document.querySelector('[aria-controls="' + otherPopover.id + '"]');
        if (controller) {
          controller.setAttribute('aria-expanded', 'false');
        }
      });
    }

    function closePopover() {
      popover.hidden = true;
      helpBtn.setAttribute('aria-expanded', 'false');
    }

    function openPopover() {
      closeOtherPopovers();
      popover.hidden = false;
      helpBtn.setAttribute('aria-expanded', 'true');
    }

    helpBtn.addEventListener('click', function(event) {
      event.preventDefault();
      event.stopPropagation();
      if (popover.hidden) {
        openPopover();
      } else {
        closePopover();
      }
    });

    popover.addEventListener('click', function(event) {
      event.stopPropagation();
    });

    document.addEventListener('click', function() {
      if (!popover.hidden) {
        closePopover();
      }
    });

    document.addEventListener('keydown', function(event) {
      if (event.key === 'Escape' && !popover.hidden) {
        closePopover();
      }
    });
  }

  function bindDutyModeHelp() {
    bindHelpPopover('duty-help-btn', 'duty-help-popover');
  }

  function bindClearanceProviderHelp() {
    bindHelpPopover('clearance-help-btn', 'clearance-help-popover');
  }

  function loadRules() {
    return fetch('data/rules.json', { cache: 'no-store' })
      .then(function(response) {
        if (!response.ok) throw new Error('rules.json response ' + response.status);
        return response.json();
      })
      .catch(function(err) {
        if (window.CONFIG) {
          console.warn('rules.json 加载失败，回退到内置配置:', err.message);
          return window.CONFIG;
        }
        throw err;
      });
  }

  function init() {
    loadRules()
      .then(function(rules) {
        state.rules = rules;
        populateDropdowns(rules);
        bindEvents();
        return RateService.fetchRates(rules.fallbackRates);
      })
      .then(function(result) {
        state.rates = result.rates;
        state.isLive = result.isLive;
        if (!result.isLive) {
          document.getElementById('rate-warning').style.display = 'block';
        }
        recalculate();
      })
      .catch(function(err) {
        console.error('初始化失败:', err);
        var warning = document.getElementById('rate-warning');
        warning.textContent = '⚠️ 规则加载失败，请刷新重试';
        warning.style.display = 'block';
      });
  }

  function populateDropdowns(rules) {
    var currencies = rules.currencies || [];
    var countries = rules.countries || [];
    var paymentMethods = rules.paymentMethods || [];
    var taxModes = getTaxModes(rules);
    var dutyModes = getDutyModes(rules);
    var clearanceProviders = getClearanceProviders(rules);

    var currencySelect = document.getElementById('currency');
    var displayCurrencySelect = document.getElementById('display-currency');
    var resultCurrencySelect = document.getElementById('result-currency');
    currencies.forEach(function(c) {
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

      if (resultCurrencySelect) {
        var resultOpt = document.createElement('option');
        resultOpt.value = c.code;
        resultOpt.textContent = c.code;
        resultCurrencySelect.appendChild(resultOpt);
      }
    });
    if (displayCurrencySelect) {
      displayCurrencySelect.value = currencySelect.value;
    }
    if (resultCurrencySelect) {
      resultCurrencySelect.value = currencySelect.value;
    }

    // 同步运费单位标签
    updateShippingUnit();

    var countrySelect = document.getElementById('country');
    countries.forEach(function(c) {
      var opt = document.createElement('option');
      opt.value = c.code;
      opt.textContent = c.flag + ' ' + c.name + ' (VAT ' + (c.vat * 100).toFixed(0) + '%)';
      countrySelect.appendChild(opt);
    });
    countrySelect.value = 'DE';

    var paymentSelect = document.getElementById('payment');
    paymentMethods.forEach(function(p) {
      var opt = document.createElement('option');
      opt.value = p.id;
      opt.textContent = p.name + ' (' + (p.rate * 100).toFixed(1) + '%)';
      paymentSelect.appendChild(opt);
    });

    var taxModeSelect = document.getElementById('tax-mode');
    if (taxModeSelect) {
      taxModes.forEach(function(mode) {
        var opt = document.createElement('option');
        opt.value = mode.id;
        opt.textContent = mode.name;
        taxModeSelect.appendChild(opt);
      });
      taxModeSelect.value = taxModes[0] ? taxModes[0].id : 'arrival';
    }

    var dutyModeSelect = document.getElementById('duty-mode');
    if (dutyModeSelect) {
      dutyModes.forEach(function(mode) {
        var opt = document.createElement('option');
        opt.value = mode.id;
        opt.textContent = mode.name;
        dutyModeSelect.appendChild(opt);
      });
      dutyModeSelect.value = dutyModes[0] ? dutyModes[0].id : 'policy';
    }

    var clearanceProviderSelect = document.getElementById('clearance-provider');
    if (clearanceProviderSelect) {
      clearanceProviders.forEach(function(provider) {
        var opt = document.createElement('option');
        opt.value = provider.id;
        opt.textContent = provider.name;
        clearanceProviderSelect.appendChild(opt);
      });
      clearanceProviderSelect.value = clearanceProviders[0] ? clearanceProviders[0].id : 'policy_default';
    }
    populateClearanceProviderHelp(clearanceProviders);

    populatePolicyDateOptions(rules);

    var manualDutyRateInput = document.getElementById('manual-duty-rate');
    if (manualDutyRateInput && !manualDutyRateInput.value) {
      var defaultDutyRate = typeof rules.dutyRate === 'number' ? rules.dutyRate : 0.05;
      manualDutyRateInput.value = (defaultDutyRate * 100).toFixed(2);
    }

    updateDutyModeFields();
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

    var inputs = ['item-value', 'shipping', 'currency', 'country', 'payment', 'tax-mode', 'calc-date', 'duty-mode', 'manual-duty-rate', 'hs-code', 'clearance-provider'];
    inputs.forEach(function(id) {
      document.getElementById(id).addEventListener('input', recalculate);
      document.getElementById(id).addEventListener('change', recalculate);
    });

    document.getElementById('duty-mode').addEventListener('change', function() {
      updateDutyModeFields();
      recalculate();
    });

    bindDutyModeHelp();
    bindClearanceProviderHelp();

    // 币种切换时同步运费单位标签 + 展示币种默认跟随
    document.getElementById('currency').addEventListener('change', function() {
      updateShippingUnit();
      document.getElementById('display-currency').value = this.value;
      var rc = document.getElementById('result-currency');
      if (rc) rc.value = this.value;
      recalculate();
    });

    // 展示币种切换
    document.getElementById('display-currency').addEventListener('change', recalculate);

    // 结果页展示币种切换
    var rcSelect = document.getElementById('result-currency');
    if (rcSelect) {
      rcSelect.addEventListener('change', recalculate);
    }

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
    var taxMode = document.getElementById('tax-mode').value || 'arrival';
    var dutyMode = document.getElementById('duty-mode').value || 'policy';
    var manualDutyRate = document.getElementById('manual-duty-rate').value;
    var hsCode = document.getElementById('hs-code').value || '';
    var clearanceProvider = document.getElementById('clearance-provider').value || 'policy_default';
    var calculationDate = document.getElementById('calc-date').value || getTodayLocalISODate();

    var itemInput = document.getElementById('item-value');
    itemInput.classList.toggle('error', itemValue <= 0 && itemInput.value !== '');

    if (itemValue <= 0) {
      renderEmpty();
      return;
    }

    var rules = state.rules || window.CONFIG;
    if (!rules) {
      renderEmpty();
      return;
    }

    var rates = state.rates || rules.fallbackRates || { EUR: 1 };

    var result = Calculator.calculate({
      itemValue: itemValue,
      shipping: shipping,
      currency: currency,
      country: country,
      paymentMethod: paymentMethod,
      taxMode: taxMode,
      dutyMode: dutyMode,
      manualDutyRate: manualDutyRate,
      hsCode: hsCode,
      clearanceProvider: clearanceProvider,
      calculationDate: calculationDate,
      rates: rates,
      rules: rules
    });

    renderResult(result, rates);
  }

  function renderEmpty() {
    document.getElementById('result-total-value').textContent = '--';
    document.getElementById('result-total-sub').textContent = '';
    document.getElementById('floating-value').textContent = '--';
    document.getElementById('proportion-bar').innerHTML = '';
    document.getElementById('proportion-legend').innerHTML = '';
    document.getElementById('pie-chart').innerHTML = '';
    document.getElementById('pie-chart-legend').innerHTML = '';
    document.getElementById('breakdown-list').innerHTML = '';
  }

  function getDutySummary(result) {
    if (result.dutyMode === 'manual_rate') {
      return '手动关税 ' + (result.dutyRate * 100).toFixed(1) + '%';
    }
    if (result.dutyMode === 'hs_code') {
      if (result.hsMatchedPrefix) {
        return 'HS ' + result.hsMatchedPrefix + ' ' + (result.dutyRate * 100).toFixed(1) + '%';
      }
      return 'HS 未命中，回退政策';
    }
    return '政策关税 ' + (result.dutyRate * 100).toFixed(1) + '%';
  }

  function renderResult(result, rates) {
    var fmt = function(n) { return n.toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ','); };
    var symbolMap = { CNY: '¥', USD: '$', EUR: '€', GBP: '£', JPY: '¥', HKD: 'HK$' };

    // 结果页按 result-currency 换算
    var resultCurrencySelect = document.getElementById('result-currency');
    var resultCode = resultCurrencySelect ? resultCurrencySelect.value : result.currency;
    var resultRate = rates[resultCode] || 1;
    var resultSymbol = symbolMap[resultCode] || resultCode + ' ';
    var resultTotal = result.totalEUR * resultRate;
    document.getElementById('result-total-value').textContent =
      resultSymbol + ' ' + fmt(resultTotal);

    var subParts = [];
    subParts.push('≈ €' + fmt(result.totalEUR));
    subParts.push(result.taxMode === 'ioss' ? 'IOSS' : '到件征税');
    subParts.push(getDutySummary(result));
    if (resultCode !== 'CNY' && rates.CNY) {
      subParts.push('≈ ¥' + fmt(result.totalEUR * rates.CNY));
    }
    if (resultCode !== 'USD' && rates.USD) {
      subParts.push('≈ $' + fmt(result.totalEUR * rates.USD));
    }
    document.getElementById('result-total-sub').textContent = subParts.join('  ');

    // 浮动卡片按 display-currency 换算
    var displaySelect = document.getElementById('display-currency');
    var displayCode = displaySelect.value || result.currency;
    var displayRate = rates[displayCode] || 1;
    var displayTotal = result.totalEUR * displayRate;
    var displaySymbol = symbolMap[displayCode] || displayCode + ' ';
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

    // Pie chart
    var svgSize = 200;
    var cx = svgSize / 2;
    var cy = svgSize / 2;
    var r = cx - 10;
    var startAngle = -Math.PI / 2;
    var paths = '';
    var pieLegendHtml = '';
    result.breakdown.forEach(function(item, i) {
      var pct = total > 0 ? (item.amountEUR / total) : 0;
      var endAngle = startAngle + pct * 2 * Math.PI;
      var x1 = cx + r * Math.cos(startAngle);
      var y1 = cy + r * Math.sin(startAngle);
      var x2 = cx + r * Math.cos(endAngle);
      var y2 = cy + r * Math.sin(endAngle);
      var largeArc = pct > 0.5 ? 1 : 0;
      if (pct > 0) {
        paths += '<path d="M' + cx + ',' + cy +
          'L' + x1.toFixed(2) + ',' + y1.toFixed(2) +
          'A' + r + ',' + r + ' 0 ' + largeArc + ',1 ' + x2.toFixed(2) + ',' + y2.toFixed(2) +
          'Z" fill="' + COLORS[i] + '" />';
      }
      pieLegendHtml += '<span class="pie-legend-item">' +
        '<span class="pie-legend-dot" style="background:' + COLORS[i] + '"></span>' +
        '<span class="pie-legend-label">' + item.label + ' ' + (pct * 100).toFixed(0) + '%</span></span>';
      startAngle = endAngle;
    });
    document.getElementById('pie-chart').innerHTML =
      '<svg viewBox="0 0 ' + svgSize + ' ' + svgSize + '" class="pie-chart">' + paths + '</svg>';
    document.getElementById('pie-chart-legend').innerHTML = pieLegendHtml;

    var listHtml = '';
    result.breakdown.forEach(function(item, i) {
      var color = i >= 2 ? ' style="color:' + COLORS[i] + '"' : '';
      listHtml += '<div class="breakdown-item">' +
        '<span class="breakdown-item-label">' + item.label + '</span>' +
        '<span class="breakdown-item-amount"' + color + '>' + item.symbol + ' ' + fmt(item.amount) + '</span>' +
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
    var taxMode = document.getElementById('tax-mode').value || 'arrival';
    var dutyMode = document.getElementById('duty-mode').value || 'policy';
    var manualDutyRate = document.getElementById('manual-duty-rate').value;
    var hsCode = document.getElementById('hs-code').value || '';
    var clearanceProvider = document.getElementById('clearance-provider').value || 'policy_default';
    var calculationDate = document.getElementById('calc-date').value || getTodayLocalISODate();
    var rules = state.rules || window.CONFIG;
    var rates = state.rates || (rules && rules.fallbackRates) || { EUR: 1 };

    if (!rules) return;

    var result = Calculator.calculate({
      itemValue: itemValue,
      shipping: shipping,
      currency: currency,
      country: country,
      paymentMethod: paymentMethod,
      taxMode: taxMode,
      dutyMode: dutyMode,
      manualDutyRate: manualDutyRate,
      hsCode: hsCode,
      clearanceProvider: clearanceProvider,
      calculationDate: calculationDate,
      rates: rates,
      rules: rules
    });

    var symbol = result.symbol;
    var fmt = function(n) { return n.toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ','); };

    var lines = [
      '欧盟海淘到手价核算',
      '税务模式：' + (taxMode === 'ioss' ? 'IOSS' : '到件征税'),
      '关税模式：' + getDutySummary(result),
      '清关渠道：' + (result.clearanceProviderName || '政策默认'),
      '政策日期：' + calculationDate,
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
