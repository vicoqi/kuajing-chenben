"use client";

import { useEffect, useState } from "react";

interface HistoryEntry {
  id: string;
  version: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export default function HistoryPage() {
  const [entries, setEntries] = useState<HistoryEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [rollingBack, setRollingBack] = useState<string | null>(null);
  const [message, setMessage] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  function fetchHistory() {
    setLoading(true);
    fetch("/api/rules/history")
      .then((res) => {
        if (!res.ok) throw new Error("Failed to fetch history");
        return res.json();
      })
      .then((data: HistoryEntry[]) => setEntries(data))
      .catch((err) => setMessage({ type: "error", text: err.message }))
      .finally(() => setLoading(false));
  }

  useEffect(() => {
    fetchHistory();
  }, []);

  async function handleRollback(id: string, version: string) {
    setRollingBack(id);
    setMessage(null);
    try {
      const res = await fetch(`/api/rules/${id}/rollback`, { method: "POST" });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Rollback failed");
      }
      setMessage({ type: "success", text: `已回滚到版本 ${version}` });
      fetchHistory();
    } catch (err) {
      setMessage({
        type: "error",
        text: err instanceof Error ? err.message : "Rollback failed",
      });
    } finally {
      setRollingBack(null);
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <p className="text-fresh-secondary">加载中...</p>
      </div>
    );
  }

  return (
    <div>
      <h1 className="text-2xl font-semibold mb-6">历史版本</h1>

      {/* Message banner */}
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

      {/* History table */}
      <div className="bg-white rounded-2xl shadow-sm overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-fresh-bg text-fresh-secondary">
              <th className="text-left px-5 py-3 font-medium">版本</th>
              <th className="text-left px-5 py-3 font-medium">状态</th>
              <th className="text-left px-5 py-3 font-medium">创建时间</th>
              <th className="text-left px-5 py-3 font-medium">操作</th>
            </tr>
          </thead>
          <tbody>
            {entries.map((entry) => (
              <tr
                key={entry.id}
                className="border-t border-gray-50 hover:bg-gray-50/50 transition-colors"
              >
                <td className="px-5 py-3 font-mono text-xs">
                  {entry.version}
                </td>
                <td className="px-5 py-3">
                  {entry.isActive ? (
                    <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-green-50 text-green-700">
                      当前
                    </span>
                  ) : (
                    <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-gray-100 text-fresh-secondary">
                      历史
                    </span>
                  )}
                </td>
                <td className="px-5 py-3 text-fresh-secondary">
                  {new Date(entry.createdAt).toLocaleString("zh-CN")}
                </td>
                <td className="px-5 py-3">
                  {!entry.isActive && (
                    <button
                      onClick={() =>
                        handleRollback(entry.id, entry.version)
                      }
                      disabled={rollingBack === entry.id}
                      className="text-fresh-accent text-sm font-medium hover:underline disabled:opacity-50"
                    >
                      {rollingBack === entry.id
                        ? "回滚中..."
                        : "回滚到此版本"}
                    </button>
                  )}
                </td>
              </tr>
            ))}
            {entries.length === 0 && (
              <tr>
                <td
                  colSpan={4}
                  className="px-5 py-8 text-center text-fresh-secondary"
                >
                  暂无历史版本
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
