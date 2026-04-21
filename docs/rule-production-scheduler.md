# 规则生产调度接入

## 目标

让 `SourceRegistry` 可以脱离后台按钮，按计划自动运行：

- 拉取已启用 source
- 仅在规则有变化时生成 `RuleDraft`
- 保持人工发布

## 当前可用入口

### 1. 受保护的调度 API

路径：

- `GET /api/rule-production/sources/run-scheduled`
- `POST /api/rule-production/sources/run-scheduled`

行为：

- 执行全部 `isEnabled=true` 且已到最小采集间隔的 `SourceRegistry`
- 返回批量运行摘要

认证：

- `Authorization: Bearer <token>`
- 或 `x-rule-production-token: <token>`

服务端会读取：

- `RULE_PRODUCTION_SCHEDULER_TOKEN`
- 如果未设置，再回退到 `CRON_SECRET`

### 2. 本地/服务器脚本

```bash
npm run rule-production:sync-sources
npm run rule-production:run-all
```

适合：

- 系统 cron
- PM2 / systemd timer
- GitHub Actions

如果本次运行存在失败 source，脚本会返回非 `0` 退出码。

当前 `rule-production:run-all` 会先同步代码里的 source manifests，再执行批量抓取。

当前 `run-scheduled` 会在批量抓取前读取各 source 的 `config.scheduler.minIntervalMinutes`：

- 未到期的 source 会直接记为 `skipped`
- 已到期的 source 才会真实 fetch / parse / collect
- 后台手动 `run-all` 不受这个间隔约束，仍然是强制全量运行

如果某个 source 本次抓取后与当前 active 规则完全一致：

- 会记录一次成功运行
- `SourceRegistry.lastRunStatus` 会记为 `skipped`
- 不会生成重复的 `RuleDraft`

## Vercel 接入

项目已包含 [vercel.json](/Users/chip/Documents/claude_code_project/kuajing_chenben/vercel.json:1)：

```json
{
  "$schema": "https://openapi.vercel.sh/vercel.json",
  "crons": [
    {
      "path": "/api/rule-production/sources/run-scheduled",
      "schedule": "0 2 * * *"
    }
  ]
}
```

说明：

- 每天 `02:00 UTC` 运行一次
- 路径必须以 `/` 开头
- Vercel Cron 只触发生产部署

如果在 Vercel 上部署，建议配置：

- `CRON_SECRET`

Vercel 会自动以 `Authorization: Bearer <CRON_SECRET>` 调用 cron endpoint。

## 非 Vercel 接入

如果使用外部 scheduler，可直接调用：

```bash
curl -X POST "https://your-domain/api/rule-production/sources/run-scheduled" \
  -H "Authorization: Bearer $RULE_PRODUCTION_SCHEDULER_TOKEN"
```

## 推荐生产配置

至少设置：

```bash
RULE_PRODUCTION_SCHEDULER_TOKEN=replace-with-random-token
```

如果使用 Vercel：

```bash
CRON_SECRET=replace-with-random-token
```

推荐做法：

- token 长度至少 16 位
- 不与管理员密码共用
- 定时任务只访问 `run-scheduled`

## 日志文件

规则采集运行会默认追加写入：

- `./logs/rule-production.log`

也可以通过环境变量覆盖：

```bash
RULE_PRODUCTION_LOG_FILE=./logs/rule-production.log
```

日志格式是 JSON Lines，一行一条，当前会记录：

- 单个 source 成功 / 失败
- 批量运行摘要

## 现阶段边界

当前调度只做：

- fetch
- parse
- collector
- draft

当前调度不做：

- 自动发布
- 告警推送
- 并发控制
- 重试策略

这些建议作为后续阶段再补。

## `auth_api` Source 示例

对于需要鉴权、且必须用 `POST` 请求的 provider source，可在 `SourceRegistry.config` 里填写：

```json
{
  "method": "POST",
  "headers": {
    "Authorization": "Bearer <token>"
  },
  "body": {
    "example": "payload"
  }
}
```

`auth_api` 仍然受支持：运行时会按 `method / headers / body` 发起请求，再把响应交给对应 parser。

当前 MVP 默认 manifests 不再启用基于场景报价的 `Wise Quote API` source，避免用单一 quote 覆盖通用支付费率。
