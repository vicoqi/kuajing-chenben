# 规则生产系统架构设计

## 目标

把当前项目从“规则编辑系统”推进到“规则生产系统”。

核心变化不是让人工更方便地改表单，而是建立一条稳定的数据生产链路：

- 数据采集
- 原始入库
- 标准化转换
- 规则校验
- 草稿发布
- 生效下发

当前项目的前端计算架构不变：

- 前端继续本地计算
- 后端继续下发当前生效规则

变化点在于：`rules.json` 或数据库里的 `RuleConfig` 不再主要靠人工编辑生成，而主要由采集和转换流程生成。

## 核心结论

这个项目下一阶段的核心不应该是“后台编辑器再做强一点”，而应该是：

- 建立规则来源追踪
- 建立规则版本草稿流
- 建立发布前校验
- 建立稳定的规则生成与下发边界

后台编辑器仍然有用，但角色应降级为：

- 紧急修正
- 人工审阅
- 发布确认

而不是主生产路径。

## 一、系统分层

### 1. 数据源层

负责定义和接入规则来源。

典型来源：

- VAT 税率来源
- HS 关税来源
- 清关费用来源
- 支付费率来源
- 汇率来源
- 政策原文或公告来源

这一层的目标不是直接产出前端可用规则，而是保留：

- 来源类型
- 来源地址
- 抓取时间
- 原始内容
- 结构化提取结果

### 2. 原始数据层

负责保存采集到的原始数据快照。

这一层要解决的是可追溯性，而不是可计算性。

建议每条原始数据都能回答：

- 这条数据来自哪里
- 是什么时候抓到的
- 当时的原文是什么
- 是否成功解析

### 3. 标准化层

负责把不同来源的数据转换成项目内部统一规则结构。

输出目标是当前前端可消费的规则对象，例如：

- `countries`
- `productTaxCategories`
- `paymentMethods`
- `clearanceProviders`
- `policyTimeline`
- `hsDutyRules`
- `fallbackRates`

这一层是整个系统的关键边界：

- 上游是来源异构数据
- 下游是前端稳定规则结构

### 4. 校验层

负责判断“这份规则草稿是否可发布”。

需要覆盖三类问题：

- 结构错误
- 业务错误
- 异常变更

结构错误示例：

- 缺少必填字段
- 日期格式非法
- 数值为负

业务错误示例：

- 国家代码重复
- 商品税类被引用但不存在
- HS 规则区间冲突
- 政策时间线重叠

异常变更示例：

- 某国 VAT 从 19% 变成 40%
- 大批支付费率同时变化
- HS 税率版本大量清空

### 5. 草稿与发布层

负责让规则生成和线上生效分离。

建议至少有两类状态：

- `draft`
- `active`

推荐流程：

1. 采集任务生成一份新草稿
2. 系统执行标准化和校验
3. 输出差异摘要
4. 人工确认后发布
5. 发布后成为新的 `active`

### 6. 下发层

负责把当前生效规则提供给前端。

这一层继续保持简单：

- 返回 `active` 规则
- 返回版本号
- 返回更新时间
- 返回规则来源摘要或发布说明

## 二、推荐数据流

建议主链路如下：

1. 定时任务或手动任务触发采集
2. 抓取外部页面、接口或文档
3. 保存原始快照
4. 执行解析和标准化
5. 生成候选规则草稿
6. 跑结构校验和业务校验
7. 生成与当前生效规则的 diff
8. 审阅通过后发布为 active
9. 前端继续从 `/api/rules` 获取当前 active 版本

## 三、当前已接通的自动采集路径

当前仓库里已经真正跑通的自动采集 source 有两类：

- `ECB 汇率 API`
  - `fetchMode=json_api`
  - `parserKind=ecb_exchange_rates_sdmx_json_v1`
  - 输出到 `fallbackRates`
- `EU VAT 官方页面`
  - `fetchMode=html`
  - `parserKind=country_vat_rates_html_table_v1`
  - 输出到 `countries[].vat` 和 `countries[].vatRule.defaultVat`
- `德国 BMF 官方页面`
  - `fetchMode=html`
  - `parserKind=country_vat_rates_de_bmf_html_v1`
  - 输出到 `countries[].vat` 和 `countries[].vatRule.defaultVat`
  - 直接使用更通用的德国官方税务说明页，不再依赖车辆场景页面
- `法国 Economy 官方页面`
  - `fetchMode=html`
  - `parserKind=country_vat_rates_fr_economie_html_v1`
  - 输出到 `countries[].vat` 和 `countries[].vatRule.defaultVat`
  - 适合用成员国官方页面覆盖欧盟总入口的国家级数据
- `西班牙官方企业税务页面`
  - `fetchMode=html`
  - `parserKind=country_vat_rates_es_administracion_html_v1`
  - 输出到 `countries[].vat` 和 `countries[].vatRule.defaultVat`
  - 适合用成员国官方页面覆盖欧盟总入口的国家级数据
- `荷兰 Government.nl 官方页面`
  - `fetchMode=html`
  - `parserKind=country_vat_rates_nl_government_html_v1`
  - 输出到 `countries[].vat` 和 `countries[].vatRule.defaultVat`
  - 适合用成员国官方页面覆盖欧盟总入口的国家级数据
- `波兰 podatki.gov.pl 官方页面`
  - `fetchMode=html`
  - `parserKind=country_vat_rates_pl_podatki_html_v1`
  - 输出到 `countries[].vat` 和 `countries[].vatRule.defaultVat`
  - 适合用成员国官方页面覆盖欧盟总入口的国家级数据
- `意大利 Agenzia Entrate 官方页面`
  - `fetchMode=html`
  - `parserKind=country_vat_rates_it_agenzia_html_v1`
  - 输出到 `countries[].vat` 和 `countries[].vatRule.defaultVat`
  - 当前来源能稳定提取 `22%`，但不是最理想的通用 VAT 总览页，后续可替换为更优来源
- `比利时 Belgium.be 官方页面`
  - `fetchMode=html`
  - `parserKind=country_vat_rates_be_belgium_html_v1`
  - 输出到 `countries[].vat` 和 `countries[].vatRule.defaultVat`
  - 页面句式简洁，适合 MVP 阶段直接采集标准 VAT
- `奥地利 USP 官方页面`
  - `fetchMode=html`
  - `parserKind=country_vat_rates_at_usp_html_v1`
  - 输出到 `countries[].vat` 和 `countries[].vatRule.defaultVat`
  - 页面直接给出 `20 Prozent`，适合当前 parser 模式
- `PayPal 官方定价页`
  - `fetchMode=html`
  - `parserKind=payment_method_rates_paypal_pricing_html_v1`
  - 输出到 `paymentMethods[]`，并通过 `providerKey` 合并到运行时支付渠道
- `Stripe 官方定价页`
  - `fetchMode=html`
  - `parserKind=payment_method_rates_stripe_pricing_html_v1`
  - 输出到 `paymentMethods[]`，并更新 `stripe_cards` 运行时渠道

这两条链路都已经能走完：

- `SourceRegistry`
- `fetch`
- `parse`
- `collector`
- `RuleDraft`

支付费率 collector 目前也已具备，但是否能自动采集，取决于具体 provider 是否提供稳定 API 或可抓取页面。

当前 source 定义建议收敛为：

- 代码中的 source manifests
- `sync-source-registries` 同步到数据库
- 调度任务运行前自动同步

也就是说，数据库里的 `SourceRegistry` 更像运行态缓存，而不是主维护源。

在运行顺序上，建议：

- 通用来源先跑
- 国家级 / 更具体来源后跑

当前批量运行已经按 `createdAt asc` 执行，目的是让后创建的、更具体的 source 可以覆盖前面的通用规则。

## 四、建议的最小领域模型

### 1. SourceSnapshot

表示一次原始采集结果。

建议字段：

- `id`
- `sourceType`
- `sourceKey`
- `sourceUrl`
- `fetchedAt`
- `status`
- `rawContent`
- `parsedContent`
- `parseError`

### 2. RuleDraft

表示一次规则草稿生成结果。

建议字段：

- `id`
- `version`
- `status`
- `content`
- `createdAt`
- `updatedAt`
- `generatedFromSnapshotIds`
- `validationSummary`
- `diffSummary`

### 3. RulePublishLog

表示一次发布动作。

建议字段：

- `id`
- `draftId`
- `publishedVersion`
- `publishedAt`
- `operator`
- `notes`

## 五、和当前项目的关系

当前项目里已经有一个 `RuleConfig` 模型，适合继续承担“前端消费的当前规则版本”。

但如果要走规则生产系统路线，建议角色拆分：

- `RuleConfig`
  - 面向运行时
  - 保存当前可下发规则
- `SourceSnapshot`
  - 面向采集
  - 保存原始来源数据
- `RuleDraft`
  - 面向转换与审核
  - 保存待发布草稿
- `RulePublishLog`
  - 面向审计
  - 记录是谁在什么时候发布了哪版规则

## 五、为什么不能只靠人工编辑

如果政策持续变化，纯人工编辑会遇到几个问题：

- 更新成本高
- 可追溯性差
- 差异不容易检查
- 容易线上直接改坏
- 很难建立稳定版本流

后台编辑器适合处理局部修正，但不适合承担主数据生产链路。

## 六、建议的落地顺序

### Phase 1：先把数据流设计出来

目标：

- 明确采集来源
- 明确草稿与发布边界
- 明确运行时规则和原始来源的分工

产出：

- 数据模型草案
- 采集到发布的流程图
- 规则状态定义

### Phase 2：先做最小生产链路

目标：

- 不求全自动，先打通“导入一份原始数据 → 生成草稿 → 校验 → 发布”

产出：

- 原始快照表
- 草稿表
- 发布接口
- 基础 diff

### Phase 3：再接自动采集

目标：

- 把手动导入逐步替换成脚本或定时任务

产出：

- 采集脚本
- 标准化转换脚本
- 定时任务

## 七、当前最值得先做的不是抓取，而是边界

下一步不建议直接写一堆 crawler。

更合理的顺序是：

1. 先定 schema
2. 再定 pipeline
3. 再定 publish flow
4. 最后接入具体数据源

原因很简单：

- 没有统一 schema，采回来的东西很快变成垃圾堆
- 没有草稿和发布流，采集结果不适合直接上线
- 没有校验层，自动化只会更快地产生坏数据

## 八、下一步建议

下一步应该直接进入：

- 规则生产系统实现清单

重点拆成三块：

- schema
- pipeline
- publish flow
