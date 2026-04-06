"use client";

import type { BreakdownItem } from "@/types";

const COLORS = ["#3b82f6", "#60a5fa", "#f59e0b", "#ef4444", "#8b5cf6", "#14b8a6"];

interface PieChartProps {
  breakdown: BreakdownItem[];
}

function fmt(n: number): string {
  return n.toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
}

export default function PieChart({ breakdown }: PieChartProps) {
  const total = breakdown.reduce((sum, item) => sum + item.amountEUR, 0);
  if (total === 0) {
    return (
      <div className="text-center text-apple-secondary py-8 text-sm">
        暂无数据
      </div>
    );
  }

  const slices: { label: string; percent: number; color: string }[] = [];
  let cumulativePercent = 0;

  breakdown.forEach((item, i) => {
    const percent = item.amountEUR / total;
    slices.push({
      label: item.label,
      percent,
      color: COLORS[i % COLORS.length],
    });
    cumulativePercent += percent;
  });

  // Build SVG path arcs
  const cx = 100;
  const cy = 100;
  const r = 90;
  let currentAngle = -Math.PI / 2; // start from top

  const paths: string[] = [];
  slices.forEach((slice) => {
    if (slice.percent <= 0) return;
    const startAngle = currentAngle;
    const endAngle = currentAngle + slice.percent * 2 * Math.PI;
    const largeArc = slice.percent > 0.5 ? 1 : 0;

    const x1 = cx + r * Math.cos(startAngle);
    const y1 = cy + r * Math.sin(startAngle);
    const x2 = cx + r * Math.cos(endAngle);
    const y2 = cy + r * Math.sin(endAngle);

    const d = [
      `M ${cx} ${cy}`,
      `L ${x1} ${y1}`,
      `A ${r} ${r} 0 ${largeArc} 1 ${x2} ${y2}`,
      "Z",
    ].join(" ");

    paths.push(d);
    currentAngle = endAngle;
  });

  return (
    <div>
      <svg viewBox="0 0 200 200" className="w-full max-w-[200px] mx-auto">
        {paths.map((d, i) => (
          <path
            key={i}
            d={d}
            fill={COLORS[i % COLORS.length]}
            stroke="white"
            strokeWidth="1"
          />
        ))}
      </svg>
      <div className="mt-4 space-y-2">
        {slices.map((slice, i) => (
          <div key={i} className="flex items-center justify-between text-sm">
            <div className="flex items-center gap-2">
              <span
                className="w-3 h-3 rounded-full inline-block"
                style={{ backgroundColor: slice.color }}
              />
              <span className="text-apple-text">{slice.label}</span>
            </div>
            <span className="text-apple-secondary">
              {(slice.percent * 100).toFixed(1)}%
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
