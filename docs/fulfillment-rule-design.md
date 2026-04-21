# 订单履约成本规则补强设计草案

## 目标

在不改变“前端本地计算、后端下发规则”架构的前提下，补齐当前订单履约成本模型中的核心规则缺口，让规则可以覆盖更多真实卖家场景，而不必频繁改计算代码。

## 当前规则缺口

### 1. VAT 基数规则不完整

当前实现默认：

- 申报货值 = 商品价值 + 物流成本
- VAT 基数 = 申报货值 + 关税
- 到岸模式下 VAT 基数可配置是否包含清关费

当前缺失：

- 物流成本是否计入 VAT 基数的规则开关
- 其他履约费用是否参与 VAT 基数的规则定义
- 不同政策阶段下 VAT 基数构成差异

### 2. 税率规则不够商品化

当前实现：

- 国家维度只有一个标准 VAT 税率
- HS 税率是全局前缀映射

当前缺失：

- 商品类别维度的 VAT 规则
- 商品类别维度的关税规则版本化
- 同一 HS 在不同政策日期下税率变化的能力

### 3. 未命中配置时没有显式反馈

当前实现中，如果某些配置未命中，会静默回退默认值。

风险：

- 用户以为结果可靠，但实际已经偏离配置
- 后续规则变复杂后，默认值会掩盖错误

## 设计原则

- 规则优先，不在计算代码中硬编码更多业务分支
- 可逐步落地，先补字段，再补 UI，再补校验
- 对未命中配置尽量显式暴露，而不是悄悄 fallback
- 保持当前模型聚焦订单履约成本，不把营销成本和商品成本混进来

## 一、VAT 基数规则扩展

### 现状

当前 `PolicyTimeline` 只有：

- `vatBaseIncludesCustomsClearanceFee`

这不足以表达完整 VAT 口径。

### 建议新增字段

在 `PolicyTimeline` 中增加：

```ts
vatBaseIncludesShipping: boolean
vatBaseIncludesDuty: boolean
vatBaseIncludesOtherFulfillmentFee: boolean
```

### 建议默认值

```ts
vatBaseIncludesShipping: true
vatBaseIncludesDuty: true
vatBaseIncludesOtherFulfillmentFee: false
```

### 目标效果

未来 VAT 基数不再由代码写死，而由规则决定：

```text
VAT 基数 =
  商品价值
  + (是否包含物流成本 ? 物流成本 : 0)
  + (是否包含关税 ? 关税 : 0)
  + (是否包含清关费 ? 清关费 : 0)
  + (是否包含其他履约费用 ? 其他履约费用 : 0)
```

### 落地建议

第一步只补字段和默认值，不改后台编辑器复杂交互。
后台可先在“政策时间线”里直接编辑这几个布尔值。

## 二、商品类别税率层

### 现状

当前：

- `countries[].vat` 只有标准 VAT
- `hsDutyRates` 只有一张简单映射表

这只能支持“通用估算”，不能支持商品差异化。

### 建议新增概念：商品税类

增加一个轻量层，不直接引入完整商品管理：

```ts
interface ProductTaxCategory {
  id: string;
  name: string;
  description?: string;
  hsPrefixes?: string[];
}
```

规则中新增：

```ts
productTaxCategories: ProductTaxCategory[]
```

### VAT 类目规则

新增国家维度的类目 VAT 规则：

```ts
interface CountryVatRule {
  defaultVat: number;
  categoryRates?: Record<string, number>;
}
```

把 `Country` 从：

```ts
vat: number;
```

升级为：

```ts
vatRule: CountryVatRule;
```

说明：

- `defaultVat` 用于标准税率
- `categoryRates` 用于食品、图书、服饰等特殊税率

### 关税类目规则

将简单的 `hsDutyRates` 升级为带时间维度的规则：

```ts
interface HsDutyRule {
  effectiveFrom: string;
  effectiveTo?: string;
  rates: Record<string, number>;
}
```

规则中从：

```ts
hsDutyRates: Record<string, number>
```

升级为：

```ts
hsDutyRules: HsDutyRule[]
```

### 输入层建议

当前不要求用户输入完整商品库，只需要在订单输入里预留：

- `productTaxCategoryId` 可选
- `hsCode` 继续保留

优先级建议：

1. 如果用户选了商品税类，优先用商品税类映射 VAT
2. 如果用户填了 HS Code，关税继续按 HS 规则匹配
3. 如果都没命中，回退到国家默认 VAT 和政策默认关税

## 三、规则命中失败的显式反馈

### 现状

当前引擎中常见 fallback：

- 国家未命中 → VAT 回退 20%
- 支付渠道未命中 → 费率回退 1.5%
- 汇率未命中 → 回退 1

### 建议方向

不要直接中断计算，但要把“警告”返回给前端。

### 建议新增结果字段

```ts
interface CalculationWarning {
  code: string;
  message: string;
}
```

在 `CalculateResult` 中增加：

```ts
warnings: CalculationWarning[]
```

### 建议 warning code

- `country_not_found`
- `payment_method_not_found`
- `currency_rate_not_found`
- `hs_rate_not_found`
- `policy_not_matched`

### 前端使用方式

- 正常继续展示结果
- 在结果页顶部给出黄色提示
- 复制明细时附带 warning 摘要

## 四、推荐落地顺序

### Phase 1

- 给 `PolicyTimeline` 增加 VAT 基数开关
- 给 `CalculateResult` 增加 `warnings`
- 调整 fallback 行为，至少返回 warning

### Phase 2

- 增加 `productTaxCategories`
- 把 `Country.vat` 升级为 `vatRule`
- 先支持商品税类 VAT，不急着改 UI 太复杂

### Phase 3

- 把 `hsDutyRates` 升级为 `hsDutyRules`
- 支持随政策日期切换 HS 税率版本

## 五、对现有项目的最小改动建议

如果只做一轮最小有效升级，我建议只做这 3 件事：

1. 给 `PolicyTimeline` 增加 `vatBaseIncludesShipping`
2. 给 `CalculateResult` 增加 `warnings`
3. 当国家、支付渠道、HS 税率未命中时返回 warning，不再静默吞掉

这是当前 ROI 最高的一组规则补强，既不要求重做后台，也不会把模型一下拉得太复杂。
