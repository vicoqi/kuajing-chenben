import type { BreakdownItem } from "@/types";

export interface FlowStage {
  id: string;
  label: string;
  icon: string;
  /** Indices into the flat 7-item breakdown array from calculator.ts:
   *  [0]商品价值 [1]物流 [2]关税 [3]VAT [4]清关费 [5]支付 [6]其他.
   *  Empty = a real-world stage whose cost has no separate input (included elsewhere). */
  itemIndices: number[];
  /** Shown when the stage has no own cost (itemIndices empty). */
  includedNote?: string;
}

// The physical cross-border fulfillment chain a parcel travels,
// left to right. Maps each stage to the calculator's cost items where they land.
export const FLOW_STAGES: FlowStage[] = [
  { id: "product", label: "商品", icon: "🛍️", itemIndices: [0] },
  {
    id: "warehouse",
    label: "货代仓",
    icon: "🏭",
    itemIndices: [],
    includedNote: "商品运至货代仓的国内运输及仓储费通常已含在货代物流报价中，未单独核算。",
  },
  {
    id: "export_decl",
    label: "报关",
    icon: "📋",
    itemIndices: [],
    includedNote: "出口报关费通常已含在货代/物流报价中，未单独核算。",
  },
  { id: "first_mile", label: "头程", icon: "✈️", itemIndices: [1] },
  { id: "clearance", label: "清关", icon: "🛃", itemIndices: [2, 3, 4] },
  {
    id: "last_mile",
    label: "尾程",
    icon: "🚚",
    itemIndices: [],
    includedNote: "尾程派送费已含在头程物流成本中，未单独核算。",
  },
  { id: "settlement", label: "结算", icon: "💳", itemIndices: [5, 6] },
];

export interface StageTotal {
  stage: FlowStage;
  totalEUR: number;
  totalInCurrency: number;
  items: BreakdownItem[];
  isIncluded: boolean;
}

export function computeStageTotals(breakdown: BreakdownItem[]): StageTotal[] {
  return FLOW_STAGES.map((stage) => {
    const items = stage.itemIndices
      .map((i) => breakdown[i])
      .filter((item): item is BreakdownItem => Boolean(item));
    const isIncluded = items.length === 0;
    return {
      stage,
      items,
      isIncluded,
      totalEUR: items.reduce((sum, item) => sum + item.amountEUR, 0),
      totalInCurrency: items.reduce((sum, item) => sum + item.amount, 0),
    };
  });
}
