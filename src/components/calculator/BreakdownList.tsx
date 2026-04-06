"use client";

import type { BreakdownItem } from "@/types";

const COLORS = ["#3b82f6", "#60a5fa", "#f59e0b", "#ef4444", "#8b5cf6", "#14b8a6"];

function fmt(n: number): string {
  return n.toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
}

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
                  style={{ backgroundColor: COLORS[i % COLORS.length] }}
                />
              )}
              <span className="text-sm text-apple-text">{item.label}</span>
            </div>
            <span
              className={`text-sm font-mono ${
                colored
                  ? ""
                  : "text-apple-text"
              }`}
              style={colored ? { color: COLORS[i % COLORS.length] } : undefined}
            >
              {item.symbol} {fmt(item.amount)}
            </span>
          </div>
        );
      })}
    </div>
  );
}
