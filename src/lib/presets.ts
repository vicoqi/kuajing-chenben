import type { CalculationInput } from "@/types";

export interface Preset {
  id: string;
  label: string;
  icon: string;
  overrides: Partial<CalculationInput>;
}

export const PRESETS: Preset[] = [
  {
    id: "indie_postal",
    label: "独立站小包直邮",
    icon: "📮",
    overrides: {
      taxMode: "arrival",
      dutyMode: "policy",
      paymentMethod: "stripe_cards",
      clearanceProvider: "postal",
    },
  },
  {
    id: "marketplace_ioss",
    label: "平台 IOSS 发货",
    icon: "🛒",
    overrides: {
      taxMode: "ioss",
      dutyMode: "policy",
      paymentMethod: "credit_card",
      clearanceProvider: "policy_default",
    },
  },
  {
    id: "high_value",
    label: "高客单商品",
    icon: "💎",
    overrides: {
      taxMode: "arrival",
      dutyMode: "hs_code",
      paymentMethod: "stripe_cards",
      clearanceProvider: "express",
    },
  },
];
