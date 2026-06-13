"use client";

import type { BreakdownItem } from "@/types";
import { CHART_COLORS } from "@/lib/chart-colors";
import { fmtPercent } from "@/lib/format";

interface PieChartProps {
  breakdown: BreakdownItem[];
}

export default function PieChart({ breakdown }: PieChartProps) {
  const total = breakdown.reduce((sum, item) => sum + item.amountEUR, 0);
  if (total === 0) {
    return (
      <div className="text-center text-fresh-secondary py-8 text-sm">
        暂无数据
      </div>
    );
  }

  const slices: { label: string; percent: number; color: string }[] = [];

  breakdown.forEach((item, i) => {
    const percent = item.amountEUR / total;
    slices.push({
      label: item.label,
      percent,
      color: CHART_COLORS[i % CHART_COLORS.length],
    });
  });

  const cx = 100;
  const cy = 100;
  const r = 90;
  let currentAngle = -Math.PI / 2;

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

  const leadSlice = slices[0];

  return (
    <div>
      <svg viewBox="0 0 200 200" className="mx-auto w-full max-w-[180px]">
        {paths.map((d, i) => (
          <path
            key={i}
            d={d}
            fill={CHART_COLORS[i % CHART_COLORS.length]}
            stroke="white"
            strokeWidth="1.5"
          />
        ))}
        <circle cx="100" cy="100" r="38" fill="white" />
        {leadSlice && (
          <>
            <text
              x="100"
              y="94"
              textAnchor="middle"
              className="fill-[var(--color-fresh-secondary)] text-[9px]"
            >
              最大占比
            </text>
            <text
              x="100"
              y="111"
              textAnchor="middle"
              className="fill-[var(--color-fresh-text)] text-[14px] font-semibold"
            >
              {fmtPercent(leadSlice.percent)}
            </text>
          </>
        )}
      </svg>
      <div className="mt-4 space-y-2">
        {slices.map((slice, i) => (
          <div key={i} className="flex items-center justify-between text-sm">
            <div className="flex items-center gap-2">
              <span
                className="w-3 h-3 rounded-full inline-block"
                style={{ backgroundColor: slice.color }}
              />
              <span className="text-fresh-text">{slice.label}</span>
            </div>
            <span className="text-fresh-secondary">
              {fmtPercent(slice.percent)}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
