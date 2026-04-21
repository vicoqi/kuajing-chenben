# `data/rules.json` 说明文档

## 1. 文件定位

`data/rules.json` 是前端计算器的**运行时规则源**，用于驱动：

- 国家 VAT 税率
- 币种与支付渠道
- 关税模式/清关渠道选项
- 按政策日期切换的关税与清关费规则
- 汇率兜底值

应用启动时会优先加载此文件；若加载失败才回退到 `config.js`。

---

## 2. 顶层字段说明

### 基础数据

- `version`: 规则版本号（建议用日期）。
- `countries`: 目的国列表，字段常见为 `code` / `name` / `flag` / `vat`。
  - `vat` 仍可作为兼容字段保留。
  - 新结构建议同时支持 `vatRule.defaultVat` 与 `vatRule.categoryRates`。
- `currencies`: 币种列表，字段常见为 `code` / `name` / `symbol`。
- `productTaxCategories`: 商品税类列表。
  - `id`: 税类 ID
  - `name`: 税类名称
  - `description`: 可选描述
  - `hsPrefixes`: 可选 HS 前缀列表
- `paymentMethods`: 支付方式。
  - `rate` / `checkoutRate` / `importTaxRate`：比例费率。
  - `providerKey`：可选，真实 provider 的稳定标识，便于自动采集结果按 provider 合并到运行时支付方式。
  - `fixedFeeCurrency`：固定手续费币种。
  - `fixedFee`：通用固定手续费。
  - `checkoutFixedFee`：下单支付固定手续费。
  - `importTaxFixedFee`：税费支付固定手续费。

### 业务模式

- `taxModes`: 税务模式下拉（如到件征税 / IOSS）。
- `dutyModes`: 关税模式下拉（按政策 / 手动税率 / HS Code）。
- `clearanceProviders`: 清关渠道下拉。
  - `policy_default`：**动态跟随政策日期命中的政策清关费**（不使用固定覆盖值）。
  - 其他渠道（如 `postal` / `express`）：可用 `arrivalFeeEUR`、`iossFeeEUR` 覆盖政策默认清关费。
  - `description` 会用于问号说明弹层文案。

### 税费参数

- `hsDutyRates`: 旧版 HS 前缀 -> 关税率映射（作为回退表保留）。
- `hsDutyRules`: 版本化 HS 关税规则数组。
  - `effectiveFrom`: 生效日期
  - `effectiveTo`: 结束日期，可省略
  - `rates`: HS 前缀 -> 关税率映射
- `dutyThresholdEUR`: 全局默认关税起征点（当政策段未配置时兜底）。
- `dutyRate`: 全局默认比例关税率（政策段未配置时兜底）。
- `customsFeeEUR`: 全局默认清关费（政策段未配置时兜底）。
- `fallbackRates`: 汇率兜底值（实时汇率失败时使用）。

### 政策时间线

- `policyTimeline`: 政策分段数组，按日期匹配（核心字段见下一节）。

---

## 3. `policyTimeline` 字段说明

每个 policy 对象表示一个政策生效区间：

- `effectiveFrom`: 生效开始日期（含当天）。
- `effectiveTo`: 生效结束日期（含当天）；省略表示持续到未来。
- `thresholdBasis`: 关税起征判断基数。
  - `item_only`：只看商品金额（EUR）
  - `item_plus_shipping`：看商品+运费（EUR）
- `dutyThresholdEUR`: 关税起征点（EUR）。
- `dutyRateAboveThreshold`: 超阈值后的比例关税率（如 `0.05` = 5%）。
- `dutyBaseIncludesShipping`: 比例关税计税基数是否含运费。
  - `true`：按商品+运费计税
  - `false`：按商品金额计税
- `smallParcelMaxItemValueEUR`: 小包固定关税适用的商品金额上限（EUR）。
- `smallParcelFixedDutyEUR`: 小包固定关税（EUR，`0` 表示不启用）。
- `customsClearanceFeeArrivalEUR`: 到件征税模式清关费（EUR）。
- `customsClearanceFeeIossEUR`: IOSS 模式清关费（EUR）。
- `vatBaseIncludesShipping`: VAT 基数是否包含物流成本。
- `vatBaseIncludesCustomsClearanceFee`: 到件征税时 VAT 基数是否包含清关费。

---

## 4. 关键计算口径（与代码一致）

### 关税

1. 先按 `calculationDate` 命中 `policyTimeline`。
2. 判断是否超过阈值：`thresholdBasisValueEUR > dutyThresholdEUR`（严格大于）。
3. 超阈值后收比例关税：`dutyBaseEUR * dutyRate`。
4. 若命中小包固定关税条件（`itemValueEUR <= smallParcelMaxItemValueEUR` 且固定关税 > 0），再叠加固定关税。
5. 最终关税 = 比例关税 + 固定关税。

### 清关费

1. 先取政策段默认清关费（`customsClearanceFeeArrivalEUR` / `customsClearanceFeeIossEUR`）。
2. 若渠道不是 `policy_default`，可被 `clearanceProviders` 的渠道费覆盖。
3. 选择税务模式后取对应清关费（到件或 IOSS）。

### VAT 基数

- 默认 VAT 基数 = `商品价值 + 物流成本 + 关税`。
- 若 `vatBaseIncludesShipping=false`，则 VAT 基数不包含物流成本。
- 到件征税且 `vatBaseIncludesCustomsClearanceFee=true` 时，再加上清关费。

### 商品税类 VAT

- 若输入中提供 `productTaxCategoryId`，且目的国配置了该税类 VAT，则优先使用类目 VAT。
- 若未配置该税类 VAT，则回退到目的国标准 VAT，并返回 warning。

### HS 规则版本

- 若存在 `hsDutyRules`，则优先按 `calculationDate` 匹配对应版本。
- 若没有精确命中日期区间，会回退到最近可用版本，并返回 warning。
- 若不存在 `hsDutyRules`，则回退到旧版 `hsDutyRates`。

### 规则警告

- 当前计算结果会返回 `warnings`，用于提示规则未命中或回退情况。
- 常见 warning 包括：
  - `country_not_found`
  - `payment_method_not_found`
  - `currency_rate_not_found`
  - `hs_rate_not_found`
  - `hs_rule_version_not_matched`
  - `policy_not_matched`

---

## 5. 维护建议

- 新政策上线：在 `policyTimeline` 末尾新增新段，设置新的 `effectiveFrom`。
- 避免重叠区间：同一日期建议只命中一个政策段。
- 修改 `policy_default` 时只改 `description` 即可；具体费用应放到 `policyTimeline`。
- 修改后建议至少验证：
  - 一个低客单（不触发比例税）
  - 一个高客单（触发比例税）
  - 到件 vs IOSS 两种税务模式
