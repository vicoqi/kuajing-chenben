# 跨境卖家价格核算器 - 全栈重构设计文档

**日期**: 2026-04-06
**状态**: 已确认

## 背景

当前项目是纯前端静态项目（HTML + CSS + JS），规则配置通过 `data/rules.json` 硬编码。需要：
1. 增加后台管理，方便在线编辑业务规则
2. 响应式设计，手机端良好体验
3. 未来接入爬虫/数据接口获取最新政策

## 技术选型

| 层面 | 技术 | 理由 |
|------|------|------|
| 框架 | Next.js (App Router) | 前后端一体，API Routes 做后端 |
| 语言 | TypeScript | 类型安全 |
| ORM | Prisma | 类型安全的数据库操作 |
| 数据库 | SQLite | 轻量、零配置、当前数据量小 |
| 样式 | Tailwind CSS | 响应式、快速开发 |
| 前端组件 | React | 组件化、响应式 |

## 架构

```
┌─────────────────────────────────────────────┐
│                 Next.js App                  │
│  ┌──────────────┐  ┌─────────────────────┐  │
│  │  用户端页面     │  │   后台管理页面       │  │
│  │  / (计算器)    │  │   /admin/*          │  │
│  └──────┬───────┘  └──────────┬───────────┘  │
│         │                     │              │
│  ┌──────┴─────────────────────┴───────────┐  │
│  │         Next.js API Routes             │  │
│  │  /api/calculate  /api/rules (CRUD)     │  │
│  └──────────────────┬────────────────────┘  │
│                     │                        │
│  ┌──────────────────┴────────────────────┐  │
│  │     数据层 (Prisma + SQLite)           │  │
│  │  RuleConfig (JSON 格式存储)            │  │
│  └───────────────────────────────────────┘  │
└─────────────────────────────────────────────┘
```

## 项目结构

```
kuajing_chenben/
├── prisma/
│   ├── schema.prisma          # 数据模型
│   └── seed.ts                # 初始数据（从现有 rules.json 导入）
├── src/
│   ├── app/
│   │   ├── layout.tsx         # 全局布局
│   │   ├── page.tsx           # 计算器主页
│   │   ├── admin/
│   │   │   ├── layout.tsx     # 后台布局
│   │   │   ├── page.tsx       # 仪表盘
│   │   │   ├── rules/page.tsx # 规则编辑
│   │   │   └── history/page.tsx # 历史版本
│   │   └── api/
│   │       ├── calculate/route.ts  # 计算接口
│   │       ├── rates/route.ts      # 汇率接口
│   │       └── rules/route.ts      # 规则 CRUD
│   ├── components/
│   │   ├── calculator/        # 计算器组件
│   │   │   ├── InputForm.tsx
│   │   │   ├── ResultPanel.tsx
│   │   │   ├── PieChart.tsx
│   │   │   ├── ProportionBar.tsx
│   │   │   ├── BreakdownList.tsx
│   │   │   └── FloatingCard.tsx
│   │   └── admin/             # 后台组件
│   │       ├── RulesEditor.tsx
│   │       └── ...
│   ├── lib/
│   │   ├── calculator.ts      # 核心计算逻辑（从 calculator.js 移植）
│   │   ├── prisma.ts          # Prisma 客户端单例
│   │   └── rates.ts           # 汇率服务（从 rates.js 移植）
│   └── types/                 # TypeScript 类型定义
├── public/                    # 静态资源
├── package.json
├── tsconfig.json
└── next.config.js
```

## 数据模型

采用单表 + JSON 存储，与现有 rules.json 结构一致：

```prisma
model RuleConfig {
  id        String   @id @default(cuid())
  version   String   @unique    // "2026-01-01"
  isActive  Boolean  @default(true)
  content   Json                // 完整的 rules.json 内容
  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt
}
```

`content` 字段 JSON 结构与现有 `data/rules.json` 完全一致：
- `countries[]` - 国家列表 + VAT 税率
- `currencies[]` - 币种列表
- `paymentMethods[]` - 支付渠道 + 费率
- `taxModes[]` - 税务模式选项
- `dutyModes[]` - 关税模式选项
- `clearanceProviders[]` - 清关渠道 + 费用
- `hsDutyRates{}` - HS 编码税率映射
- `policyTimeline[]` - 政策时间线 + 参数
- `fallbackRates{}` - 兜底汇率

## 后台管理

### 路由

| 路由 | 功能 |
|------|------|
| `/admin` | 仪表盘，当前配置概览 |
| `/admin/rules` | 规则编辑，分区编辑 JSON 各字段 |
| `/admin/history` | 历史版本，查看/回滚 |

### 规则编辑页面

采用分区 Tab 编辑：

1. **国家管理** - 增删改 EU 国家 + VAT 税率
2. **币种管理** - 币种列表 + 兜底汇率
3. **支付渠道** - 支付方式 + 费率
4. **税务/关税模式** - 模式选项配置
5. **清关渠道** - 渠道 + 费用
6. **HS 编码税率** - 编码前缀 + 对应税率
7. **政策时间线** - 政策起止日期 + 各项参数

每个区域是 JSON 对应字段的表单编辑器，保存时整体提交。

### 访问控制

简单密码保护，暂不做完整用户系统。

## 前端计算器

### 组件拆分

| 组件 | 职责 |
|------|------|
| `InputForm` | 商品价值、运费、国家、政策日期等输入 |
| `FloatingCard` | 底部浮动价格卡片 |
| `ResultPanel` | 结果页总价 + 币种切换 |
| `PieChart` | SVG 饼状图 |
| `ProportionBar` | 成本构成比例条 |
| `BreakdownList` | 各项明细列表 |

### 状态管理

React `useState` + `useCallback`，无需 Redux。计算逻辑为纯函数。

### 样式

Tailwind CSS 复刻现有 Apple 风格：
- 背景 `bg-[#f5f5f7]`
- 卡片 `bg-white rounded-2xl shadow-sm`
- 输入框 `bg-[#f5f5f7] rounded-xl focus:ring-2 focus:ring-blue-500`
- 按钮 `bg-[#007aff] text-white rounded-full`

## API 设计

### 计算接口

```
POST /api/calculate
Body: { itemValue, shipping, currency, country, paymentMethod, taxMode, dutyMode, ... }
Response: { totalEUR, breakdown[], dutyRate, ... }
```

### 规则接口

```
GET    /api/rules          → 获取当前活跃配置
GET    /api/rules/history  → 获取所有版本列表
GET    /api/rules/:id      → 获取指定版本
PUT    /api/rules          → 更新当前配置（创建新版本）
POST   /api/rules/:id/rollback → 回滚到指定版本
```

### 汇率接口

```
GET /api/rates → 获取实时汇率（内部调用外部 API + fallback）
```

## 数据迁移

1. `prisma/seed.ts` 读取现有 `data/rules.json`，插入为第一条 `RuleConfig` 记录
2. 计算逻辑直接移植，不改变任何计算规则

## 部署

- 自有服务器 / VPS
- Node.js 运行 Next.js
- 反向代理（Nginx）
- SQLite 文件存储在服务器上

## 未来扩展

- **爬虫模块**：独立 Node.js 脚本，抓取政策变更后调用 API 更新规则
- **通知机制**：规则变更后邮件/Webhook 通知（暂不实现）
- **多用户**：当前简单密码保护，未来可扩展为完整用户系统
