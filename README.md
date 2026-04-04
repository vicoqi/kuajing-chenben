# 跨境卖家价格核算器

一个主要服务**跨境卖家**的工具。  
用于收集并计算跨境买卖中的各类成本消耗（商品、运费、关税、VAT、清关、支付与汇损等），并估算商品的**最终售卖价格**。
核心计算引擎由规则配置驱动，可随政策变化实时调整计算口径。

## 这个项目做什么

- 面向跨境卖家，统一核算交易全链路成本并估算最终售价
- 面向欧盟场景，支持 EU 国家 VAT 税率计算
- 支持按“政策日期”切换政策规则（`policyTimeline`）
- 支持多种关税模式：按政策 / 手动税率 / HS Code
- 支持税务模式：到件征税 / IOSS
- 支持清关渠道差异化费用（含“政策默认动态跟随”）
- 支持实时汇率失败时回退到本地兜底汇率

## 技术实现

- 纯前端静态项目（HTML + CSS + JavaScript）
- 规则配置文件：`data/rules.json`
- 计算核心：`js/calculator.js`
- 页面交互：`js/app.js`

## 快速启动

在项目根目录运行：

```bash
python3 -m http.server 8000
```

然后访问：

- 页面：`http://localhost:8000`
- 测试页：`http://localhost:8000/tests/test.html`

## 配置说明

- 主配置：`data/rules.json`
- 配置字段详细文档：`docs/rules-json.md`

> 修改政策规则、清关渠道、HS 税率等，优先改 `data/rules.json`。
