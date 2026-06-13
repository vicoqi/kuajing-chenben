# 跨境卖家价格核算器

一个主要服务**跨境卖家**的工具。
用于收集并计算跨境买卖中的各类成本消耗（商品、运费、关税、VAT、清关、支付与汇损等），并估算商品的**最终售卖价格**。
核心计算引擎由规则配置驱动，可随政策变化实时调整计算口径。

## 功能特性

### 核心成本核算
- 面向跨境卖家，统一核算交易全链路成本并估算最终售价
- 面向欧盟场景，支持 EU 27 国 VAT 税率计算
- 支持按"政策日期"切换政策规则（`policyTimeline`）
- 支持多种关税模式：按政策 / 手动税率 / HS Code
- 支持税务模式：到件征税 / IOSS
- 支持清关渠道差异化费用（含"政策默认动态跟随"）
- 支持实时汇率失败时回退到本地兜底汇率
- 成本构成可视化：饼状图 + 比例条 + 明细列表

### 利润与定价工具
- **利润测算**：输入售价，实时计算利润额与利润率
- **定价建议**：输入目标利润率，反推建议售价
- **多场景对比**：对比不同国家、收款方式或税务模式的成本差异，标记最低/最高成本方案

### 工程与体验
- 内置频率限制（API 速率限制）
- 响应式设计，支持手机端使用

## 技术栈

| 层面 | 技术 |
|------|------|
| 框架 | Next.js 16 (App Router) |
| 语言 | TypeScript |
| ORM | Prisma v6 |
| 数据库 | SQLite |
| 样式 | Tailwind CSS v4 |
| 前端组件 | React |

## 项目结构

```
├── prisma/
│   ├── schema.prisma          # 数据模型
│   ├── seed.ts                # 初始数据导入
│   └── dev.db                 # SQLite 数据库
├── src/
│   ├── app/
│   │   ├── layout.tsx         # 全局布局
│   │   ├── page.tsx           # 计算器主页（3-tab：填写 / 结果 / 利润）
│   │   ├── admin/             # 后台管理
│   │   │   ├── login/         # 登录页
│   │   │   ├── rules/         # 规则编辑器
│   │   │   └── history/       # 历史版本
│   │   └── api/               # API 路由
│   │       ├── rules/         # 规则 CRUD
│   │       ├── calculate/     # 计算接口（含频率限制）
│   │       ├── rates/         # 汇率接口（含 TTL 缓存）
│   │       └── admin/auth/    # 管理员认证
│   ├── components/
│   │   └── calculator/       # 计算器 UI 组件
│   ├── lib/
│   │   ├── calculator.ts     # 核心计算引擎（纯函数）
│   │   ├── profit.ts         # 利润测算 & 定价建议
│   │   ├── rates.ts          # 汇率服务（带缓存与失败降级）
│   │   ├── rate-limit.ts     # 内存滑动窗口频率限制
│   │   ├── format.ts         # 格式化工具（金额、百分比、日期）
│   │   └── prisma.ts         # Prisma 客户端
│   └── types/
│       └── index.ts          # TypeScript 类型定义
├── __tests__/                 # 单元测试
└── data/
    └── rules.json            # 原始规则数据（种子来源）
```

## 快速启动

### 安装依赖

```bash
npm install
```

### 配置环境变量

```bash
cp .env.example .env
```

根据实际情况修改 `.env` 中的配置：

| 变量 | 说明 | 默认值 |
|------|------|--------|
| `DATABASE_URL` | SQLite 数据库路径 | `file:./prisma/dev.db` |
| `DEV_ORIGINS` | 局域网开发 IP（逗号分隔） | 空 |
| `ADMIN_PASSWORD` | 后台管理密码 | `admin123` |
| `RULE_PRODUCTION_SCHEDULER_TOKEN` | 外部调度器调用批量采集 API 的 token | 空 |
| `CRON_SECRET` | Vercel Cron 自动注入的 Bearer token | 空 |
| `RULE_PRODUCTION_LOG_FILE` | 规则采集运行日志文件路径 | `./logs/rule-production.log` |

### 初始化数据库

```bash
npx prisma migrate dev
npx prisma db seed
```

### 启动开发服务器

```bash
npm run dev
```

访问 `http://localhost:3000`

### 局域网访问

1. 在 `.env` 中设置 `DEV_ORIGINS` 为你的局域网 IP：

```
DEV_ORIGINS="192.168.1.112"
```

2. 启动时绑定所有网卡：

```bash
npm run dev -- -H 0.0.0.0
```

3. 局域网设备访问 `http://<你的IP>:3000`

## 后台管理

访问 `http://localhost:3000/admin/login`

后台功能：
- **仪表盘**：当前配置概览
- **规则生产**：Source Registry、批量运行、导入和草稿发布
- **规则编辑**：7 个 Tab 编辑国家、币种、支付渠道、税务/关税模式、清关渠道、HS 编码、政策时间线
- **历史版本**：查看所有版本，支持一键回滚

当前已接通的自动采集 source：
- **ECB 汇率 API**：自动更新 `fallbackRates`
- **EU VAT 官方页面**：自动抓取标准 VAT 并生成 `RuleDraft`
- **德国 BMF 官方页面**：自动抓取德国标准 VAT，并覆盖 `DE` 国家规则
- **法国 Economy 官方页面**：自动抓取法国标准 VAT，并覆盖 `FR` 国家规则
  当前已切到 `impots.gouv.fr` 的可抓来源
- **西班牙官方企业税务页面**：自动抓取西班牙标准 VAT，并覆盖 `ES` 国家规则
- **荷兰 Government.nl 官方页面**：自动抓取荷兰标准 VAT，并覆盖 `NL` 国家规则
- **波兰 podatki.gov.pl 官方页面**：自动抓取波兰标准 VAT，并覆盖 `PL` 国家规则
- **意大利 Agenzia Entrate 官方页面**：自动抓取意大利标准 VAT，并覆盖 `IT` 国家规则
- **比利时 Belgium.be 官方页面**：自动抓取比利时标准 VAT，并覆盖 `BE` 国家规则
- **奥地利 USP 官方页面**：自动抓取奥地利标准 VAT，并覆盖 `AT` 国家规则
- **PayPal 官方定价页**：自动抓取 `Expanded Checkout` 卡支付费率，并按 `providerKey` 更新支付渠道
- **Stripe 官方定价页**：自动抓取标准卡支付费率，并更新 `stripe_cards` 渠道
- 当前 MVP 自动采集只保留语义稳定的支付费率 source，不再默认接入 Wise Quote 场景报价

当前 `SourceRegistry` 更适合视为：

- 代码里 source manifests 的运行态镜像
- 调度与抓取状态面板

而不是主要的人工维护入口。

后台里保留的原始 JSON 导入入口主要用于：

- 调试
- 回放
- 故障兜底

## 测试

```bash
npx jest
```

## 部署

```bash
npm run build
npm start
```

推荐使用 Nginx 反向代理，配合 PM2 或 systemd 守护进程。

### 规则采集调度

本项目支持通过 API 或脚本批量运行全部启用的 `SourceRegistry`：

```bash
npm run rule-production:sync-sources
npm run rule-production:run-all
npm run rule-production:probe-all
npm run rule-production:upgrade-payment-structure
```

其中：

- `rule-production:run-all` 会真实抓取 source；只有规则内容发生变化时才生成新的 `RuleDraft`
- `rule-production:probe-all` 会真实抓取和解析 source，但不会写入 `SourceSnapshot` / `RuleDraft`
- `rule-production:upgrade-payment-structure` 会把当前 active `RuleConfig` 的支付渠道结构升级到最新模板，补齐 `providerKey` 和缺失渠道
- `run-scheduled` 会额外遵守各 source 的最小采集间隔，不会每次 cron 都全量抓取

也支持受保护的调度 API：

- `GET /api/rule-production/sources/run-scheduled`
- `POST /api/rule-production/sources/run-scheduled`
- `POST /api/rule-production/sources/probe-all`

详细接入方式见：

- [docs/rule-production-scheduler.md](/Users/chip/Documents/claude_code_project/kuajing_chenben/docs/rule-production-scheduler.md:1)

运行日志默认会追加到：

- `./logs/rule-production.log`

格式为一行一条 JSON，便于 `tail -f` 或后续脚本分析。

如果部署在 Vercel，仓库已包含 [vercel.json](/Users/chip/Documents/claude_code_project/kuajing_chenben/vercel.json:1) 的 cron 配置。

## 配置说明

- 规则配置通过后台管理页面在线编辑
- 配置字段详细文档：`docs/rules-json.md`
- 设计文档：`docs/superpowers/specs/2026-04-06-fullstack-refactor-design.md`
