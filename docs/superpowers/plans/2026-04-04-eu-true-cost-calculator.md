# EU 终极到手价核算器 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a mobile-first single-page calculator that computes the true landed cost of EU cross-border purchases including VAT, customs fees, and payment/FX losses.

**Architecture:** Multi-file vanilla HTML/CSS/JS project. `data/config.js` holds static EU country/VAT/payment data, `js/calculator.js` is a pure calculation engine, `js/rates.js` handles exchange rate API with fallback, `js/app.js` wires everything together with DOM events. A `tests/test.html` page validates calculator logic in the browser.

**Tech Stack:** Vanilla HTML5/CSS3/ES6, ExchangeRate-API (free tier), no build tools, no frameworks.

---

## File Map

| File | Responsibility |
|------|---------------|
| `index.html` | Page skeleton: Tab container, input form, result display, floating result bar |
| `css/style.css` | All styles, mobile-first responsive design, Stripe-like fintech aesthetic |
| `data/config.js` | EU 27 countries + VAT rates, currency list, payment channel parameters, fallback rates |
| `js/calculator.js` | Pure function `calculate(params)` → result object with breakdown |
| `js/rates.js` | `RateService`: fetch EUR rates, cache, fallback, `convert(amount, from, to)` |
| `js/app.js` | Init, event binding, Tab switching, DOM updates, copy-to-clipboard |
| `tests/test.html` | Browser-based test page for calculator.js logic validation |

---

### Task 1: Project Scaffolding & Git Init

**Files:**
- Create: `.gitignore`
- Create: `data/config.js`
- Create: `js/calculator.js` (empty shell)
- Create: `js/rates.js` (empty shell)
- Create: `js/app.js` (empty shell)
- Create: `css/style.css` (empty shell)
- Create: `index.html` (minimal skeleton)

- [ ] **Step 1: Initialize git repository**

```bash
cd /Users/chip/Documents/claude_code_project/kuajing_chenben
git init
```

Expected: `Initialized empty Git repository in ...`

- [ ] **Step 2: Create .gitignore**

Create `.gitignore`:

```
.DS_Store
.superpowers/
node_modules/
*.log
```

- [ ] **Step 3: Create directory structure and empty files**

```bash
mkdir -p css js data tests
touch css/style.css js/calculator.js js/rates.js js/app.js
```

- [ ] **Step 4: Create minimal index.html**

Create `index.html`:

```html
<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>EU 终极到手价核算器</title>
  <link rel="stylesheet" href="css/style.css">
</head>
<body>
  <div id="app"></div>
  <script src="data/config.js"></script>
  <script src="js/calculator.js"></script>
  <script src="js/rates.js"></script>
  <script src="js/app.js"></script>
</body>
</html>
```

- [ ] **Step 5: Commit scaffolding**

```bash
git add .gitignore index.html css/style.css js/calculator.js js/rates.js js/app.js data/ tests/
git commit -m "chore: scaffold project structure"
```

---

### Task 2: Static Configuration Data

**Files:**
- Create: `data/config.js`

- [ ] **Step 1: Write config.js with all EU 27 countries, VAT rates, currencies, and payment channels**

Create `data/config.js`:

```javascript
/**
 * 静态配置 — EU 27 国 VAT 税率、币种列表、支付渠道参数、fallback 汇率
 * 所有数据通过 window.CONFIG 暴露给其他模块
 */
window.CONFIG = {
  // EU 27 成员国及标准 VAT 税率 (2026)
  countries: [
    { code: 'AT', name: '奥地利', flag: '🇦🇹', vat: 0.20 },
    { code: 'BE', name: '比利时', flag: '🇧🇪', vat: 0.21 },
    { code: 'BG', name: '保加利亚', flag: '🇧🇬', vat: 0.20 },
    { code: 'HR', name: '克罗地亚', flag: '🇭🇷', vat: 0.25 },
    { code: 'CY', name: '塞浦路斯', flag: '🇨🇾', vat: 0.19 },
    { code: 'CZ', name: '捷克', flag: '🇨🇿', vat: 0.21 },
    { code: 'DK', name: '丹麦', flag: '🇩🇰', vat: 0.25 },
    { code: 'EE', name: '爱沙尼亚', flag: '🇪🇪', vat: 0.22 },
    { code: 'FI', name: '芬兰', flag: '🇫🇮', vat: 0.255 },
    { code: 'FR', name: '法国', flag: '🇫🇷', vat: 0.20 },
    { code: 'DE', name: '德国', flag: '🇩🇪', vat: 0.19 },
    { code: 'GR', name: '希腊', flag: '🇬🇷', vat: 0.24 },
    { code: 'HU', name: '匈牙利', flag: '🇭🇺', vat: 0.27 },
    { code: 'IE', name: '爱尔兰', flag: '🇮🇪', vat: 0.23 },
    { code: 'IT', name: '意大利', flag: '🇮🇹', vat: 0.22 },
    { code: 'LV', name: '拉脱维亚', flag: '🇱🇻', vat: 0.21 },
    { code: 'LT', name: '立陶宛', flag: '🇱🇹', vat: 0.21 },
    { code: 'LU', name: '卢森堡', flag: '🇱🇺', vat: 0.17 },
    { code: 'MT', name: '马耳他', flag: '🇲🇹', vat: 0.18 },
    { code: 'NL', name: '荷兰', flag: '🇳🇱', vat: 0.21 },
    { code: 'PL', name: '波兰', flag: '🇵🇱', vat: 0.23 },
    { code: 'PT', name: '葡萄牙', flag: '🇵🇹', vat: 0.23 },
    { code: 'RO', name: '罗马尼亚', flag: '🇷🇴', vat: 0.19 },
    { code: 'SK', name: '斯洛伐克', flag: '🇸🇰', vat: 0.23 },
    { code: 'SI', name: '斯洛文尼亚', flag: '🇸🇮', vat: 0.22 },
    { code: 'ES', name: '西班牙', flag: '🇪🇸', vat: 0.21 },
    { code: 'SE', name: '瑞典', flag: '🇸🇪', vat: 0.25 }
  ],

  // 支持的币种
  currencies: [
    { code: 'CNY', name: '人民币', symbol: '¥' },
    { code: 'USD', name: '美元', symbol: '$' },
    { code: 'GBP', name: '英镑', symbol: '£' },
    { code: 'JPY', name: '日元', symbol: '¥' },
    { code: 'HKD', name: '港币', symbol: 'HK$' },
    { code: 'EUR', name: '欧元', symbol: '€' }
  ],

  // 支付渠道参数
  paymentMethods: [
    { id: 'credit_card', name: '全币种信用卡', rate: 0.015 },
    { id: 'wise', name: 'Wise', rate: 0.004 },
    { id: 'digital_bank', name: '数字银行 (ZA Bank)', rate: 0.005 },
    { id: 'virtual_card', name: '虚拟信用卡', rate: 0.01 }
  ],

  // 关税阈值和税率
  dutyThresholdEUR: 150,
  dutyRate: 0.05,

  // 海关处理费 (EUR)
  customsFeeEUR: 3,

  // fallback 汇率（API 失败时使用，基于 EUR）
  fallbackRates: {
    EUR: 1,
    CNY: 7.85,
    USD: 1.08,
    GBP: 0.86,
    JPY: 164.5,
    HKD: 8.45
  }
};
```

- [ ] **Step 2: Commit config**

```bash
git add data/config.js
git commit -m "feat: add static config with EU 27 VAT rates, currencies, payment channels"
```

---

### Task 3: Calculator Engine + Tests

**Files:**
- Create: `js/calculator.js`
- Create: `tests/test.html`

- [ ] **Step 1: Write test page for calculator**

Create `tests/test.html`:

```html
<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8">
  <title>Calculator Tests</title>
  <style>
    body { font-family: monospace; padding: 20px; }
    .pass { color: green; }
    .fail { color: red; font-weight: bold; }
  </style>
</head>
<body>
  <h1>Calculator Tests</h1>
  <div id="results"></div>

  <script src="../data/config.js"></script>
  <script src="../js/calculator.js"></script>
  <script>
    const results = document.getElementById('results');
    let passed = 0;
    let failed = 0;

    function log(msg, ok) {
      const div = document.createElement('div');
      div.className = ok ? 'pass' : 'fail';
      div.textContent = (ok ? '✓ ' : '✗ ') + msg;
      results.appendChild(div);
      if (ok) passed++; else failed++;
    }

    function approx(a, b, tolerance) {
      return Math.abs(a - b) < (tolerance || 0.01);
    }

    // Mock rates: 1 EUR = 7.85 CNY, so 1 CNY = 1/7.85 EUR
    const mockRates = { EUR: 1, CNY: 7.85, USD: 1.08, GBP: 0.86, JPY: 164.5, HKD: 8.45 };

    // Test 1: CNY 2000 商品 + 150 运费 到德国，信用卡支付
    (function testBasicCNYtoDE() {
      const result = window.Calculator.calculate({
        itemValue: 2000,
        shipping: 150,
        currency: 'CNY',
        country: 'DE',
        paymentMethod: 'credit_card',
        rates: mockRates
      });

      // 总申报 EUR = (2000 + 150) / 7.85 = 273.89 EUR
      const expectedDeclaredEUR = 2150 / 7.85;
      log('总申报价值(EUR) ≈ 273.89: got ' + result.declaredEUR.toFixed(2),
          approx(result.declaredEUR, expectedDeclaredEUR, 0.1));

      // 关税 = 273.89 * 0.05 = 13.69 (超过150阈值)
      const expectedDuty = expectedDeclaredEUR * 0.05;
      log('关税(EUR) ≈ 13.69: got ' + result.duty.toFixed(2),
          approx(result.duty, expectedDuty, 0.1));

      // 海关处理费 = 3 EUR
      log('海关处理费 = 3.00 EUR: got ' + result.customsFee.toFixed(2),
          approx(result.customsFee, 3, 0.01));

      // VAT = (273.89 + 13.69 + 3) * 0.19 = 55.21
      const expectedVAT = (expectedDeclaredEUR + expectedDuty + 3) * 0.19;
      log('VAT(EUR) ≈ 55.21: got ' + result.vat.toFixed(2),
          approx(result.vat, expectedVAT, 0.1));

      // 支付成本 = (273.89+13.69+3+55.21) * 0.015 = 5.19 EUR
      const subtotalEUR = expectedDeclaredEUR + expectedDuty + 3 + expectedVAT;
      const expectedPaymentEUR = subtotalEUR * 0.015;
      log('支付成本(EUR) ≈ 5.19: got ' + result.paymentCostEUR.toFixed(2),
          approx(result.paymentCostEUR, expectedPaymentEUR, 0.1));

      // 到手总价 EUR
      const expectedTotalEUR = subtotalEUR + expectedPaymentEUR;
      log('到手总价(EUR) ≈ 350.98: got ' + result.totalEUR.toFixed(2),
          approx(result.totalEUR, expectedTotalEUR, 0.5));

      // 到手总价 CNY = totalEUR * 7.85
      log('到手总价(CNY) ≈ 2754: got ' + result.totalInCurrency.toFixed(2),
          approx(result.totalInCurrency, expectedTotalEUR * 7.85, 5));

      // breakdown 有 5 项
      log('明细 breakdown 有 5 项: got ' + result.breakdown.length,
          result.breakdown.length === 5);
    })();

    // Test 2: 低于 150 EUR 免关税
    (function testBelowDutyThreshold() {
      const result = window.Calculator.calculate({
        itemValue: 100,
        shipping: 0,
        currency: 'EUR',
        country: 'FR',
        paymentMethod: 'wise',
        rates: mockRates
      });

      // 100 EUR < 150 阈值，关税 = 0
      log('低于阈值关税为 0: got ' + result.duty.toFixed(2),
          approx(result.duty, 0, 0.01));

      // VAT = (100 + 0 + 3) * 0.20 = 20.60
      log('法国 VAT(20%) ≈ 20.60: got ' + result.vat.toFixed(2),
          approx(result.vat, (100 + 3) * 0.20, 0.1));
    })();

    // Test 3: EUR 币种不需要汇率换算
    (function testEURcurrency() {
      const result = window.Calculator.calculate({
        itemValue: 200,
        shipping: 10,
        currency: 'EUR',
        country: 'DE',
        paymentMethod: 'digital_bank',
        rates: mockRates
      });

      log('EUR 币种申报价值 = 210: got ' + result.declaredEUR.toFixed(2),
          approx(result.declaredEUR, 210, 0.01));
    })();

    // Test 4: 匈牙利最高 VAT 27%
    (function testHungaryHighVAT() {
      const result = window.Calculator.calculate({
        itemValue: 500,
        shipping: 0,
        currency: 'EUR',
        country: 'HU',
        paymentMethod: 'credit_card',
        rates: mockRates
      });

      // duty = 500 * 0.05 = 25
      // VAT = (500 + 25 + 3) * 0.27 = 142.56
      const expectedVAT = (500 + 25 + 3) * 0.27;
      log('匈牙利 VAT(27%) ≈ 142.56: got ' + result.vat.toFixed(2),
          approx(result.vat, expectedVAT, 0.1));
    })();

    // Summary
    const summary = document.createElement('h2');
    summary.textContent = passed + ' passed, ' + failed + ' failed';
    summary.style.color = failed === 0 ? 'green' : 'red';
    results.insertBefore(summary, results.firstChild);
  </script>
</body>
</html>
```

- [ ] **Step 2: Open test page to verify tests fail**

```bash
cd /Users/chip/Documents/claude_code_project/kuajing_chenben
python -m http.server 8080 &
```

Open `http://localhost:8080/tests/test.html` in browser.
Expected: All tests fail because `window.Calculator` is undefined.

- [ ] **Step 3: Implement calculator.js**

Create `js/calculator.js`:

```javascript
/**
 * 纯计算引擎 — 零副作用，零 DOM 操作
 * 输入参数对象，返回完整的成本拆分结果
 */
window.Calculator = {
  /**
   * @param {Object} params
   * @param {number} params.itemValue    - 商品价值（原币种）
   * @param {number} params.shipping     - 国际运费（原币种）
   * @param {string} params.currency     - 原币种代码 (e.g. 'CNY')
   * @param {string} params.country      - 目的国代码 (e.g. 'DE')
   * @param {string} params.paymentMethod - 支付渠道 ID (e.g. 'credit_card')
   * @param {Object} params.rates        - 汇率表 { EUR: 1, CNY: 7.85, ... }
   * @returns {Object} 计算结果
   */
  calculate: function(params) {
    var itemValue = params.itemValue || 0;
    var shipping = params.shipping || 0;
    var currency = params.currency;
    var country = params.country;
    var paymentMethod = params.paymentMethod;
    var rates = params.rates;

    // 查找国家 VAT 税率
    var countryConfig = CONFIG.countries.find(function(c) { return c.code === country; });
    var vatRate = countryConfig ? countryConfig.vat : 0.20;

    // 查找支付渠道费率
    var paymentConfig = CONFIG.paymentMethods.find(function(p) { return p.id === paymentMethod; });
    var paymentRate = paymentConfig ? paymentConfig.rate : 0.015;

    // 查找币种符号
    var currencyConfig = CONFIG.currencies.find(function(c) { return c.code === currency; });
    var symbol = currencyConfig ? currencyConfig.symbol : '';

    // 1. 总申报价值 (EUR)
    var eurRate = rates[currency] || 1;
    var declaredEUR = (itemValue + shipping) / eurRate;

    // 2. 关税
    var duty = declaredEUR > CONFIG.dutyThresholdEUR
      ? declaredEUR * CONFIG.dutyRate
      : 0;

    // 3. 海关处理费
    var customsFee = CONFIG.customsFeeEUR;

    // 4. 增值税
    var vat = (declaredEUR + duty + customsFee) * vatRate;

    // 5. 支付成本 (EUR)
    var subtotalEUR = declaredEUR + duty + customsFee + vat;
    var paymentCostEUR = subtotalEUR * paymentRate;

    // 6. 到手总价 (EUR)
    var totalEUR = subtotalEUR + paymentCostEUR;

    // 7. 到手总价 (原币种)
    var totalInCurrency = totalEUR * eurRate;

    // 各项成本转换为原币种用于显示
    var itemInCurrency = itemValue;
    var shippingInCurrency = shipping;
    var vatInCurrency = vat * eurRate;
    var customsFeeInCurrency = customsFee * eurRate;
    var paymentCostInCurrency = paymentCostEUR * eurRate;

    // 明细数组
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
```

- [ ] **Step 4: Open test page to verify all tests pass**

Open `http://localhost:8080/tests/test.html` in browser.
Expected: All tests pass (green checkmarks), summary shows "X passed, 0 failed".

- [ ] **Step 5: Commit calculator + tests**

```bash
git add js/calculator.js tests/test.html
git commit -m "feat: implement calculator engine with browser-based tests"
```

---

### Task 4: Exchange Rate Service

**Files:**
- Create: `js/rates.js`

- [ ] **Step 1: Implement rates.js with API call, cache, and fallback**

Create `js/rates.js`:

```javascript
/**
 * 汇率服务 — 调用 ExchangeRate-API，内存缓存，fallback 处理
 */
window.RateService = {
  _cache: null,
  _isLive: false,

  /**
   * 获取汇率数据。优先从 API 获取，失败则使用 fallback。
   * @returns {Promise<{rates: Object, isLive: boolean}>}
   */
  fetchRates: function() {
    var self = this;

    if (self._cache) {
      return Promise.resolve({ rates: self._cache, isLive: self._isLive });
    }

    var apiKey = 'DEMO_KEY';
    var url = 'https://v6.exchangerate-api.com/v6/' + apiKey + '/latest/EUR';

    return fetch(url)
      .then(function(response) {
        if (!response.ok) throw new Error('API response ' + response.status);
        return response.json();
      })
      .then(function(data) {
        if (data.result !== 'success') throw new Error('API error: ' + data.result);
        self._cache = data.conversion_rates;
        self._isLive = true;
        return { rates: self._cache, isLive: true };
      })
      .catch(function(err) {
        console.warn('汇率 API 请求失败，使用 fallback 汇率:', err.message);
        self._cache = CONFIG.fallbackRates;
        self._isLive = false;
        return { rates: self._cache, isLive: false };
      });
  },

  /**
   * 货币转换
   * @param {number} amount - 金额
   * @param {string} from - 源币种代码
   * @param {string} to - 目标币种代码
   * @returns {number} 转换后金额
   */
  convert: function(amount, from, to) {
    if (!this._cache) return amount;
    if (from === to) return amount;

    var fromRate = this._cache[from] || 1;
    var toRate = this._cache[to] || 1;

    // rates 是基于 EUR 的，所以: amount / fromRate * toRate
    return (amount / fromRate) * toRate;
  },

  /**
   * 是否使用实时汇率
   */
  isLive: function() {
    return this._isLive;
  }
};
```

- [ ] **Step 2: Commit rates service**

```bash
git add js/rates.js
git commit -m "feat: add exchange rate service with API call and fallback"
```

---

### Task 5: HTML Page Structure

**Files:**
- Create: `index.html`

- [ ] **Step 1: Build complete index.html with Tab layout, input form, result display, and floating bar**

Create `index.html`:

```html
<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>EU 终极到手价核算器</title>
  <link rel="stylesheet" href="css/style.css">
</head>
<body>
  <div id="app">
    <!-- 顶部标题 -->
    <header class="header">
      <h1 class="header-title">EU 终极到手价</h1>
      <p class="header-subtitle">欧盟海淘真实成本核算</p>
    </header>

    <!-- 汇率状态提示 -->
    <div id="rate-warning" class="rate-warning" style="display: none;">
      ⚠️ 汇率数据非实时，使用预设汇率计算
    </div>

    <!-- Tab 导航 -->
    <div class="tab-bar">
      <button class="tab-btn active" data-tab="input">📝 填写</button>
      <button class="tab-btn" data-tab="result">💰 结果</button>
    </div>

    <!-- Tab 1: 填写 -->
    <div class="tab-content active" id="tab-input">
      <div class="form-group">
        <label class="form-label" for="item-value">商品价值 <span class="required">*</span></label>
        <div class="input-row">
          <input type="number" id="item-value" class="form-input" placeholder="输入金额" min="0" step="0.01" inputmode="decimal">
        </div>
      </div>

      <div class="form-group">
        <label class="form-label" for="shipping">国际运费</label>
        <div class="input-row">
          <input type="number" id="shipping" class="form-input" placeholder="选填，默认 0" min="0" step="0.01" value="0" inputmode="decimal">
        </div>
      </div>

      <div class="form-row">
        <div class="form-group half">
          <label class="form-label" for="currency">原币种</label>
          <select id="currency" class="form-select"></select>
        </div>
        <div class="form-group half">
          <label class="form-label" for="country">目的国</label>
          <select id="country" class="form-select"></select>
        </div>
      </div>

      <div class="form-group">
        <label class="form-label" for="payment">💳 支付渠道</label>
        <select id="payment" class="form-select"></select>
      </div>
    </div>

    <!-- Tab 2: 结果 -->
    <div class="tab-content" id="tab-result">
      <div class="result-total">
        <div class="result-total-label">到手总价</div>
        <div class="result-total-value" id="result-total-value">--</div>
        <div class="result-total-sub" id="result-total-sub"></div>
      </div>

      <!-- 比例条 -->
      <div class="proportion-bar-section">
        <div class="proportion-label">成本构成</div>
        <div class="proportion-bar" id="proportion-bar"></div>
        <div class="proportion-legend" id="proportion-legend"></div>
      </div>

      <!-- 明细列表 -->
      <div class="breakdown-list" id="breakdown-list"></div>

      <!-- 复制按钮 -->
      <button class="copy-btn" id="copy-btn">📋 复制明细</button>
      <div class="copy-toast" id="copy-toast">已复制到剪贴板</div>
    </div>

    <!-- 悬浮结果栏 -->
    <div class="floating-bar" id="floating-bar">
      <div class="floating-bar-left">
        <div class="floating-bar-label">到手总价</div>
        <div class="floating-bar-value" id="floating-value">--</div>
      </div>
      <button class="floating-bar-btn" id="floating-btn">查看明细 →</button>
    </div>
  </div>

  <script src="data/config.js"></script>
  <script src="js/calculator.js"></script>
  <script src="js/rates.js"></script>
  <script src="js/app.js"></script>
</body>
</html>
```

- [ ] **Step 2: Commit HTML**

```bash
git add index.html
git commit -m "feat: add complete HTML structure with tabs, form, results, floating bar"
```

---

### Task 6: CSS Styling (Mobile-First)

**Files:**
- Create: `css/style.css`

- [ ] **Step 1: Write mobile-first styles with Stripe-like fintech aesthetic**

Create `css/style.css`:

```css
/* === Reset & Base === */
*, *::before, *::after {
  box-sizing: border-box;
  margin: 0;
  padding: 0;
}

body {
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;
  background: #f6f8fa;
  color: #1f2937;
  line-height: 1.5;
  -webkit-font-smoothing: antialiased;
}

#app {
  max-width: 480px;
  margin: 0 auto;
  padding: 16px 16px 100px;
  min-height: 100vh;
}

/* === Header === */
.header {
  text-align: center;
  padding: 20px 0 12px;
}

.header-title {
  font-size: 20px;
  font-weight: 700;
  color: #111827;
}

.header-subtitle {
  font-size: 13px;
  color: #6b7280;
  margin-top: 2px;
}

/* === Rate Warning === */
.rate-warning {
  background: #fffbeb;
  border: 1px solid #fbbf24;
  border-radius: 8px;
  padding: 8px 12px;
  font-size: 12px;
  color: #92400e;
  text-align: center;
  margin-bottom: 12px;
}

/* === Tab Bar === */
.tab-bar {
  display: flex;
  background: #e5e7eb;
  border-radius: 10px;
  padding: 3px;
  margin-bottom: 16px;
}

.tab-btn {
  flex: 1;
  padding: 8px 0;
  border: none;
  border-radius: 8px;
  background: transparent;
  font-size: 14px;
  font-weight: 500;
  color: #6b7280;
  cursor: pointer;
  transition: all 0.2s;
}

.tab-btn.active {
  background: #fff;
  color: #111827;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.08);
}

/* === Tab Content === */
.tab-content {
  display: none;
}

.tab-content.active {
  display: block;
}

/* === Form === */
.form-group {
  margin-bottom: 14px;
}

.form-label {
  display: block;
  font-size: 13px;
  font-weight: 500;
  color: #374151;
  margin-bottom: 4px;
}

.required {
  color: #ef4444;
}

.form-input,
.form-select {
  width: 100%;
  height: 44px;
  padding: 0 12px;
  border: 1px solid #d1d5db;
  border-radius: 8px;
  font-size: 15px;
  color: #1f2937;
  background: #fff;
  transition: border-color 0.2s;
  -webkit-appearance: none;
  appearance: none;
}

.form-input:focus,
.form-select:focus {
  outline: none;
  border-color: #3b82f6;
  box-shadow: 0 0 0 3px rgba(59, 130, 246, 0.1);
}

.form-input.error {
  border-color: #ef4444;
  box-shadow: 0 0 0 3px rgba(239, 68, 68, 0.1);
}

.form-select {
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' fill='%236b7280' viewBox='0 0 16 16'%3E%3Cpath d='M8 11L3 6h10z'/%3E%3C/svg%3E");
  background-repeat: no-repeat;
  background-position: right 12px center;
  padding-right: 32px;
}

.form-row {
  display: flex;
  gap: 10px;
}

.form-group.half {
  flex: 1;
}

/* === Result Total === */
.result-total {
  text-align: center;
  padding: 20px 0;
}

.result-total-label {
  font-size: 13px;
  color: #6b7280;
}

.result-total-value {
  font-size: 36px;
  font-weight: 700;
  color: #111827;
  margin: 4px 0;
}

.result-total-sub {
  font-size: 14px;
  color: #9ca3af;
}

/* === Proportion Bar === */
.proportion-bar-section {
  margin-bottom: 16px;
}

.proportion-label {
  font-size: 12px;
  color: #6b7280;
  margin-bottom: 6px;
}

.proportion-bar {
  display: flex;
  height: 8px;
  border-radius: 4px;
  overflow: hidden;
  margin-bottom: 6px;
}

.proportion-bar .seg {
  transition: flex 0.3s;
}

.proportion-legend {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  font-size: 11px;
  color: #6b7280;
}

.legend-item {
  display: flex;
  align-items: center;
  gap: 3px;
}

.legend-dot {
  width: 8px;
  height: 8px;
  border-radius: 2px;
  flex-shrink: 0;
}

/* === Breakdown List === */
.breakdown-list {
  margin-bottom: 16px;
}

.breakdown-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 10px 0;
  border-bottom: 1px solid #f3f4f6;
  font-size: 14px;
}

.breakdown-item:last-child {
  border-bottom: none;
}

.breakdown-item-label {
  color: #374151;
}

.breakdown-item-amount {
  font-weight: 500;
  font-variant-numeric: tabular-nums;
}

/* === Copy Button === */
.copy-btn {
  width: 100%;
  height: 48px;
  border: none;
  border-radius: 10px;
  background: #3b82f6;
  color: #fff;
  font-size: 15px;
  font-weight: 500;
  cursor: pointer;
  transition: background 0.2s;
}

.copy-btn:active {
  background: #2563eb;
}

.copy-toast {
  text-align: center;
  font-size: 13px;
  color: #22c55e;
  margin-top: 8px;
  opacity: 0;
  transition: opacity 0.3s;
}

.copy-toast.show {
  opacity: 1;
}

/* === Floating Bar === */
.floating-bar {
  position: fixed;
  bottom: 0;
  left: 0;
  right: 0;
  background: #111827;
  padding: 12px 16px;
  display: flex;
  justify-content: space-between;
  align-items: center;
  z-index: 100;
}

.floating-bar-left {
  color: #fff;
}

.floating-bar-label {
  font-size: 11px;
  color: #9ca3af;
}

.floating-bar-value {
  font-size: 22px;
  font-weight: 700;
  color: #fff;
  font-variant-numeric: tabular-nums;
}

.floating-bar-btn {
  background: #3b82f6;
  color: #fff;
  border: none;
  border-radius: 8px;
  padding: 10px 16px;
  font-size: 14px;
  font-weight: 500;
  cursor: pointer;
  white-space: nowrap;
}

.floating-bar-btn:active {
  background: #2563eb;
}

/* === Responsive: larger screens === */
@media (min-width: 640px) {
  #app {
    padding: 24px 24px 100px;
  }

  .header-title {
    font-size: 24px;
  }

  .result-total-value {
    font-size: 42px;
  }

  .floating-bar {
    max-width: 480px;
    left: 50%;
    transform: translateX(-50%);
    border-radius: 12px 12px 0 0;
  }
}
```

- [ ] **Step 2: Verify page renders correctly**

Open `http://localhost:8080` in browser.
Expected: Page loads with Tab UI, form inputs, floating bar. No functionality yet but layout is correct.

- [ ] **Step 3: Commit styles**

```bash
git add css/style.css
git commit -m "feat: add mobile-first CSS with Stripe-like fintech design"
```

---

### Task 7: App Logic — Init, Events, Rendering

**Files:**
- Create: `js/app.js`

- [ ] **Step 1: Implement app.js with initialization, event binding, Tab switching, DOM rendering, and copy feature**

Create `js/app.js`:

```javascript
/**
 * 应用入口 — 初始化、事件绑定、Tab 切换、DOM 更新、复制分享
 */
(function() {
  'use strict';

  var state = {
    rates: null,
    isLive: false
  };

  // 比例条颜色
  var COLORS = ['#3b82f6', '#60a5fa', '#f59e0b', '#ef4444', '#8b5cf6'];

  // === 初始化 ===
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

  // === 填充下拉框 ===
  function populateDropdowns() {
    var currencySelect = document.getElementById('currency');
    CONFIG.currencies.forEach(function(c) {
      var opt = document.createElement('option');
      opt.value = c.code;
      opt.textContent = c.symbol + ' ' + c.name + ' (' + c.code + ')';
      currencySelect.appendChild(opt);
    });

    var countrySelect = document.getElementById('country');
    CONFIG.countries.forEach(function(c) {
      var opt = document.createElement('option');
      opt.value = c.code;
      opt.textContent = c.flag + ' ' + c.name + ' (VAT ' + (c.vat * 100).toFixed(0) + '%)';
      countrySelect.appendChild(opt);
    });
    // 默认选中德国
    countrySelect.value = 'DE';

    var paymentSelect = document.getElementById('payment');
    CONFIG.paymentMethods.forEach(function(p) {
      var opt = document.createElement('option');
      opt.value = p.id;
      opt.textContent = p.name + ' (' + (p.rate * 100).toFixed(1) + '%)';
      paymentSelect.appendChild(opt);
    });
  }

  // === 事件绑定 ===
  function bindEvents() {
    // Tab 切换
    var tabBtns = document.querySelectorAll('.tab-btn');
    tabBtns.forEach(function(btn) {
      btn.addEventListener('click', function() {
        switchTab(btn.dataset.tab);
      });
    });

    // 悬浮栏按钮
    document.getElementById('floating-btn').addEventListener('click', function() {
      switchTab('result');
    });

    // 输入变化实时计算
    var inputs = ['item-value', 'shipping', 'currency', 'country', 'payment'];
    inputs.forEach(function(id) {
      document.getElementById(id).addEventListener('input', recalculate);
      document.getElementById(id).addEventListener('change', recalculate);
    });

    // 复制按钮
    document.getElementById('copy-btn').addEventListener('click', copyBreakdown);
  }

  // === Tab 切换 ===
  function switchTab(tabName) {
    document.querySelectorAll('.tab-btn').forEach(function(btn) {
      btn.classList.toggle('active', btn.dataset.tab === tabName);
    });
    document.querySelectorAll('.tab-content').forEach(function(content) {
      content.classList.toggle('active', content.id === 'tab-' + tabName);
    });
  }

  // === 重新计算 ===
  function recalculate() {
    var itemValue = parseFloat(document.getElementById('item-value').value) || 0;
    var shipping = parseFloat(document.getElementById('shipping').value) || 0;
    var currency = document.getElementById('currency').value;
    var country = document.getElementById('country').value;
    var paymentMethod = document.getElementById('payment').value;

    // 输入校验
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

  // === 渲染空状态 ===
  function renderEmpty() {
    document.getElementById('result-total-value').textContent = '--';
    document.getElementById('result-total-sub').textContent = '';
    document.getElementById('floating-value').textContent = '--';
    document.getElementById('proportion-bar').innerHTML = '';
    document.getElementById('proportion-legend').innerHTML = '';
    document.getElementById('breakdown-list').innerHTML = '';
  }

  // === 渲染结果 ===
  function renderResult(result, rates) {
    var symbol = result.symbol;
    var fmt = function(n) { return n.toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ','); };

    // 大字号总价
    document.getElementById('result-total-value').textContent =
      symbol + ' ' + fmt(result.totalInCurrency);

    // 多币种换算
    var subParts = [];
    subParts.push('≈ €' + fmt(result.totalEUR));
    if (result.currency !== 'CNY' && rates.CNY) {
      subParts.push('≈ ¥' + fmt(result.totalEUR * rates.CNY));
    }
    if (result.currency !== 'USD' && rates.USD) {
      subParts.push('≈ $' + fmt(result.totalEUR * rates.USD));
    }
    document.getElementById('result-total-sub').textContent = subParts.join('  ');

    // 悬浮栏
    document.getElementById('floating-value').textContent =
      symbol + ' ' + fmt(result.totalInCurrency);

    // 比例条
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

    // 明细列表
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

  // === 复制分享 ===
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

  // DOM ready
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
```

- [ ] **Step 2: Start local server and test full app**

```bash
cd /Users/chip/Documents/claude_code_project/kuajing_chenben
python -m http.server 8080
```

Open `http://localhost:8080` in browser. Verify:
1. Tab 切换正常（填写 ↔ 结果）
2. 输入商品价值后底部悬浮栏实时更新
3. 切换国家/支付渠道后数值重新计算
4. 结果 Tab 显示比例条和明细列表
5. 点击"复制明细"生成文案到剪贴板
6. 汇率 API 失败时显示黄色警告条

- [ ] **Step 3: Commit app logic**

```bash
git add js/app.js
git commit -m "feat: wire up app with event-driven recalculation, tab switching, and copy feature"
```

---

### Task 8: Final Integration Test & Cleanup

**Files:**
- Modify: `index.html` (if any fixes needed)
- Modify: `css/style.css` (if any fixes needed)

- [ ] **Step 1: Run calculator tests in browser**

Open `http://localhost:8080/tests/test.html` in browser.
Expected: All tests pass with green checkmarks.

- [ ] **Step 2: Manual integration test checklist**

Open `http://localhost:8080` in browser and verify each scenario:

| Scenario | Expected |
|----------|----------|
| 输入 CNY 2000，运费 150，德国，信用卡 | 到手总价 ≈ ¥2,754 |
| 输入 EUR 100，运费 0，法国，Wise | 到手总价 ≈ €123 (免关税) |
| 切换国家到匈牙利 | VAT 自动变为 27% |
| 输入为空或 0 | 显示 "--"，不报错 |
| 输入非数字字符 | 红色边框提示 |
| 点击"查看明细 →" | 切换到结果 Tab |
| 点击"复制明细" | 剪贴板有格式化文本 + 绿色提示 |
| 手机模拟器 (375px) | 布局正常无溢出 |

- [ ] **Step 3: Commit any fixes**

```bash
git add -A
git commit -m "fix: integration test fixes and polish"
```

(Skip this commit if no fixes needed.)

- [ ] **Step 4: Add .superpowers to .gitignore if not present, final commit**

Verify `.gitignore` contains `.superpowers/`. If the project is clean:

```bash
git log --oneline
```

Expected output (approximately):
```
xxxxxxx fix: integration test fixes and polish
xxxxxxx feat: wire up app with event-driven recalculation, tab switching, and copy feature
xxxxxxx feat: add mobile-first CSS with Stripe-like fintech design
xxxxxxx feat: add complete HTML structure with tabs, form, results, floating bar
xxxxxxx feat: add exchange rate service with API call and fallback
xxxxxxx feat: implement calculator engine with browser-based tests
xxxxxxx feat: add static config with EU 27 VAT rates, currencies, payment channels
xxxxxxx chore: scaffold project structure
```
