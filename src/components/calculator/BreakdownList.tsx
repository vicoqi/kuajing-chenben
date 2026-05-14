"use client";

import type { BreakdownItem } from "@/types";
import { CHART_COLORS } from "@/lib/chart-colors";
import { fmt } from "@/lib/format";

interface BreakdownListProps {
  breakdown: BreakdownItem[];
}

export default function BreakdownList({ breakdown }: BreakdownListProps) {
  return (
    <div className="space-y-3">
      {breakdown.map((item, i) => {
        const colored = i >= 2;
        return (
          <div key={i} className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              {colored && (
                <span
                  className="w-2 h-2 rounded-full"
                  style={{ backgroundColor: CHART_COLORS[i % CHART_COLORS.length] }}
                />
              )}
              <span className="text-sm text-fresh-text">{item.label}</span>
            </div>
            <span
              className={`text-sm font-mono ${
                colored ? "" : "text-fresh-text"
              }`}
              style={colored ? { color: CHART_COLORS[i % CHART_COLORS.length] } : undefined}
            >
              {item.symbol} {fmt(item.amount)}
            </span>
          </div>
        );
      })}
    </div>
  );
}
