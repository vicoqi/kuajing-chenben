"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import type { RulesConfig } from "@/types";

interface RulesResponse {
  id: string;
  version: string;
  isActive: boolean;
  content: RulesConfig;
  createdAt: string;
  updatedAt: string;
}

export default function AdminDashboard() {
  const [rules, setRules] = useState<RulesResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    fetch("/api/rules")
      .then((res) => {
        if (!res.ok) throw new Error("Failed to fetch rules");
        return res.json();
      })
      .then((data) => setRules(data))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <p className="text-fresh-secondary">加载中...</p>
      </div>
    );
  }

  if (error || !rules) {
    return (
      <div className="bg-white rounded-2xl shadow-sm p-6 text-center">
        <p className="text-red-500">{error || "No rules configuration found"}</p>
      </div>
    );
  }

  const content = rules.content;
  const stats = [
    {
      label: "当前版本",
      value: rules.version,
      sub: new Date(rules.updatedAt).toLocaleString("zh-CN"),
    },
    {
      label: "支持国家",
      value: `${content.countries.length}`,
      sub: `个国家和地区`,
    },
    {
      label: "商品税类",
      value: `${content.productTaxCategories?.length || 0}`,
      sub: `个轻量税类`,
    },
    {
      label: "支付渠道",
      value: `${content.paymentMethods.length}`,
      sub: `种支付方式`,
    },
    {
      label: "政策时间线",
      value: `${content.policyTimeline.length}`,
      sub: `个阶段`,
    },
    {
      label: "HS 编码税率",
      value: `${content.hsDutyRules?.length || 0}`,
      sub: content.hsDutyRules?.length ? "个版本" : `${Object.keys(content.hsDutyRates).length} 条回退映射`,
    },
    {
      label: "清关渠道",
      value: `${content.clearanceProviders.length}`,
      sub: `个渠道`,
    },
  ];

  return (
    <div>
      <h1 className="text-2xl font-semibold mb-6">配置概览</h1>

      {/* Stats grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 mb-8">
        {stats.map((stat) => (
          <div
            key={stat.label}
            className="bg-white rounded-2xl shadow-sm p-5"
          >
            <p className="text-fresh-secondary text-sm mb-1">{stat.label}</p>
            <p className="text-xl font-semibold">{stat.value}</p>
            <p className="text-fresh-secondary text-xs mt-1">{stat.sub}</p>
          </div>
        ))}
      </div>

      {/* Action buttons */}
      <div className="flex gap-4">
        <Link
          href="/admin/rule-production"
          className="bg-fresh-accent text-white rounded-lg px-6 py-2.5 text-sm font-medium hover:bg-fresh-accent-hover transition-colors"
        >
          规则生产
        </Link>
        <Link
          href="/admin/rules"
          className="bg-white text-fresh-text border border-gray-200 rounded-lg px-6 py-2.5 text-sm font-medium hover:bg-gray-50 transition-colors"
        >
          编辑规则
        </Link>
        <Link
          href="/admin/history"
          className="bg-white text-fresh-text border border-gray-200 rounded-lg px-6 py-2.5 text-sm font-medium hover:bg-gray-50 transition-colors"
        >
          查看历史
        </Link>
      </div>
    </div>
  );
}
