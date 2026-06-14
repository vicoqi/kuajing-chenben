"use client";

import { useState, useMemo } from "react";
import type { CalculateResult } from "@/types";
import { fmt, fmtPercent, CONFIDENCE_META } from "@/lib/format";
import { CHART_COLORS } from "@/lib/chart-colors";
import { computeStageTotals } from "@/lib/flow-stages";

interface FlowDiagramProps {
  result: CalculateResult | null;
}

export default function FlowDiagram({ result }: FlowDiagramProps) {
  const stages = useMemo(
    () => (result ? computeStageTotals(result.breakdown) : []),
    [result]
  );

  const [selectedId, setSelectedId] = useState<string>("clearance");

  if (!result) {
    return (
      <div className="text-center text-fresh-secondary py-12 text-sm">
        请先填写订单信息以查看履约流程
      </div>
    );
  }

  const totalInCurrency = result.totalInCurrency;
  const selected =
    stages.find((s) => s.stage.id === selectedId) ?? stages[0];

  return (
    <div className="space-y-4">
      <div className="surface-card p-5">
        <h2 className="text-sm font-medium text-fresh-text">履约成本流程</h2>
        <p className="text-xs text-fresh-secondary mt-1 mb-4">
          跨境包裹从货代仓到买家手中的真实链路，每一环的花费。点击节点查看明细。
        </p>

        <div className="flex items-stretch gap-1 overflow-x-auto pb-2 -mx-1 px-1">
          {stages.map((entry, i) => {
            const isSelected = entry.stage.id === selected?.stage.id;
            const color = CHART_COLORS[i % CHART_COLORS.length];
            const pct =
              totalInCurrency > 0 ? entry.totalInCurrency / totalInCurrency : 0;
            return (
              <div key={entry.stage.id} className="flex items-stretch shrink-0">
                <button
                  onClick={() => setSelectedId(entry.stage.id)}
                  className={`w-[80px] rounded-2xl px-2 py-3 text-center transition-all border-2 ${
                    entry.isIncluded
                      ? "bg-fresh-bg border-dashed border-fresh-border"
                      : isSelected
                      ? "bg-white shadow-sm"
                      : "bg-fresh-bg border-transparent"
                  }`}
                  style={!entry.isIncluded && isSelected ? { borderColor: color } : undefined}
                >
                  <div className="text-2xl leading-none">{entry.stage.icon}</div>
                  <div className="mt-1.5 text-xs text-fresh-secondary">
                    {entry.stage.label}
                  </div>
                  {entry.isIncluded ? (
                    <div className="mt-0.5 text-[10px] text-fresh-secondary">
                      已含
                    </div>
                  ) : (
                    <>
                      <div className="mt-0.5 text-sm font-mono font-medium text-fresh-text">
                        {result.symbol}{fmt(entry.totalInCurrency)}
                      </div>
                      <div className="text-[10px] text-fresh-secondary">
                        {fmtPercent(pct)}
                      </div>
                    </>
                  )}
                </button>
                {i < stages.length - 1 && (
                  <div className="flex items-center text-fresh-secondary text-xs px-0.5">
                    →
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {selected && (
        <div className="surface-card p-5">
          <div className="flex items-center gap-2 mb-3">
            <span className="text-lg">{selected.stage.icon}</span>
            <h3 className="text-sm font-medium text-fresh-text">
              {selected.stage.label}环节
            </h3>
            {!selected.isIncluded && (
              <span className="ml-auto text-xs text-fresh-secondary">
                {selected.items.length} 项 · {result.symbol}
                {fmt(selected.totalInCurrency)}
              </span>
            )}
          </div>

          {selected.isIncluded ? (
            <div className="rounded-xl bg-fresh-bg px-4 py-3">
              <p className="text-sm text-fresh-secondary leading-relaxed">
                {selected.stage.includedNote}
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {selected.items.map((item) => {
                const conf = CONFIDENCE_META[item.confidence];
                const hasRange = item.amountEURMin !== item.amountEURMax;
                return (
                  <div key={item.label}>
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="text-sm text-fresh-text">{item.label}</span>
                        {item.confidence !== "high" && (
                          <span className={`text-xs ${conf.color}`} title={`置信度${conf.label}`}>
                            {conf.icon}
                          </span>
                        )}
                      </div>
                      <span className="text-sm font-mono text-fresh-text">
                        {hasRange ? (
                          <>
                            {result.symbol}{fmt(item.amountEURMin * (totalInCurrency > 0 ? totalInCurrency / result.totalEUR : 0))}
                            <span className="text-fresh-secondary"> ~ </span>
                            {fmt(item.amountEURMax * (totalInCurrency > 0 ? totalInCurrency / result.totalEUR : 0))}
                          </>
                        ) : (
                          <>{result.symbol}{fmt(item.amount)}</>
                        )}
                      </span>
                    </div>
                    {hasRange && item.rangeNote && (
                      <p className="mt-0.5 text-xs text-fresh-secondary leading-relaxed">
                        {item.rangeNote}（估算值 {result.symbol}{fmt(item.amount)}）
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
