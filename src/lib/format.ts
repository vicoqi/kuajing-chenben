import type { Currency, Confidence } from "@/types";

export function findSymbol(currencies: Currency[], code: string): string {
  return currencies.find((c) => c.code === code)?.symbol || code;
}

export function fmt(n: number): string {
  return n.toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
}

export const CONFIDENCE_META: Record<
  Confidence,
  { icon: string; label: string; color: string }
> = {
  high: { icon: "✓", label: "高", color: "text-green-600" },
  medium: { icon: "◐", label: "中", color: "text-amber-600" },
  low: { icon: "◑", label: "低", color: "text-red-500" },
};

export function fmtPercent(ratio: number): string {
  return (ratio * 100).toFixed(1) + "%";
}

export function formatDateCN(dateStr: string, fallback = "-"): string {
  if (!dateStr) return fallback;
  const parts = dateStr.split("-");
  if (parts.length !== 3) return dateStr;
  return `${parts[0]}年${parts[1]}月${parts[2]}日`;
}

export function getTaxDutyLabels(result: {
  taxMode: string;
  dutyMode: string;
  dutyRate: number;
  hsMatchedPrefix?: string | null;
  hsCode?: string;
}) {
  const taxModeLabel = result.taxMode === "ioss" ? "IOSS" : "到岸";
  const dutyModeLabel =
    result.dutyMode === "manual_rate"
      ? "手动税率"
      : result.dutyMode === "hs_code"
      ? "HS编码"
      : "按政策";
  const dutyDetail =
    result.dutyMode === "manual_rate"
      ? `${(result.dutyRate * 100).toFixed(2)}%`
      : result.dutyMode === "hs_code"
      ? result.hsMatchedPrefix
        ? `HS ${result.hsMatchedPrefix}`
        : result.hsCode || "未匹配到税率"
      : "按当前政策规则";
  return { taxModeLabel, dutyModeLabel, dutyDetail };
}
