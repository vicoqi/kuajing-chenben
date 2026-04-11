# 跨境卖家价格核算器

一个主要服务**跨境卖家**的工具。
用于收集并计算跨境买卖中的各类成本消耗（商品、运费、关税、VAT、清关、支付与汇损等），并估算商品的**最终售卖价格**。
核心计算引擎由规则配置驱动，可随政策变化实时调整计算口径。

## 功能特性

- 面向跨境卖家，统一核算交易全链路成本并估算最终售价
- 面向欧盟场景，支持 EU 27 国 VAT 税率计算
- 支持按"政策日期"切换政策规则（`policyTimeline`）
- 支持多种关税模式：按政策 / 手动税率 / HS Code
- 支持税务模式：到件征税 / IOSS
- 支持清关渠道差异化费用（含"政策默认动态跟随"）
- 支持实时汇率失败时回退到本地兜底汇率
- 成本构成可视化：饼状图 + 比例条 + 明细列表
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
│   │   ├── page.tsx           # 计算器主页
│   │   ├── admin/             # 后台管理
│   │   │   ├── login/         # 登录页
│   │   │   ├── rules/         # 规则编辑器
│   │   │   └── history/       # 历史版本
│   │   └── api/               # API 路由
│   │       ├── rules/         # 规则 CRUD
│   │       ├── calculate/     # 计算接口
│   │       ├── rates/         # 汇率接口
│   │       └── admin/auth/    # 管理员认证
│   ├── components/
│   │   └── calculator/       # 计算器 UI 组件
│   ├── lib/
│   │   ├── calculator.ts     # 核心计算引擎
│   │   ├── rates.ts          # 汇率服务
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
- **规则编辑**：7 个 Tab 编辑国家、币种、支付渠道、税务/关税模式、清关渠道、HS 编码、政策时间线
- **历史版本**：查看所有版本，支持一键回滚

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

## 配置说明

- 规则配置通过后台管理页面在线编辑
- 配置字段详细文档：`docs/rules-json.md`
- 设计文档：`docs/superpowers/specs/2026-04-06-fullstack-refactor-design.md`
