"use client";

import type { BreakdownItem } from "@/types";
import { CHART_COLORS } from "@/lib/chart-colors";
import { fmt, CONFIDENCE_META } from "@/lib/format";

interface BreakdownListProps {
  breakdown: BreakdownItem[];
}

export default function BreakdownList({ breakdown }: BreakdownListProps) {
  return (
    <div className="space-y-3">
      {breakdown.map((item, i) => {
        const colored = i >= 2;
        const conf = CONFIDENCE_META[item.confidence];
        const hasRange = item.amountEURMin !== item.amountEURMax;
        return (
          <div key={i}>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                {colored && (
                  <span
                    className="w-2 h-2 rounded-full"
                    style={{ backgroundColor: CHART_COLORS[i % CHART_COLORS.length] }}
                  />
                )}
                <span className="text-sm text-fresh-text">{item.label}</span>
                {item.confidence !== "high" && (
                  <span className={`text-xs ${conf.color}`} title={`置信度${conf.label}`}>
                    {conf.icon}
                  </span>
                )}
              </div>
              <span
                className={`text-sm font-mono ${
                  colored ? "" : "text-fresh-text"
                }`}
                style={colored ? { color: CHART_COLORS[i % CHART_COLORS.length] } : undefined}
              >
                {hasRange ? (
                  <>
                    {item.symbol} {fmt(item.amountEURMin)}
                    <span className="text-fresh-secondary"> ~ </span>
                    {fmt(item.amountEURMax)}
                  </>
                ) : (
                  <>{item.symbol} {fmt(item.amount)}</>
                )}
              </span>
            </div>
            {hasRange && item.rangeNote && (
              <p className="mt-0.5 ml-4 text-xs text-fresh-secondary leading-relaxed">
                {item.rangeNote}（估算值 {item.symbol} {fmt(item.amount)}）
              </p>
            )}
          </div>
        );
      })}
    </div>
  );
}
