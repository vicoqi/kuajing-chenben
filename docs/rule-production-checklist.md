# 规则生产系统实现清单

## 目标

把“规则生产系统”拆成可以直接进入代码实现的任务清单。

## 一、Schema

### 目标

把运行时规则、原始来源、草稿、发布记录从概念上拆清楚。

### 建议模型

1. `SourceSnapshot`
   - `id`
   - `sourceType`
   - `sourceKey`
   - `sourceUrl`
   - `fetchedAt`
   - `status`
   - `rawContent`
   - `parsedContent`
   - `parseError`

2. `RuleDraft`
   - `id`
   - `version`
   - `status`
   - `content`
   - `createdAt`
   - `updatedAt`
   - `validationSummary`
   - `diffSummary`
   - `generatedFromSnapshotIds`

3. `RulePublishLog`
   - `id`
   - `draftId`
   - `publishedVersion`
   - `publishedAt`
   - `operator`
   - `notes`

4. `RuleConfig`
   - 保留现有角色
   - 作为当前 active 运行时规则

### 建议代码落点

- `prisma/schema.prisma`
- `src/types/index.ts`
- `src/lib/prisma.ts`

### 最小任务

1. 新增 `SourceSnapshot`
2. 新增 `RuleDraft`
3. 新增 `RulePublishLog`
4. 保留 `RuleConfig` 作为 runtime active

## 二、Pipeline

### 目标

把规则生产从“人工编辑 JSON”改成“输入原始数据，输出规则草稿”。

### 推荐阶段

1. `ingest`
   - 接收原始数据
   - 保存 `SourceSnapshot`

2. `normalize`
   - 将原始来源转为统一规则片段

3. `merge`
   - 将多个来源合并成一份完整规则草稿

4. `validate`
   - 跑结构和业务校验

5. `diff`
   - 对比当前 active 规则

### 建议代码模块

- `src/lib/rule-production/ingest.ts`
- `src/lib/rule-production/normalize.ts`
- `src/lib/rule-production/merge.ts`
- `src/lib/rule-production/validate.ts`
- `src/lib/rule-production/diff.ts`

### 最小任务

1. 实现“从一份 JSON 原始数据创建 SourceSnapshot”
2. 实现“从 SourceSnapshot 生成 RuleDraft”
3. 复用现有规则校验逻辑
4. 生成草稿与 active 的差异摘要

## 三、Publish Flow

### 目标

让规则草稿和线上生效规则分离。

### 推荐状态

- `draft`
- `validated`
- `published`
- `archived`

### 推荐流程

1. 采集或导入生成 `SourceSnapshot`
2. 生成 `RuleDraft`
3. 校验通过后标记为 `validated`
4. 人工审核后发布
5. 发布动作写入 `RulePublishLog`
6. 将发布内容同步写入 `RuleConfig`

### 建议接口

1. `POST /api/rule-production/snapshots`
   - 创建原始快照

2. `POST /api/rule-production/drafts`
   - 从快照生成草稿

3. `GET /api/rule-production/drafts/:id`
   - 查看草稿详情

4. `POST /api/rule-production/drafts/:id/validate`
   - 手动触发校验

5. `POST /api/rule-production/drafts/:id/publish`
   - 发布草稿

### 最小任务

1. 先做草稿生成接口
2. 再做草稿发布接口
3. 发布时同步写入 `RuleConfig`
4. 记录 `RulePublishLog`

## 四、第一轮最小实现建议

不要一开始就做全自动采集。

第一轮建议只做：

1. 新增 `RuleDraft` / `RulePublishLog` / `SourceSnapshot`
2. 支持“导入原始 JSON -> 生成草稿”
3. 支持“草稿校验 -> 发布为 active”
4. 前端仍然只读取 active `RuleConfig`

这是最小但完整的规则生产闭环。

## 五、推荐实施顺序

1. 先改 Prisma schema
2. 再补后端草稿与发布 API
3. 再补最小的导入入口
4. 最后再考虑自动采集任务

## 六、当前不建议先做的

- 复杂抓虫调度
- 多来源并发合并策略优化
- 复杂审批流
- 花哨后台页面

## 七、直接进入代码时的起手顺序

如果下一步开始写代码，建议按下面顺序：

1. `prisma/schema.prisma`
   - 新增 `SourceSnapshot` / `RuleDraft` / `RulePublishLog`

2. `src/lib/rules-validation.ts`
   - 复用现有规则校验作为 draft 校验器

3. `src/app/api/rule-production/drafts/route.ts`
   - 创建草稿

4. `src/app/api/rule-production/drafts/[id]/publish/route.ts`
   - 发布草稿

5. `src/app/admin`
   - 最后再补最小后台入口
