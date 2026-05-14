"use client";

import { useEffect, useState } from "react";

interface ActiveConfigEntry {
  id: string;
  version: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

interface RuleDraftEntry {
  id: string;
  version: string;
  status: string;
  validationSummary: string | null;
  isPublishable: boolean;
  diffSummary: string | null;
  reviewDiff: {
    hasChanges: boolean;
    summary: string;
    vatChanges: Array<{
      key: string;
      label: string;
      before: string;
      after: string;
      details?: string[];
    }>;
    paymentMethodChanges: Array<{
      key: string;
      label: string;
      before: string;
      after: string;
      details?: string[];
    }>;
    fallbackRateChanges: Array<{
      key: string;
      label: string;
      before: string;
      after: string;
      details?: string[];
    }>;
  };
  generatedFromSnapshotIds: string[];
  createdAt: string;
  updatedAt: string;
}

interface PublishLogEntry {
  id: string;
  draftId: string;
  draftVersion: string;
  publishedVersion: string;
  operator: string | null;
  notes: string | null;
  publishedAt: string;
  createdAt: string;
}

interface RuleProductionResponse {
  activeConfig: ActiveConfigEntry | null;
  sourceManifests: SourceManifestEntry[];
  sourceRegistries: SourceRegistryEntry[];
  drafts: RuleDraftEntry[];
  publishLogs: PublishLogEntry[];
}

interface SourceManifestEntry {
  key: string;
  name: string;
  sourceType: string;
  sourceUrl: string;
  collectorKind: string;
  fetchMode: string;
  parserKind: string;
  isEnabled: boolean;
  configSummary: {
    method: string;
    hasHeaders: boolean;
    hasBody: boolean;
  };
}

interface SourceRegistryEntry {
  id: string;
  key: string;
  name: string;
  sourceType: string;
  sourceUrl: string;
  collectorKind: string;
  fetchMode: string;
  parserKind: string;
  isEnabled: boolean;
  lastFetchedAt: string | null;
  lastRunStatus: string | null;
  lastError: string | null;
  createdAt: string;
  updatedAt: string;
}

function formatDateTime(value: string) {
  return new Date(value).toLocaleString("zh-CN");
}

function renderDiffGroup(
  title: string,
  items: Array<{
    key: string;
    label: string;
    before: string;
    after: string;
    details?: string[];
  }>
) {
  if (!items.length) {
    return null;
  }

  return (
    <div>
      <div className="text-[11px] font-medium text-fresh-secondary uppercase tracking-wide">
        {title}
      </div>
      <div className="mt-1 space-y-1">
        {items.slice(0, 4).map((item) => (
          <div key={item.key} className="text-xs text-fresh-secondary">
            <span className="text-fresh-text">{item.label}</span>: {item.before} -&gt; {item.after}
            {item.details?.length ? ` (${item.details.join("; ")})` : ""}
          </div>
        ))}
        {items.length > 4 && (
          <div className="text-[11px] text-fresh-secondary">还有 {items.length - 4} 项变化</div>
        )}
      </div>
    </div>
  );
}

export default function RuleProductionPage() {
  const [data, setData] = useState<RuleProductionResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [importing, setImporting] = useState(false);
  const [publishingId, setPublishingId] = useState<string | null>(null);
  const [runningSourceKey, setRunningSourceKey] = useState<string | null>(null);
  const [runningAllSources, setRunningAllSources] = useState(false);
  const [syncingSourceDefinitions, setSyncingSourceDefinitions] = useState(false);
  const [runAllSummary, setRunAllSummary] = useState<{
    total: number;
    successCount: number;
    skippedCount: number;
    failureCount: number;
    results: Array<
      | {
          key: string;
          status: "success";
          draftVersion: string;
          validationSummary: string;
          isPublishable: boolean;
        }
      | {
          key: string;
          status: "skipped";
          skipReason: string | null;
          validationSummary: string;
          isPublishable: boolean;
        }
      | {
          key: string;
          status: "failed";
          error: string;
        }
    >;
  } | null>(null);
  const [importForm, setImportForm] = useState({
    importMode: "manual_raw_json" as "manual_raw_json" | "collected_payload",
    sourceType: "rules_import",
    sourceKey: "manual_upload",
    sourceUrl: "",
    importFormat: "full_rules_config_v1" as "full_rules_config_v1" | "rules_patch_v1",
    version: "",
    rawJson: '{\n  "version": "draft-manual",\n  "countries": [],\n  "currencies": []\n}',
  });
  const [message, setMessage] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  async function fetchData() {
    setLoading(true);
    try {
      const res = await fetch("/api/rule-production");
      if (!res.ok) {
        throw new Error("Failed to fetch rule production data");
      }
      const nextData = (await res.json()) as RuleProductionResponse;
      setData(nextData);
    } catch (error) {
      setMessage({
        type: "error",
        text: error instanceof Error ? error.message : "Failed to fetch rule production data",
      });
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    fetchData();
  }, []);

  async function handleImportDraft() {
    setImporting(true);
    setMessage(null);
    try {
      const isCollectedPayload = importForm.importMode === "collected_payload";
      const requestBody = isCollectedPayload
        ? {
            sourceType: importForm.sourceType,
            sourceKey: importForm.sourceKey,
            sourceUrl: importForm.sourceUrl || undefined,
            version: importForm.version || undefined,
            format: importForm.importFormat,
            payload: JSON.parse(importForm.rawJson),
          }
        : {
            sourceType: importForm.sourceType,
            sourceKey: importForm.sourceKey,
            sourceUrl: importForm.sourceUrl || undefined,
            version: importForm.version || undefined,
            rawJson: importForm.rawJson,
          };

      const res = await fetch(
        isCollectedPayload ? "/api/rule-production/imports" : "/api/rule-production/drafts",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(requestBody),
        }
      );

      const responseData = (await res.json()) as {
        error?: string;
        skipped?: boolean;
        draft?: { version: string } | null;
      };

      if (!res.ok) {
        throw new Error(responseData.error || "Import failed");
      }

      setMessage({
        type: "success",
        text: responseData.skipped
          ? "已导入原始 JSON，但规则内容无变化，未生成新草稿"
          : `已导入原始 JSON，并生成草稿 ${responseData.draft?.version || ""}`.trim(),
      });
      await fetchData();
    } catch (error) {
      setMessage({
        type: "error",
        text: error instanceof Error ? error.message : "Import failed",
      });
    } finally {
      setImporting(false);
    }
  }

  async function handlePublish(draft: RuleDraftEntry) {
    setPublishingId(draft.id);
    setMessage(null);
    try {
      const res = await fetch(`/api/rule-production/drafts/${draft.id}/publish`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          operator: "admin",
          notes: `Published from ops page: ${draft.version}`,
        }),
      });

      if (!res.ok) {
        const errorData = (await res.json()) as { error?: string };
        throw new Error(errorData.error || "Publish failed");
      }

      setMessage({
        type: "success",
        text: `已发布草稿 ${draft.version}`,
      });
      await fetchData();
    } catch (error) {
      setMessage({
        type: "error",
        text: error instanceof Error ? error.message : "Publish failed",
      });
    } finally {
      setPublishingId(null);
    }
  }

  async function handleSyncSourceDefinitions() {
    setSyncingSourceDefinitions(true);
    setMessage(null);
    try {
      const res = await fetch("/api/rule-production/sources/sync", {
        method: "POST",
      });

      const responseData = (await res.json()) as { error?: string; total?: number };
      if (!res.ok) {
        throw new Error(responseData.error || "Sync source definitions failed");
      }

      setMessage({
        type: "success",
        text: `已同步 ${responseData.total || 0} 个 source 定义`,
      });
      await fetchData();
    } catch (error) {
      setMessage({
        type: "error",
        text: error instanceof Error ? error.message : "Sync source definitions failed",
      });
    } finally {
      setSyncingSourceDefinitions(false);
    }
  }

  async function handleRunSource(source: SourceRegistryEntry) {
    setRunningSourceKey(source.key);
    setMessage(null);
    try {
      const res = await fetch(`/api/rule-production/sources/${source.key}/run`, {
        method: "POST",
      });
      const responseData = (await res.json()) as {
        error?: string;
        skipped?: boolean;
        draft?: { version: string } | null;
      };
      if (!res.ok) {
        throw new Error(responseData.error || "Run source failed");
      }

      setMessage({
        type: "success",
        text: responseData.skipped
          ? `已运行 Source ${source.key}，规则无变化，未生成新草稿`
          : `已运行 Source ${source.key}，生成草稿 ${responseData.draft?.version || ""}`.trim(),
      });
      await fetchData();
    } catch (error) {
      setMessage({
        type: "error",
        text: error instanceof Error ? error.message : "Run source failed",
      });
    } finally {
      setRunningSourceKey(null);
    }
  }

  async function handleRunAllSources() {
    setRunningAllSources(true);
    setMessage(null);
    setRunAllSummary(null);
    try {
      const res = await fetch("/api/rule-production/sources/run-all", {
        method: "POST",
      });
      const responseData = (await res.json()) as {
        error?: string;
        total?: number;
        successCount?: number;
        skippedCount?: number;
        failureCount?: number;
        results?: Array<
          | {
              key: string;
              status: "success";
              draftVersion: string;
              validationSummary: string;
              isPublishable: boolean;
            }
          | {
              key: string;
              status: "skipped";
              skipReason: string | null;
              validationSummary: string;
              isPublishable: boolean;
            }
          | {
              key: string;
              status: "failed";
              error: string;
            }
        >;
      };

      if (!res.ok) {
        throw new Error(responseData.error || "Run all sources failed");
      }

      setRunAllSummary({
        total: responseData.total || 0,
        successCount: responseData.successCount || 0,
        skippedCount: responseData.skippedCount || 0,
        failureCount: responseData.failureCount || 0,
        results: responseData.results || [],
      });
      setMessage({
        type: "success",
        text: `已批量运行 ${responseData.total || 0} 个 source`,
      });
      await fetchData();
    } catch (error) {
      setMessage({
        type: "error",
        text: error instanceof Error ? error.message : "Run all sources failed",
      });
    } finally {
      setRunningAllSources(false);
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <p className="text-fresh-secondary">加载中...</p>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="bg-white rounded-2xl shadow-sm p-6 text-center">
        <p className="text-red-500">无法加载规则生产数据</p>
      </div>
    );
  }

  const stats = [
    {
      label: "当前 Active 版本",
      value: data.activeConfig?.version || "未发布",
      sub: data.activeConfig ? formatDateTime(data.activeConfig.updatedAt) : "暂无生效配置",
    },
    {
      label: "草稿数量",
      value: `${data.drafts.length}`,
      sub: "最近 20 条",
    },
    {
      label: "发布记录",
      value: `${data.publishLogs.length}`,
      sub: "最近 20 条",
    },
    {
      label: "Source Registries",
      value: `${data.sourceRegistries.length}`,
      sub: "最近 20 条",
    },
  ];
  const sourceRegistryMap = new Map(data.sourceRegistries.map((entry) => [entry.key, entry]));

  return (
    <div>
      <div className="flex items-start justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-semibold">规则生产</h1>
          <p className="text-sm text-fresh-secondary mt-1">
            查看草稿、当前 active 规则和发布记录，并直接发布 `RuleDraft`。
          </p>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={handleRunAllSources}
            disabled={runningAllSources}
            className="bg-fresh-accent text-white rounded-lg px-4 py-2 text-sm font-medium hover:bg-fresh-accent-hover transition-colors disabled:opacity-50"
          >
            {runningAllSources ? "批量运行中..." : "运行全部已启用 Source"}
          </button>
          <button
            onClick={fetchData}
            className="bg-white text-fresh-text border border-gray-200 rounded-lg px-4 py-2 text-sm font-medium hover:bg-gray-50 transition-colors"
          >
            刷新
          </button>
        </div>
      </div>

      {message && (
        <div
          className={`rounded-lg px-4 py-3 text-sm mb-4 ${
            message.type === "success"
              ? "bg-green-50 text-green-700"
              : "bg-red-50 text-red-700"
          }`}
        >
          {message.text}
        </div>
      )}

      {runAllSummary && (
        <div className="bg-white rounded-2xl shadow-sm p-5 mb-8">
          <div className="flex items-center justify-between gap-4 mb-4">
            <div>
              <h2 className="text-lg font-semibold">批量运行摘要</h2>
              <p className="text-sm text-fresh-secondary mt-1">
                本次共运行 {runAllSummary.total} 个 source，成功 {runAllSummary.successCount} 个，失败{" "}
                {runAllSummary.failureCount} 个，跳过 {runAllSummary.skippedCount} 个。
              </p>
            </div>
          </div>
          <div className="space-y-2">
            {runAllSummary.results.map((result) => (
              <div
                key={result.key}
                className="rounded-lg border border-gray-100 px-4 py-3 text-sm"
              >
                <div className="font-medium">{result.key}</div>
                <div className="mt-1 text-fresh-secondary">
                  {result.status === "success"
                    ? `success | draft=${result.draftVersion} | ${result.validationSummary}`
                    : result.status === "skipped"
                      ? `skipped | ${result.skipReason || "no_rule_changes"} | ${result.validationSummary}`
                      : `failed | ${result.error}`}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4 mb-8">
        {stats.map((stat) => (
          <div key={stat.label} className="bg-white rounded-2xl shadow-sm p-5">
            <p className="text-fresh-secondary text-sm mb-1">{stat.label}</p>
            <p className="text-xl font-semibold">{stat.value}</p>
            <p className="text-fresh-secondary text-xs mt-1">{stat.sub}</p>
          </div>
        ))}
      </div>

      <div className="bg-white rounded-2xl shadow-sm p-5 mb-8">
        <div className="mb-4">
          <h2 className="text-lg font-semibold">Source 定义</h2>
          <p className="text-sm text-fresh-secondary mt-1">
            当前 source 由代码 manifests 定义；数据库里的 `SourceRegistry` 只是运行态镜像。这里主要用于查看状态和手动同步。
          </p>
        </div>

        <div className="flex items-center justify-between gap-4">
          <p className="text-xs text-fresh-secondary">
            当前 manifests 已覆盖 ECB、EU VAT、德国/法国/西班牙/荷兰/波兰/意大利/比利时/奥地利官方 VAT、PayPal、Stripe、Wise。手工创建 source 不再是主路径。
          </p>
          <button
            onClick={handleSyncSourceDefinitions}
            disabled={syncingSourceDefinitions}
            className="bg-fresh-accent text-white rounded-lg px-5 py-2 text-sm font-medium hover:bg-fresh-accent-hover transition-colors disabled:opacity-50"
          >
            {syncingSourceDefinitions ? "同步中..." : "同步 Source 定义"}
          </button>
        </div>

        <div className="mt-5 overflow-hidden rounded-xl border border-gray-100">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-fresh-bg text-fresh-secondary">
                <th className="text-left px-4 py-3 font-medium">Manifest</th>
                <th className="text-left px-4 py-3 font-medium">采集方式</th>
                <th className="text-left px-4 py-3 font-medium">配置摘要</th>
                <th className="text-left px-4 py-3 font-medium">同步状态</th>
              </tr>
            </thead>
            <tbody>
              {data.sourceManifests.map((manifest) => {
                const registry = sourceRegistryMap.get(manifest.key);
                return (
                  <tr key={manifest.key} className="border-t border-gray-50">
                    <td className="px-4 py-3 align-top">
                      <div className="font-mono text-xs">{manifest.key}</div>
                      <div className="mt-1 text-sm">{manifest.name}</div>
                      <div className="mt-1 text-xs text-fresh-secondary">{manifest.sourceUrl}</div>
                    </td>
                    <td className="px-4 py-3 align-top text-fresh-secondary">
                      <div>{manifest.fetchMode}</div>
                      <div className="text-xs mt-1">{manifest.parserKind}</div>
                    </td>
                    <td className="px-4 py-3 align-top text-fresh-secondary">
                      <div>method: {manifest.configSummary.method}</div>
                      <div className="text-xs mt-1">
                        headers: {manifest.configSummary.hasHeaders ? "yes" : "no"} | body:{" "}
                        {manifest.configSummary.hasBody ? "yes" : "no"}
                      </div>
                    </td>
                    <td className="px-4 py-3 align-top">
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${
                          registry ? "bg-green-50 text-green-700" : "bg-yellow-50 text-yellow-700"
                        }`}
                      >
                        {registry ? "已同步" : "待同步"}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      <div className="bg-white rounded-2xl shadow-sm overflow-hidden mb-8">
        <div className="px-5 py-4 border-b border-gray-100">
          <h2 className="text-lg font-semibold">已登记 Sources</h2>
        </div>
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-fresh-bg text-fresh-secondary">
              <th className="text-left px-5 py-3 font-medium">Key</th>
              <th className="text-left px-5 py-3 font-medium">Collector</th>
              <th className="text-left px-5 py-3 font-medium">最近运行</th>
              <th className="text-left px-5 py-3 font-medium">状态</th>
              <th className="text-left px-5 py-3 font-medium">操作</th>
            </tr>
          </thead>
          <tbody>
            {data.sourceRegistries.map((source) => (
              <tr
                key={source.id}
                className="border-t border-gray-50 hover:bg-gray-50/50 transition-colors"
              >
                <td className="px-5 py-3 align-top">
                  <div className="font-mono text-xs">{source.key}</div>
                  <div className="mt-1 text-xs text-fresh-secondary">{source.sourceUrl}</div>
                </td>
                <td className="px-5 py-3 align-top text-fresh-secondary">
                  <div>{source.collectorKind}</div>
                  <div className="text-xs mt-1">{source.parserKind}</div>
                </td>
                <td className="px-5 py-3 align-top text-fresh-secondary">
                  {source.lastFetchedAt ? formatDateTime(source.lastFetchedAt) : "未运行"}
                </td>
                <td className="px-5 py-3 align-top">
                  <span
                    className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${
                      source.lastRunStatus === "success"
                        ? "bg-green-50 text-green-700"
                        : source.lastRunStatus === "failed"
                          ? "bg-red-50 text-red-700"
                          : "bg-gray-100 text-fresh-secondary"
                    }`}
                  >
                    {source.lastRunStatus || "idle"}
                  </span>
                  {source.lastError && (
                    <div className="mt-1 text-xs text-red-500">{source.lastError}</div>
                  )}
                </td>
                <td className="px-5 py-3 align-top">
                  <button
                    onClick={() => handleRunSource(source)}
                    disabled={!source.isEnabled || runningSourceKey === source.key}
                    className="text-fresh-accent text-sm font-medium hover:underline disabled:opacity-50"
                  >
                    {runningSourceKey === source.key ? "运行中..." : "手动运行"}
                  </button>
                </td>
              </tr>
            ))}
            {data.sourceRegistries.length === 0 && (
              <tr>
                <td colSpan={5} className="px-5 py-8 text-center text-fresh-secondary">
                  暂无 Source Registry
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <div className="bg-white rounded-2xl shadow-sm p-5 mb-8">
        <div className="mb-4">
          <h2 className="text-lg font-semibold">导入原始 JSON</h2>
          <p className="text-sm text-fresh-secondary mt-1">
            支持直接导入完整规则 JSON，也支持导入采集结果 payload，并基于当前 active 规则生成草稿。
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
          <div>
            <label className="block text-sm font-medium text-fresh-text mb-1.5">
              Import Mode
            </label>
            <select
              value={importForm.importMode}
              onChange={(event) =>
                setImportForm((prev) => ({
                  ...prev,
                  importMode: event.target.value as "manual_raw_json" | "collected_payload",
                  sourceType:
                    event.target.value === "collected_payload" ? "collector_import" : prev.sourceType,
                  sourceKey:
                    event.target.value === "collected_payload" ? "vat_policy_job" : prev.sourceKey,
                }))
              }
              className="w-full bg-fresh-bg rounded-lg px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-fresh-accent"
            >
              <option value="manual_raw_json">完整规则 JSON</option>
              <option value="collected_payload">采集结果 payload</option>
            </select>
          </div>
          {importForm.importMode === "collected_payload" && (
            <div>
              <label className="block text-sm font-medium text-fresh-text mb-1.5">
                Payload Format
              </label>
              <select
                value={importForm.importFormat}
                onChange={(event) =>
                  setImportForm((prev) => ({
                    ...prev,
                    importFormat: event.target.value as "full_rules_config_v1" | "rules_patch_v1",
                  }))
                }
                className="w-full bg-fresh-bg rounded-lg px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-fresh-accent"
              >
                <option value="full_rules_config_v1">full_rules_config_v1</option>
                <option value="rules_patch_v1">rules_patch_v1</option>
              </select>
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
          <div>
            <label className="block text-sm font-medium text-fresh-text mb-1.5">
              Source Type
            </label>
            <input
              value={importForm.sourceType}
              onChange={(event) =>
                setImportForm((prev) => ({ ...prev, sourceType: event.target.value }))
              }
              className="w-full bg-fresh-bg rounded-lg px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-fresh-accent"
              placeholder="rules_import"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-fresh-text mb-1.5">
              Source Key
            </label>
            <input
              value={importForm.sourceKey}
              onChange={(event) =>
                setImportForm((prev) => ({ ...prev, sourceKey: event.target.value }))
              }
              className="w-full bg-fresh-bg rounded-lg px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-fresh-accent"
              placeholder="manual_upload"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-fresh-text mb-1.5">
              Source URL
            </label>
            <input
              value={importForm.sourceUrl}
              onChange={(event) =>
                setImportForm((prev) => ({ ...prev, sourceUrl: event.target.value }))
              }
              className="w-full bg-fresh-bg rounded-lg px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-fresh-accent"
              placeholder="https://example.com/source.json"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-fresh-text mb-1.5">
              Draft Version
            </label>
            <input
              value={importForm.version}
              onChange={(event) =>
                setImportForm((prev) => ({ ...prev, version: event.target.value }))
              }
              className="w-full bg-fresh-bg rounded-lg px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-fresh-accent"
              placeholder="留空则自动生成"
            />
          </div>
        </div>

        <div className="mb-4">
          <label className="block text-sm font-medium text-fresh-text mb-1.5">
            {importForm.importMode === "collected_payload" ? "Payload JSON" : "Raw JSON"}
          </label>
          <textarea
            value={importForm.rawJson}
            onChange={(event) =>
              setImportForm((prev) => ({ ...prev, rawJson: event.target.value }))
            }
            className="w-full min-h-[240px] bg-fresh-bg rounded-lg px-3 py-3 text-sm font-mono outline-none focus:ring-2 focus:ring-fresh-accent"
            spellCheck={false}
          />
        </div>

        <div className="flex items-center justify-between gap-4">
          <p className="text-xs text-fresh-secondary">
            {importForm.importMode === "collected_payload"
              ? "该入口主要用于调试/回放采集 payload；rules_patch_v1 会基于当前 active 规则合并 patch。"
              : "该入口主要用于调试/回放完整规则 JSON，不是日常规则生产主路径。"}
          </p>
          <button
            onClick={handleImportDraft}
            disabled={importing}
            className="bg-fresh-accent text-white rounded-lg px-5 py-2 text-sm font-medium hover:bg-fresh-accent-hover transition-colors disabled:opacity-50"
          >
            {importing ? "导入中..." : "生成草稿"}
          </button>
        </div>
      </div>

      <div className="bg-white rounded-2xl shadow-sm overflow-hidden mb-8">
        <div className="px-5 py-4 border-b border-gray-100">
          <h2 className="text-lg font-semibold">RuleDraft 列表</h2>
        </div>
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-fresh-bg text-fresh-secondary">
              <th className="text-left px-5 py-3 font-medium">版本</th>
              <th className="text-left px-5 py-3 font-medium">状态</th>
              <th className="text-left px-5 py-3 font-medium">来源快照</th>
              <th className="text-left px-5 py-3 font-medium">创建时间</th>
              <th className="text-left px-5 py-3 font-medium">操作</th>
            </tr>
          </thead>
          <tbody>
            {data.drafts.map((draft) => (
              <tr
                key={draft.id}
                className="border-t border-gray-50 hover:bg-gray-50/50 transition-colors"
              >
                <td className="px-5 py-3 align-top">
                  <div className="font-mono text-xs">{draft.version}</div>
                  {(draft.validationSummary || draft.diffSummary) && (
                    <div className="mt-1 text-xs text-fresh-secondary">
                      {[draft.validationSummary, draft.diffSummary].filter(Boolean).join(" | ")}
                    </div>
                  )}
                  <div className="mt-2 rounded-lg bg-fresh-bg px-3 py-2">
                    <div className="text-xs font-medium text-fresh-text">差异审阅</div>
                    <div className="mt-1 text-xs text-fresh-secondary">{draft.reviewDiff.summary}</div>
                    {draft.reviewDiff.hasChanges && (
                      <div className="mt-2 space-y-2">
                        {renderDiffGroup("VAT", draft.reviewDiff.vatChanges)}
                        {renderDiffGroup("支付", draft.reviewDiff.paymentMethodChanges)}
                        {renderDiffGroup("汇率", draft.reviewDiff.fallbackRateChanges)}
                      </div>
                    )}
                  </div>
                </td>
                <td className="px-5 py-3 align-top">
                  <span
                    className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${
                      draft.status === "published"
                        ? "bg-green-50 text-green-700"
                        : "bg-amber-50 text-amber-700"
                    }`}
                  >
                    {draft.status}
                  </span>
                </td>
                <td className="px-5 py-3 align-top text-fresh-secondary">
                  {draft.generatedFromSnapshotIds.length || 0} 条
                </td>
                <td className="px-5 py-3 align-top text-fresh-secondary">
                  {formatDateTime(draft.createdAt)}
                </td>
                <td className="px-5 py-3 align-top">
                  {draft.status !== "published" && draft.isPublishable ? (
                    <button
                      onClick={() => handlePublish(draft)}
                      disabled={publishingId === draft.id}
                      className="text-fresh-accent text-sm font-medium hover:underline disabled:opacity-50"
                    >
                      {publishingId === draft.id ? "发布中..." : "发布为 Active"}
                    </button>
                  ) : draft.status !== "published" ? (
                    <span className="text-amber-700 text-sm">校验失败，不可发布</span>
                  ) : (
                    <span className="text-fresh-secondary text-sm">已发布</span>
                  )}
                </td>
              </tr>
            ))}
            {data.drafts.length === 0 && (
              <tr>
                <td colSpan={5} className="px-5 py-8 text-center text-fresh-secondary">
                  暂无 RuleDraft
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <div className="bg-white rounded-2xl shadow-sm overflow-hidden">
        <div className="px-5 py-4 border-b border-gray-100">
          <h2 className="text-lg font-semibold">发布记录</h2>
        </div>
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-fresh-bg text-fresh-secondary">
              <th className="text-left px-5 py-3 font-medium">发布时间</th>
              <th className="text-left px-5 py-3 font-medium">发布版本</th>
              <th className="text-left px-5 py-3 font-medium">草稿版本</th>
              <th className="text-left px-5 py-3 font-medium">操作人</th>
              <th className="text-left px-5 py-3 font-medium">备注</th>
            </tr>
          </thead>
          <tbody>
            {data.publishLogs.map((log) => (
              <tr
                key={log.id}
                className="border-t border-gray-50 hover:bg-gray-50/50 transition-colors"
              >
                <td className="px-5 py-3 text-fresh-secondary">
                  {formatDateTime(log.publishedAt)}
                </td>
                <td className="px-5 py-3 font-mono text-xs">{log.publishedVersion}</td>
                <td className="px-5 py-3 font-mono text-xs text-fresh-secondary">
                  {log.draftVersion}
                </td>
                <td className="px-5 py-3 text-fresh-secondary">{log.operator || "-"}</td>
                <td className="px-5 py-3 text-fresh-secondary">{log.notes || "-"}</td>
              </tr>
            ))}
            {data.publishLogs.length === 0 && (
              <tr>
                <td colSpan={5} className="px-5 py-8 text-center text-fresh-secondary">
                  暂无发布记录
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
