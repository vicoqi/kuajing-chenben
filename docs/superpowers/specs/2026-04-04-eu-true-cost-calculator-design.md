# 设计文档：EU 终极到手价核算器

## 项目概述

一个移动端优先的单页 Web 计算器，针对欧盟 2026 年取消 150 欧元免税门槛新政，帮助用户一键计算包含所有隐性成本的真实到手价。

## 技术选型

- **前端**：Vanilla HTML/CSS/JS，无框架，无构建步骤
- **汇率 API**：ExchangeRate-API（免费 1,500 次/月）
- **部署**：本地运行（需 `python -m http.server` 或类似方式）
- **语言**：中文界面

## UI 布局

### 整体结构：Tab 切换 + 悬浮结果栏

页面分为两个 Tab：

**Tab 1 — 填写**
- 商品价值（必填，数字输入）
- 国际运费（选填，默认 0）
- 原币种（下拉：CNY, USD, JPY, GBP 等）
- 目的国家（下拉：EU 27 个成员国，自动匹配 VAT 税率）
- 支付渠道（下拉：全币种信用卡 / Wise / 数字银行 / 虚拟信用卡）

**悬浮结果栏**（始终可见）
- 当前到手总价（大字号）
- "查看明细 →" 按钮，点击切换到结果 Tab

**Tab 2 — 结果**
- 顶部：到手总价大字号显示 + 多币种换算（EUR, USD, CNY 等）
- 中部：彩色比例条（总览各成本占比）
- 下部：逐项明细列表（商品本金、运费、VAT、清关费、汇损）
- 底部：「复制明细」按钮，一键生成分享文案

### 视觉风格
- 类 Stripe 金融科技风：大面积留白、轻微阴影、关键数字高亮
- 移动端优先响应式设计，按钮大、适合单手操作
- 所有参数变动实时触发计算，无需点击"计算"按钮

## 文件结构

```
kuajing_chenben/
├── index.html          # 页面骨架，Tab 容器 + 悬浮结果栏
├── css/
│   └── style.css       # 全部样式，移动端优先
├── js/
│   ├── app.js          # 入口：初始化、事件绑定、Tab 切换、DOM 更新
│   ├── calculator.js   # 纯计算引擎：接收参数对象，返回结果对象
│   └── rates.js        # 汇率 API 调用、缓存、fallback 处理
└── data/
    └── config.js       # 静态配置：EU 27 国 VAT 税率、币种列表、支付渠道参数
```

## 模块设计

### `config.js` — 静态配置（纯数据，零依赖）

- EU 27 国列表及其标准 VAT 税率（硬编码，按年手动更新）
- 支持币种列表及 ISO 代码（CNY, USD, JPY, GBP, EUR 等）
- 支付渠道参数：名称、费率类型（百分比/固定）、费率值

EU 27 国 VAT 税率参考：
- 德国 19%，法国 20%，意大利 22%，西班牙 21%
- 匈牙利 27%（最高），卢森堡 17%（最低）
- 其余国家均在 17%-27% 之间

### `rates.js` — 汇率服务

职责：
- 页面加载时调用 ExchangeRate-API 获取 EUR 基准汇率
- 内存缓存汇率数据，避免重复请求
- API 失败时使用 config.js 中的 fallback 汇率
- 暴露 `convert(amount, from, to)` 方法

ExchangeRate-API 调用方式：
- Endpoint: `https://v6.exchangerate-api.com/v6/{API_KEY}/latest/EUR`
- 返回 EUR 对所有币种的汇率
- 免费版限 1,500 次/月，页面加载时请求一次即可

### `calculator.js` — 纯计算引擎（零副作用）

输入参数：
```javascript
{
  itemValue: number,       // 商品价值
  shipping: number,        // 国际运费
  currency: string,        // 原币种代码
  country: string,         // 目的国代码
  paymentMethod: string,   // 支付渠道标识
  rates: object            // 汇率表（来自 rates.js）
}
```

输出结果：
```javascript
{
  totalEUR: number,           // 总申报价值(EUR)
  duty: number,               // 关税(EUR)
  customsFee: number,         // 海关处理费(EUR)，固定 3
  vat: number,                // 增值税(EUR)
  paymentCost: number,        // 支付汇损成本(原始币种)
  totalInCurrency: number,    // 最终到手总价(原始币种)
  totalInEUR: number,         // 最终到手总价(EUR)
  breakdown: [                // 明细数组，用于渲染
    { label: '商品本金', amount: number, currency: string },
    { label: '国际运费', amount: number, currency: string },
    { label: '欧盟增值税 (xx%)', amount: number, currency: string },
    { label: '欧盟海关处理费', amount: number, currency: string },
    { label: '支付与汇损', amount: number, currency: string }
  ]
}
```

计算逻辑：
1. 总申报价值(EUR) = (商品价值 + 国际运费) × 原币种对EUR汇率
2. 关税 = 总申报价值 > 150 EUR ? 总申报价值 × 5% : 0
3. 海关处理费 = 3 EUR（固定）
4. 增值税 = (总申报价值 + 关税 + 3 EUR) × 目的国VAT税率
5. 支付总成本 = (总申报价值 + 关税 + 海关处理费 + 增值税) × 支付渠道费率
6. 到手总价(EUR) = 总申报价值 + 关税 + 海关处理费 + 增值税 + 支付成本(EUR)
7. 到手总价(原币种) = 到手总价(EUR) × EUR对原币种汇率

### `app.js` — 应用入口与胶水层

职责：
- 页面初始化：加载汇率 → 填充下拉框 → 绑定事件监听
- 事件驱动：任何输入变化 → 收集表单参数 → 调用 calculator → 更新 DOM
- Tab 切换逻辑
- 悬浮结果栏实时更新
- 复制分享功能：生成格式化文本到剪贴板

## 支付渠道参数

| 渠道 | 费用模型 | 费率 |
|------|---------|------|
| 全币种信用卡 | 百分比 | 1.5% 货币转换费 |
| Wise | 百分比 + 固定 | ~0.4% 点差 |
| 数字银行（ZA Bank） | 百分比 | ~0.5% 汇差 |
| 虚拟信用卡 | 百分比 | ~1.0% 充值损耗 |

## 多币种展示

结果页同时展示到手总价在多个币种中的金额：
- 用户选择的原始币种（主显示，大字号）
- EUR（欧盟核心货币）
- 可选：USD、CNY 等用户常用币种

汇率来源与计算使用同一份 rates.js 数据，确保一致性。

## 复制分享功能

点击「复制明细」按钮后，生成如下格式文本到剪贴板：

```
欧盟海淘到手价核算
─────────────
商品本金：¥2,000.00
国际运费：¥150.00
欧盟增值税 (19%)：¥387.36
欧盟海关处理费：¥24.00
支付与汇损成本：¥286.00
─────────────
到手总价：¥2,847.36 (≈ €356.80)

由 EU 终极到手价核算器 生成
```

## 错误处理

- **汇率 API 失败**：使用 config.js 中的 fallback 汇率，页面顶部显示「汇率数据非实时」提示
- **输入非法值**：实时校验，非数字输入时显示红色边框提示
- **网络离线**：使用缓存或 fallback 汇率，显示离线提示

## 不在 MVP 范围内

- HS Code 精准关税查询
- Affiliate 推广链接
- 后端服务 / 数据库
- 用户账户系统
- 多语言切换（仅中文）
- Service Worker / PWA
