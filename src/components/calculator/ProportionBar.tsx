"use client";

import type { BreakdownItem } from "@/types";
import { CHART_COLORS } from "@/lib/chart-colors";
import { fmtPercent } from "@/lib/format";

interface ProportionBarProps {
  breakdown: BreakdownItem[];
}

export default function ProportionBar({ breakdown }: ProportionBarProps) {
  const total = breakdown.reduce((sum, item) => sum + item.amountEUR, 0);
  if (total === 0) {
    return null;
  }

  return (
    <div>
      <div className="flex w-full h-5 rounded-lg overflow-hidden">
        {breakdown.map((item, i) => {
          const percent = (item.amountEUR / total) * 100;
          if (percent <= 0) return null;
          return (
            <div
              key={i}
              className="h-full transition-all duration-300"
              style={{
                width: `${percent}%`,
                backgroundColor: CHART_COLORS[i % CHART_COLORS.length],
              }}
            />
          );
        })}
      </div>
      <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1">
        {breakdown.map((item, i) => {
          const percent = total > 0 ? fmtPercent(item.amountEUR / total) : "0.0%";
          return (
            <div key={i} className="flex items-center gap-1.5 text-xs">
              <span
                className="w-2.5 h-2.5 rounded-full inline-block"
                style={{ backgroundColor: CHART_COLORS[i % CHART_COLORS.length] }}
              />
              <span className="text-fresh-secondary">
                {item.label} {percent}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
