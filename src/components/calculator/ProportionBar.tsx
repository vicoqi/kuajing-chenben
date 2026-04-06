"use client";

import type { BreakdownItem } from "@/types";

const COLORS = ["#3b82f6", "#60a5fa", "#f59e0b", "#ef4444", "#8b5cf6", "#14b8a6"];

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
      <div className="flex w-full h-6 rounded-xl overflow-hidden">
        {breakdown.map((item, i) => {
          const percent = (item.amountEUR / total) * 100;
          if (percent <= 0) return null;
          return (
            <div
              key={i}
              className="h-full transition-all duration-300"
              style={{
                width: `${percent}%`,
                backgroundColor: COLORS[i % COLORS.length],
              }}
            />
          );
        })}
      </div>
      <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1">
        {breakdown.map((item, i) => {
          const percent = total > 0 ? ((item.amountEUR / total) * 100).toFixed(1) : "0.0";
          return (
            <div key={i} className="flex items-center gap-1.5 text-xs">
              <span
                className="w-2.5 h-2.5 rounded-full inline-block"
                style={{ backgroundColor: COLORS[i % COLORS.length] }}
              />
              <span className="text-apple-secondary">
                {item.label} {percent}%
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
