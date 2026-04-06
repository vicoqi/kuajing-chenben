# 跨境卖家价格核算器 - 全栈重构实现计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Refactor the static HTML/CSS/JS calculator into a Next.js fullstack app with Prisma+SQLite backend, admin panel for rules management, and responsive Apple-style UI.

**Architecture:** Next.js App Router handles both user-facing calculator pages and admin CRUD pages. Prisma ORM stores rule configurations as JSON blobs in SQLite. The existing calculator logic is ported to TypeScript as a pure function library, consumed by both API routes and client components.

**Tech Stack:** Next.js 14 (App Router), TypeScript, Prisma (SQLite), Tailwind CSS, React

---

## File Map

### New files to create:

| File | Responsibility |
|------|----------------|
| `package.json` | Project dependencies and scripts |
| `next.config.js` | Next.js configuration |
| `tsconfig.json` | TypeScript configuration |
| `tailwind.config.ts` | Tailwind theme (Apple colors) |
| `postcss.config.js` | PostCSS for Tailwind |
| `prisma/schema.prisma` | RuleConfig data model |
| `prisma/seed.ts` | Import existing rules.json into DB |
| `src/lib/prisma.ts` | Prisma client singleton |
| `src/lib/calculator.ts` | Core calculation engine (ported from JS) |
| `src/lib/rates.ts` | Exchange rate service (ported from JS) |
| `src/types/index.ts` | Shared TypeScript type definitions |
| `src/app/layout.tsx` | Root layout with Tailwind + global styles |
| `src/app/page.tsx` | Calculator page (client component) |
| `src/app/api/rules/route.ts` | Rules CRUD API (GET active, PUT update) |
| `src/app/api/rules/history/route.ts` | Rules history API (GET all versions) |
| `src/app/api/rules/[id]/route.ts` | Single rule API (GET by id) |
| `src/app/api/rules/[id]/rollback/route.ts` | Rollback API (POST) |
| `src/app/api/calculate/route.ts` | Calculate API |
| `src/app/api/rates/route.ts` | Exchange rates API |
| `src/components/calculator/InputForm.tsx` | Calculator input form |
| `src/components/calculator/ResultPanel.tsx` | Result display with tabs |
| `src/components/calculator/PieChart.tsx` | SVG pie chart |
| `src/components/calculator/ProportionBar.tsx` | Cost proportion bar |
| `src/components/calculator/BreakdownList.tsx` | Line-item breakdown |
| `src/components/calculator/FloatingCard.tsx` | Bottom floating price card |
| `src/app/admin/layout.tsx` | Admin layout with sidebar nav |
| `src/app/admin/page.tsx` | Admin dashboard |
| `src/app/admin/rules/page.tsx` | Rules editor (tabbed sections) |
| `src/app/admin/history/page.tsx` | Version history + rollback |
| `src/middleware.ts` | Simple password protection for /admin |
| `__tests__/calculator.test.ts` | Calculator unit tests |
| `__tests__/rates.test.ts` | Rates service unit tests |

### Existing files preserved (read-only reference):

| File | Purpose |
|------|---------|
| `data/rules.json` | Source data for DB seed |
| `js/calculator.js` | Reference for TS port |
| `js/rates.js` | Reference for TS port |
| `js/app.js` | Reference for component logic |
| `index.html` | Reference for UI structure |
| `css/style.css` | Reference for visual design |

---

## Phase 1: Project Scaffolding

### Task 1: Initialize Next.js Project

**Files:**
- Create: `package.json`, `next.config.js`, `tsconfig.json`, `tailwind.config.ts`, `postcss.config.js`, `.gitignore` (update)

- [ ] **Step 1: Create Next.js app with TypeScript and Tailwind**

```bash
cd /Users/chip/Documents/claude_code_project/kuajing_chenben
npx create-next-app@latest . --typescript --tailwind --eslint --app --src-dir --no-import-alias --use-npm
```

When prompted for overwrite, say yes to proceed. This will scaffold the Next.js project structure alongside existing files.

Expected: Project created with `src/app/` directory, `package.json`, `tsconfig.json`, `tailwind.config.ts`, etc.

- [ ] **Step 2: Verify the dev server starts**

```bash
npm run dev
```

Expected: Server starts at `http://localhost:3000`, shows Next.js default page.

- [ ] **Step 3: Update `.gitignore` to include Next.js + Prisma entries**

Ensure `.gitignore` contains:

```
node_modules/
.next/
prisma/*.db
prisma/*.db-journal
.env
.env.local
```

- [ ] **Step 4: Configure Tailwind with Apple design tokens**

Replace `tailwind.config.ts` content:

```typescript
import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        apple: {
          bg: "#f5f5f7",
          text: "#1d1d1f",
          secondary: "#86868b",
          blue: "#007aff",
          "blue-active": "#0062d6",
        },
      },
      borderRadius: {
        "2xl": "16px",
      },
    },
  },
  plugins: [],
};
export default config;
```

- [ ] **Step 5: Clean up default Next.js files**

Delete `src/app/page.tsx` default content (will be replaced later), and `src/app/globals.css` default styles. Replace `src/app/globals.css` with:

```css
@tailwind base;
@tailwind components;
@tailwind utilities;
```

- [ ] **Step 6: Commit**

```bash
git add package.json package-lock.json next.config.js tsconfig.json tailwind.config.ts postcss.config.js src/ .gitignore
git commit -m "feat: scaffold Next.js project with TypeScript and Tailwind CSS"
```

---

### Task 2: Set Up Prisma with SQLite

**Files:**
- Create: `prisma/schema.prisma`, `src/lib/prisma.ts`

- [ ] **Step 1: Install Prisma**

```bash
npm install prisma --save-dev
npm install @prisma/client
```

Expected: Both packages added to `package.json`.

- [ ] **Step 2: Initialize Prisma with SQLite**

```bash
npx prisma init --datasource-provider sqlite
```

Expected: Creates `prisma/schema.prisma` and `.env` with `DATABASE_URL`.

- [ ] **Step 3: Define the RuleConfig model in `prisma/schema.prisma`**

Replace `prisma/schema.prisma` with:

```prisma
generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider = "sqlite"
  url      = env("DATABASE_URL")
}

model RuleConfig {
  id        String   @id @default(cuid())
  version   String   @unique
  isActive  Boolean  @default(true)
  content   String
  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt
}
```

Note: SQLite does not support a native `Json` type, so we use `String` and serialize/deserialize JSON in application code.

- [ ] **Step 4: Run the first migration**

```bash
npx prisma migrate dev --name init
```

Expected: Migration created in `prisma/migrations/`, SQLite database file created.

- [ ] **Step 5: Create Prisma client singleton at `src/lib/prisma.ts`**

```typescript
import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as unknown as { prisma: PrismaClient };

export const prisma = globalForPrisma.prisma || new PrismaClient();

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;
```

- [ ] **Step 6: Commit**

```bash
git add prisma/ src/lib/prisma.ts .env
git commit -m "feat: set up Prisma with SQLite and RuleConfig model"
```

---

### Task 3: Seed Database from Existing rules.json

**Files:**
- Create: `prisma/seed.ts`
- Modify: `package.json` (add seed script)

- [ ] **Step 1: Install ts-node for seed script**

```bash
npm install ts-node --save-dev
```

- [ ] **Step 2: Create `prisma/seed.ts`**

```typescript
import { PrismaClient } from "@prisma/client";
import { readFileSync } from "fs";
import { join } from "path";

const prisma = new PrismaClient();

async function main() {
  const rulesPath = join(__dirname, "..", "data", "rules.json");
  const rulesContent = readFileSync(rulesPath, "utf-8");
  const rules = JSON.parse(rulesContent);

  const existing = await prisma.ruleConfig.findUnique({
    where: { version: rules.version || "2026-01-01" },
  });

  if (existing) {
    console.log(`Version ${rules.version} already exists, skipping seed.`);
    return;
  }

  await prisma.ruleConfig.create({
    data: {
      version: rules.version || "2026-01-01",
      isActive: true,
      content: rulesContent,
    },
  });

  console.log(`Seeded RuleConfig version ${rules.version}`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
```

- [ ] **Step 3: Add seed config to `package.json`**

Add to `package.json`:

```json
{
  "prisma": {
    "seed": "ts-node --compiler-options {\"module\":\"commonjs\"} prisma/seed.ts"
  }
}
```

- [ ] **Step 4: Run the seed**

```bash
npx prisma db seed
```

Expected: `Seeded RuleConfig version 2026-01-01`

- [ ] **Step 5: Verify seed via Prisma Studio**

```bash
npx prisma studio
```

Expected: Opens browser at `http://localhost:5555`, showing 1 record in `RuleConfig` table with version "2026-01-01" and `isActive: true`.

- [ ] **Step 6: Commit**

```bash
git add prisma/seed.ts package.json package-lock.json
git commit -m "feat: add database seed from existing rules.json"
```

---

## Phase 2: Core Libraries (TypeScript Port)

### Task 4: Define Shared Types

**Files:**
- Create: `src/types/index.ts`

- [ ] **Step 1: Create `src/types/index.ts`**

```typescript
export interface Country {
  code: string;
  name: string;
  flag: string;
  vat: number;
}

export interface Currency {
  code: string;
  name: string;
  symbol: string;
}

export interface PaymentMethod {
  id: string;
  name: string;
  rate: number;
  checkoutRate: number;
  importTaxRate: number;
}

export interface TaxMode {
  id: string;
  name: string;
}

export interface DutyMode {
  id: string;
  name: string;
}

export interface ClearanceProvider {
  id: string;
  name: string;
  description?: string;
  arrivalFeeEUR?: number;
  iossFeeEUR?: number;
  followPolicy?: boolean;
}

export interface PolicyTimeline {
  effectiveFrom: string;
  effectiveTo?: string;
  thresholdBasis: string;
  dutyThresholdEUR: number;
  dutyRateAboveThreshold: number;
  dutyBaseIncludesShipping: boolean;
  smallParcelMaxItemValueEUR: number;
  smallParcelFixedDutyEUR: number;
  customsClearanceFeeArrivalEUR: number;
  customsClearanceFeeIossEUR: number;
  vatBaseIncludesCustomsClearanceFee: boolean;
}

export interface HsDutyRates {
  [prefix: string]: number;
}

export interface FallbackRates {
  [currencyCode: string]: number;
}

export interface RulesConfig {
  version: string;
  countries: Country[];
  currencies: Currency[];
  paymentMethods: PaymentMethod[];
  taxModes: TaxMode[];
  dutyModes: DutyMode[];
  clearanceProviders: ClearanceProvider[];
  hsDutyRates: HsDutyRates;
  dutyThresholdEUR: number;
  dutyRate: number;
  customsFeeEUR: number;
  policyTimeline: PolicyTimeline[];
  fallbackRates: FallbackRates;
}

export interface CalculateParams {
  rules: RulesConfig;
  itemValue: number;
  shipping: number;
  currency: string;
  country: string;
  paymentMethod: string;
  taxMode: string;
  dutyMode: string;
  manualDutyRate?: string | number;
  hsCode?: string;
  clearanceProvider: string;
  calculationDate: string;
  rates: FallbackRates;
}

export interface BreakdownItem {
  label: string;
  amountEUR: number;
  amount: number;
  currency: string;
  symbol: string;
}

export interface CalculateResult {
  declaredEUR: number;
  itemValueEUR: number;
  shippingEUR: number;
  thresholdBasis: string;
  thresholdBasisValueEUR: number;
  dutyBaseEUR: number;
  dutyAdValoremEUR: number;
  dutyFixedEUR: number;
  dutyRate: number;
  dutyRateSource: string;
  manualDutyRate: number | null;
  hsCode: string;
  hsMatchedPrefix: string | null;
  vatBaseEUR: number;
  duty: number;
  customsFee: number;
  vat: number;
  vatRate: number;
  paymentCostEUR: number;
  totalEUR: number;
  totalInCurrency: number;
  currency: string;
  symbol: string;
  taxMode: string;
  dutyMode: string;
  clearanceProvider: string;
  clearanceProviderName: string;
  calculationDate: string;
  policy: Partial<PolicyTimeline>;
  breakdown: BreakdownItem[];
}
```

- [ ] **Step 2: Commit**

```bash
git add src/types/index.ts
git commit -m "feat: add shared TypeScript type definitions"
```

---

### Task 5: Port Calculator Engine to TypeScript

**Files:**
- Create: `src/lib/calculator.ts`, `__tests__/calculator.test.ts`

- [ ] **Step 1: Write calculator tests at `__tests__/calculator.test.ts`**

```typescript
import { calculate } from "../src/lib/calculator";
import type { RulesConfig, FallbackRates } from "../src/types";
import rulesJson from "../data/rules.json";

const rules = rulesJson as unknown as RulesConfig;
const rates: FallbackRates = rules.fallbackRates;

describe("calculator", () => {
  it("calculates basic CNY item with arrival tax mode", () => {
    const result = calculate({
      rules,
      itemValue: 100,
      shipping: 0,
      currency: "CNY",
      country: "DE",
      paymentMethod: "credit_card",
      taxMode: "arrival",
      dutyMode: "policy",
      clearanceProvider: "policy_default",
      calculationDate: "2026-03-01",
      rates,
    });

    expect(result.totalEUR).toBeGreaterThan(0);
    expect(result.currency).toBe("CNY");
    expect(result.breakdown).toHaveLength(6);
    expect(result.vatRate).toBe(0.19);
  });

  it("returns zero duty when item below threshold in pre-July policy", () => {
    const result = calculate({
      rules,
      itemValue: 50,
      shipping: 10,
      currency: "EUR",
      country: "DE",
      paymentMethod: "credit_card",
      taxMode: "arrival",
      dutyMode: "policy",
      clearanceProvider: "policy_default",
      calculationDate: "2026-03-01",
      rates,
    });

    expect(result.dutyAdValoremEUR).toBe(0);
  });

  it("applies fixed duty for small parcels in post-July policy", () => {
    const result = calculate({
      rules,
      itemValue: 50,
      shipping: 10,
      currency: "EUR",
      country: "DE",
      paymentMethod: "credit_card",
      taxMode: "arrival",
      dutyMode: "policy",
      clearanceProvider: "policy_default",
      calculationDate: "2026-08-01",
      rates,
    });

    expect(result.dutyFixedEUR).toBe(2);
  });

  it("uses manual duty rate when dutyMode is manual_rate", () => {
    const result = calculate({
      rules,
      itemValue: 200,
      shipping: 20,
      currency: "EUR",
      country: "DE",
      paymentMethod: "credit_card",
      taxMode: "arrival",
      dutyMode: "manual_rate",
      manualDutyRate: "10",
      clearanceProvider: "policy_default",
      calculationDate: "2026-03-01",
      rates,
    });

    expect(result.dutyRate).toBe(0.10);
    expect(result.dutyRateSource).toBe("manual_rate");
  });

  it("matches HS code duty rate", () => {
    const result = calculate({
      rules,
      itemValue: 200,
      shipping: 20,
      currency: "EUR",
      country: "DE",
      paymentMethod: "credit_card",
      taxMode: "arrival",
      dutyMode: "hs_code",
      hsCode: "420200",
      clearanceProvider: "policy_default",
      calculationDate: "2026-03-01",
      rates,
    });

    expect(result.dutyRate).toBe(0.08);
    expect(result.dutyRateSource).toBe("hs_code");
    expect(result.hsMatchedPrefix).toBe("4202");
  });

  it("uses IOSS tax mode correctly", () => {
    const result = calculate({
      rules,
      itemValue: 100,
      shipping: 10,
      currency: "EUR",
      country: "DE",
      paymentMethod: "credit_card",
      taxMode: "ioss",
      dutyMode: "policy",
      clearanceProvider: "policy_default",
      calculationDate: "2026-03-01",
      rates,
    });

    expect(result.taxMode).toBe("ioss");
    expect(result.customsFee).toBe(0);
  });
});
```

- [ ] **Step 2: Install Jest and configure**

```bash
npm install --save-dev jest ts-jest @types/jest
```

Create `jest.config.js`:

```javascript
/** @type {import('ts-jest').JestConfigWithTsJest} */
module.exports = {
  preset: "ts-jest",
  testEnvironment: "node",
  moduleNameMapper: {
    "^@/(.*)$": "<rootDir>/src/$1",
  },
};
```

- [ ] **Step 3: Run tests to verify they fail**

```bash
npx jest __tests__/calculator.test.ts
```

Expected: FAIL — `Cannot find module '../src/lib/calculator'`

- [ ] **Step 4: Create `src/lib/calculator.ts`**

Port the existing `js/calculator.js` to TypeScript:

```typescript
import type {
  CalculateParams,
  CalculateResult,
  PolicyTimeline,
  HsDutyRates,
} from "../types";

function isNumber(value: unknown): value is number {
  return typeof value === "number" && isFinite(value);
}

function asNumber(value: unknown, fallback: number): number {
  return isNumber(value) ? value : fallback;
}

function todayISODate(): string {
  return new Date().toISOString().slice(0, 10);
}

function resolvePolicy(
  policyTimeline: PolicyTimeline[],
  calculationDate: string
): Partial<PolicyTimeline> {
  const timeline = policyTimeline || [];
  if (!timeline.length) return {};

  const date = calculationDate || todayISODate();
  let matched: PolicyTimeline | null = null;

  for (const policy of timeline) {
    const from = policy.effectiveFrom || "0000-01-01";
    const to = policy.effectiveTo || "9999-12-31";
    if (date >= from && date <= to) {
      if (!matched || from > (matched.effectiveFrom || "0000-01-01")) {
        matched = policy;
      }
    }
  }

  if (matched) return matched;

  let latestBefore: PolicyTimeline | null = null;
  for (const policy of timeline) {
    const from = policy.effectiveFrom || "0000-01-01";
    if (from <= date) {
      if (
        !latestBefore ||
        from > (latestBefore.effectiveFrom || "0000-01-01")
      ) {
        latestBefore = policy;
      }
    }
  }

  return latestBefore || timeline[0] || {};
}

function parseRate(value: unknown): number | null {
  if (isNumber(value)) return value;
  if (typeof value === "string" && value.trim() !== "") {
    const parsed = parseFloat(value);
    if (isFinite(parsed)) return parsed;
  }
  return null;
}

function normalizeRateInput(value: unknown): number | null {
  const parsed = parseRate(value);
  if (!isNumber(parsed)) return null;
  const normalized = parsed > 1 ? parsed / 100 : parsed;
  if (normalized < 0) return 0;
  return normalized;
}

function normalizeHsCode(value: unknown): string {
  return String(value || "").replace(/\D/g, "");
}

function resolveHSDutyRate(
  hsDutyRates: HsDutyRates,
  hsCode: string
): { rate: number | null; hsCode: string; matchedPrefix: string | null } {
  const normalizedCode = normalizeHsCode(hsCode);
  if (!normalizedCode || !hsDutyRates) {
    return { rate: null, hsCode: normalizedCode, matchedPrefix: null };
  }

  for (let len = Math.min(10, normalizedCode.length); len >= 2; len--) {
    const prefix = normalizedCode.slice(0, len);
    const rate = normalizeRateInput(hsDutyRates[prefix]);
    if (isNumber(rate)) {
      return { rate, hsCode: normalizedCode, matchedPrefix: prefix };
    }
  }

  return { rate: null, hsCode: normalizedCode, matchedPrefix: null };
}

function resolveDutyMode(dutyMode: string): string {
  if (dutyMode === "manual_rate" || dutyMode === "hs_code") return dutyMode;
  return "policy";
}

export function calculate(params: CalculateParams): CalculateResult {
  const rules = params.rules;
  const itemValue = params.itemValue || 0;
  const shipping = params.shipping || 0;
  const currency = params.currency;
  const country = params.country;
  const paymentMethod = params.paymentMethod;
  const taxMode = params.taxMode || "arrival";
  const dutyMode = resolveDutyMode(params.dutyMode);
  const manualDutyRateInput = params.manualDutyRate;
  const hsCodeInput = params.hsCode || "";
  const clearanceProvider = params.clearanceProvider || "policy_default";
  const calculationDate = params.calculationDate || todayISODate();
  const rates = params.rates;

  const policy = resolvePolicy(rules.policyTimeline, calculationDate);

  const countries = rules.countries || [];
  const paymentMethods = rules.paymentMethods || [];
  const currencies = rules.currencies || [];
  const clearanceProviders = rules.clearanceProviders || [];

  const countryConfig = countries.find((c) => c.code === country);
  const vatRate = countryConfig ? countryConfig.vat : 0.2;

  const paymentConfig = paymentMethods.find((p) => p.id === paymentMethod);
  const paymentRate = asNumber(paymentConfig?.rate, 0.015);
  const checkoutRate = asNumber(paymentConfig?.checkoutRate, paymentRate);
  const importTaxRate = asNumber(paymentConfig?.importTaxRate, paymentRate);

  const currencyConfig = currencies.find((c) => c.code === currency);
  const symbol = currencyConfig ? currencyConfig.symbol : "";

  let eurRate = rates[currency] || 1;
  if (eurRate <= 0) eurRate = 1;

  const itemValueEUR = itemValue / eurRate;
  const shippingEUR = shipping / eurRate;
  const declaredEUR = itemValueEUR + shippingEUR;

  const dutyThresholdEUR = asNumber(
    policy.dutyThresholdEUR,
    asNumber(rules.dutyThresholdEUR, 150)
  );
  const policyDutyRate = asNumber(
    policy.dutyRateAboveThreshold,
    asNumber(rules.dutyRate, 0.05)
  );
  const manualDutyRate = normalizeRateInput(manualDutyRateInput);
  const hsDutyMatch = resolveHSDutyRate(rules.hsDutyRates || {}, hsCodeInput);

  let dutyRate = policyDutyRate;
  let dutyRateSource = "policy";
  if (dutyMode === "manual_rate") {
    if (isNumber(manualDutyRate)) {
      dutyRate = manualDutyRate;
      dutyRateSource = "manual_rate";
    } else {
      dutyRateSource = "policy_fallback_manual_invalid";
    }
  }
  if (dutyMode === "hs_code") {
    if (isNumber(hsDutyMatch.rate)) {
      dutyRate = hsDutyMatch.rate;
      dutyRateSource = "hs_code";
    } else {
      dutyRateSource = "policy_fallback_hs_not_found";
    }
  }
  if (dutyRate < 0) dutyRate = 0;

  const dutyBaseIncludesShipping = policy.dutyBaseIncludesShipping !== false;
  const dutyBaseEUR = dutyBaseIncludesShipping ? declaredEUR : itemValueEUR;

  const thresholdBasis = policy.thresholdBasis || "item_only";
  const thresholdBasisValueEUR =
    thresholdBasis === "item_plus_shipping" ? declaredEUR : itemValueEUR;

  const dutyAdValoremEUR =
    thresholdBasisValueEUR > dutyThresholdEUR ? dutyBaseEUR * dutyRate : 0;
  let dutyFixedEUR = 0;

  if (
    isNumber(policy.smallParcelFixedDutyEUR) &&
    isNumber(policy.smallParcelMaxItemValueEUR) &&
    policy.smallParcelFixedDutyEUR > 0 &&
    itemValueEUR <= policy.smallParcelMaxItemValueEUR
  ) {
    dutyFixedEUR = policy.smallParcelFixedDutyEUR;
  }
  const duty = dutyAdValoremEUR + dutyFixedEUR;

  let customsFeeArrivalEUR = asNumber(
    policy.customsClearanceFeeArrivalEUR,
    asNumber(rules.customsFeeEUR, 3)
  );
  let customsFeeIossEUR = asNumber(policy.customsClearanceFeeIossEUR, 0);
  const clearanceConfig = clearanceProviders.find(
    (provider) => provider.id === clearanceProvider
  );
  const useProviderOverride =
    clearanceConfig &&
    clearanceConfig.id !== "policy_default" &&
    clearanceConfig.followPolicy !== true;
  if (useProviderOverride) {
    customsFeeArrivalEUR = asNumber(
      clearanceConfig.arrivalFeeEUR,
      customsFeeArrivalEUR
    );
    customsFeeIossEUR = asNumber(
      clearanceConfig.iossFeeEUR,
      customsFeeIossEUR
    );
  }
  const customsFee =
    taxMode === "ioss" ? customsFeeIossEUR : customsFeeArrivalEUR;

  let vatBaseEUR = declaredEUR + duty;
  if (
    taxMode !== "ioss" &&
    policy.vatBaseIncludesCustomsClearanceFee !== false
  ) {
    vatBaseEUR += customsFee;
  }
  const vat = vatBaseEUR * vatRate;

  const checkoutBaseEUR = declaredEUR + (taxMode === "ioss" ? vat : 0);
  const importBaseEUR = duty + customsFee + (taxMode === "arrival" ? vat : 0);
  const paymentCostEUR =
    checkoutBaseEUR * checkoutRate + importBaseEUR * importTaxRate;

  const totalEUR = declaredEUR + duty + customsFee + vat + paymentCostEUR;
  const totalInCurrency = totalEUR * eurRate;

  const dutyInCurrency = duty * eurRate;
  const vatInCurrency = vat * eurRate;
  const customsFeeInCurrency = customsFee * eurRate;
  const paymentCostInCurrency = paymentCostEUR * eurRate;

  const dutyLabel =
    dutyFixedEUR > 0
      ? "欧盟关税（比例 + 固定）"
      : `欧盟关税 (${(dutyRate * 100).toFixed(1)}%)`;
  const vatLabel =
    taxMode === "ioss"
      ? `欧盟增值税 IOSS (${(vatRate * 100).toFixed(0)}%)`
      : `欧盟增值税 (${(vatRate * 100).toFixed(0)}%)`;

  const breakdown = [
    { label: "商品本金", amountEUR: itemValueEUR, amount: itemValue, currency, symbol },
    { label: "国际运费", amountEUR: shippingEUR, amount: shipping, currency, symbol },
    { label: dutyLabel, amountEUR: duty, amount: dutyInCurrency, currency, symbol },
    { label: vatLabel, amountEUR: vat, amount: vatInCurrency, currency, symbol },
    { label: "清关代办费", amountEUR: customsFee, amount: customsFeeInCurrency, currency, symbol },
    { label: "支付与汇损", amountEUR: paymentCostEUR, amount: paymentCostInCurrency, currency, symbol },
  ];

  return {
    declaredEUR,
    itemValueEUR,
    shippingEUR,
    thresholdBasis,
    thresholdBasisValueEUR,
    dutyBaseEUR,
    dutyAdValoremEUR,
    dutyFixedEUR,
    dutyRate,
    dutyRateSource,
    manualDutyRate,
    hsCode: hsDutyMatch.hsCode,
    hsMatchedPrefix: hsDutyMatch.matchedPrefix,
    vatBaseEUR,
    duty,
    customsFee,
    vat,
    vatRate,
    paymentCostEUR,
    totalEUR,
    totalInCurrency,
    currency,
    symbol,
    taxMode,
    dutyMode,
    clearanceProvider,
    clearanceProviderName: clearanceConfig ? clearanceConfig.name : "政策默认",
    calculationDate,
    policy,
    breakdown,
  };
}
```

- [ ] **Step 5: Run tests to verify they pass**

```bash
npx jest __tests__/calculator.test.ts
```

Expected: All 6 tests PASS.

- [ ] **Step 6: Commit**

```bash
git add src/lib/calculator.ts __tests__/calculator.test.ts jest.config.js
git commit -m "feat: port calculator engine to TypeScript with tests"
```

---

### Task 6: Port Exchange Rate Service to TypeScript

**Files:**
- Create: `src/lib/rates.ts`, `__tests__/rates.test.ts`

- [ ] **Step 1: Write rates tests at `__tests__/rates.test.ts`**

```typescript
import { fetchRates, convert } from "../src/lib/rates";
import type { FallbackRates } from "../src/types";

const fallback: FallbackRates = {
  EUR: 1,
  CNY: 7.85,
  USD: 1.08,
  GBP: 0.86,
};

describe("rates", () => {
  it("fetchRates returns fallback rates when API fails", async () => {
    const result = await fetchRates(fallback);
    // In test environment, API may fail — either way we get rates
    expect(result.rates).toBeDefined();
    expect(result.rates.EUR).toBe(1);
  });

  it("convert returns same amount for same currency", () => {
    const amount = convert(100, "EUR", "EUR", fallback);
    expect(amount).toBe(100);
  });

  it("convert EUR to CNY", () => {
    const amount = convert(100, "EUR", "CNY", fallback);
    expect(amount).toBeCloseTo(785, 0);
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

```bash
npx jest __tests__/rates.test.ts
```

Expected: FAIL — `Cannot find module '../src/lib/rates'`

- [ ] **Step 3: Create `src/lib/rates.ts`**

```typescript
import type { FallbackRates } from "../types";

export interface RatesResult {
  rates: FallbackRates;
  isLive: boolean;
}

let cache: FallbackRates | null = null;
let isLiveFlag = false;

export async function fetchRates(
  fallbackRates: FallbackRates
): Promise<RatesResult> {
  if (cache) {
    return { rates: cache, isLive: isLiveFlag };
  }

  const apiKey = process.env.EXCHANGE_RATE_API_KEY || "DEMO_KEY";
  const url = `https://v6.exchangerate-api.com/v6/${apiKey}/latest/EUR`;

  try {
    const response = await fetch(url);
    if (!response.ok) throw new Error(`API response ${response.status}`);
    const data = await response.json();
    if (data.result !== "success") throw new Error(`API error: ${data.result}`);
    cache = data.conversion_rates;
    isLiveFlag = true;
    return { rates: cache!, isLive: true };
  } catch {
    console.warn("汇率 API 请求失败，使用 fallback 汇率");
    cache = fallbackRates;
    isLiveFlag = false;
    return { rates: cache, isLive: false };
  }
}

export function convert(
  amount: number,
  from: string,
  to: string,
  rates: FallbackRates
): number {
  if (from === to) return amount;
  const fromRate = rates[from] || 1;
  const toRate = rates[to] || 1;
  return (amount / fromRate) * toRate;
}

export function clearCache(): void {
  cache = null;
  isLiveFlag = false;
}
```

- [ ] **Step 4: Run tests to verify they pass**

```bash
npx jest __tests__/rates.test.ts
```

Expected: All 3 tests PASS.

- [ ] **Step 5: Commit**

```bash
git add src/lib/rates.ts __tests__/rates.test.ts
git commit -m "feat: port exchange rate service to TypeScript with tests"
```

---

## Phase 3: API Routes

### Task 7: Create Rules API Routes

**Files:**
- Create: `src/app/api/rules/route.ts`, `src/app/api/rules/history/route.ts`, `src/app/api/rules/[id]/route.ts`, `src/app/api/rules/[id]/rollback/route.ts`

- [ ] **Step 1: Create `src/app/api/rules/route.ts` (GET active + PUT update)**

```typescript
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const active = await prisma.ruleConfig.findFirst({
    where: { isActive: true },
    orderBy: { createdAt: "desc" },
  });

  if (!active) {
    return NextResponse.json({ error: "No active config found" }, { status: 404 });
  }

  return NextResponse.json({
    id: active.id,
    version: active.version,
    isActive: active.isActive,
    content: JSON.parse(active.content),
    createdAt: active.createdAt,
    updatedAt: active.updatedAt,
  });
}

export async function PUT(request: NextRequest) {
  const body = await request.json();
  const { version, content } = body;

  if (!version || !content) {
    return NextResponse.json(
      { error: "version and content are required" },
      { status: 400 }
    );
  }

  // Deactivate all existing configs
  await prisma.ruleConfig.updateMany({
    where: { isActive: true },
    data: { isActive: false },
  });

  // Create new active config
  const newConfig = await prisma.ruleConfig.create({
    data: {
      version,
      isActive: true,
      content: JSON.stringify(content),
    },
  });

  return NextResponse.json({
    id: newConfig.id,
    version: newConfig.version,
    isActive: newConfig.isActive,
    content: JSON.parse(newConfig.content),
    createdAt: newConfig.createdAt,
    updatedAt: newConfig.updatedAt,
  });
}
```

- [ ] **Step 2: Create `src/app/api/rules/history/route.ts`**

```typescript
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const configs = await prisma.ruleConfig.findMany({
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      version: true,
      isActive: true,
      createdAt: true,
      updatedAt: true,
    },
  });

  return NextResponse.json(configs);
}
```

- [ ] **Step 3: Create `src/app/api/rules/[id]/route.ts`**

```typescript
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const config = await prisma.ruleConfig.findUnique({ where: { id } });

  if (!config) {
    return NextResponse.json({ error: "Config not found" }, { status: 404 });
  }

  return NextResponse.json({
    id: config.id,
    version: config.version,
    isActive: config.isActive,
    content: JSON.parse(config.content),
    createdAt: config.createdAt,
    updatedAt: config.updatedAt,
  });
}
```

- [ ] **Step 4: Create `src/app/api/rules/[id]/rollback/route.ts`**

```typescript
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function POST(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const target = await prisma.ruleConfig.findUnique({ where: { id } });

  if (!target) {
    return NextResponse.json({ error: "Config not found" }, { status: 404 });
  }

  // Deactivate all
  await prisma.ruleConfig.updateMany({
    where: { isActive: true },
    data: { isActive: false },
  });

  // Activate target
  await prisma.ruleConfig.update({
    where: { id },
    data: { isActive: true },
  });

  return NextResponse.json({ success: true, activeVersion: target.version });
}
```

- [ ] **Step 5: Verify APIs work**

```bash
npm run dev &
sleep 3
curl -s http://localhost:3000/api/rules | head -c 200
curl -s http://localhost:3000/api/rules/history | head -c 200
kill %1
```

Expected: GET `/api/rules` returns JSON with version "2026-01-01". GET `/api/rules/history` returns array with 1 item.

- [ ] **Step 6: Commit**

```bash
git add src/app/api/rules/
git commit -m "feat: add rules CRUD API routes"
```

---

### Task 8: Create Calculate and Rates API Routes

**Files:**
- Create: `src/app/api/calculate/route.ts`, `src/app/api/rates/route.ts`

- [ ] **Step 1: Create `src/app/api/calculate/route.ts`**

```typescript
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { calculate } from "@/lib/calculator";
import { fetchRates } from "@/lib/rates";
import type { RulesConfig } from "@/types";

export async function POST(request: NextRequest) {
  const body = await request.json();

  const active = await prisma.ruleConfig.findFirst({
    where: { isActive: true },
    orderBy: { createdAt: "desc" },
  });

  if (!active) {
    return NextResponse.json({ error: "No active rules config" }, { status: 500 });
  }

  const rules = JSON.parse(active.content) as RulesConfig;
  const { rates } = await fetchRates(rules.fallbackRates);

  const result = calculate({
    rules,
    itemValue: body.itemValue || 0,
    shipping: body.shipping || 0,
    currency: body.currency || "CNY",
    country: body.country || "DE",
    paymentMethod: body.paymentMethod || "credit_card",
    taxMode: body.taxMode || "arrival",
    dutyMode: body.dutyMode || "policy",
    manualDutyRate: body.manualDutyRate,
    hsCode: body.hsCode,
    clearanceProvider: body.clearanceProvider || "policy_default",
    calculationDate: body.calculationDate || new Date().toISOString().slice(0, 10),
    rates,
  });

  return NextResponse.json(result);
}
```

- [ ] **Step 2: Create `src/app/api/rates/route.ts`**

```typescript
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { fetchRates } from "@/lib/rates";
import type { RulesConfig } from "@/types";

export async function GET() {
  const active = await prisma.ruleConfig.findFirst({
    where: { isActive: true },
    orderBy: { createdAt: "desc" },
  });

  let fallbackRates = { EUR: 1 };
  if (active) {
    const rules = JSON.parse(active.content) as RulesConfig;
    fallbackRates = rules.fallbackRates || fallbackRates;
  }

  const result = await fetchRates(fallbackRates);
  return NextResponse.json(result);
}
```

- [ ] **Step 3: Commit**

```bash
git add src/app/api/calculate/ src/app/api/rates/
git commit -m "feat: add calculate and rates API routes"
```

---

## Phase 4: Calculator Frontend (React)

### Task 9: Create Root Layout

**Files:**
- Modify: `src/app/layout.tsx`

- [ ] **Step 1: Update `src/app/layout.tsx`**

```tsx
import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "跨境卖家价格核算器",
  description: "全链路成本估算与售价推算",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="zh-CN">
      <body className="bg-apple-bg text-apple-text min-h-screen">
        {children}
      </body>
    </html>
  );
}
```

- [ ] **Step 2: Commit**

```bash
git add src/app/layout.tsx src/app/globals.css
git commit -m "feat: set up root layout with Apple design tokens"
```

---

### Task 10: Build Calculator Input Form Component

**Files:**
- Create: `src/components/calculator/InputForm.tsx`

- [ ] **Step 1: Create `src/components/calculator/InputForm.tsx`**

```tsx
"use client";

import { useState, useCallback } from "react";
import type { RulesConfig } from "@/types";

interface InputFormProps {
  rules: RulesConfig;
  onCalculate: (params: {
    itemValue: number;
    shipping: number;
    currency: string;
    country: string;
    paymentMethod: string;
    taxMode: string;
    dutyMode: string;
    manualDutyRate: string;
    hsCode: string;
    clearanceProvider: string;
    calculationDate: string;
  }) => void;
}

function formatPolicyDate(dateStr: string): string {
  if (!dateStr || dateStr.length < 10) return dateStr || "";
  return `${dateStr.slice(0, 4)}年${dateStr.slice(5, 7)}月${dateStr.slice(8, 10)}日`;
}

export default function InputForm({ rules, onCalculate }: InputFormProps) {
  const [itemValue, setItemValue] = useState("");
  const [shipping, setShipping] = useState("0");
  const [currency, setCurrency] = useState("CNY");
  const [country, setCountry] = useState("DE");
  const [paymentMethod, setPaymentMethod] = useState(
    rules.paymentMethods[0]?.id || "credit_card"
  );
  const [taxMode, setTaxMode] = useState(rules.taxModes[0]?.id || "arrival");
  const [dutyMode, setDutyMode] = useState(rules.dutyModes[0]?.id || "policy");
  const [manualDutyRate, setManualDutyRate] = useState(
    ((rules.dutyRate || 0.05) * 100).toFixed(2)
  );
  const [hsCode, setHsCode] = useState("");
  const [clearanceProvider, setClearanceProvider] = useState(
    rules.clearanceProviders[0]?.id || "policy_default"
  );

  // Default to current policy date
  const today = new Date().toISOString().slice(0, 10);
  const sortedTimeline = [...(rules.policyTimeline || [])].sort(
    (a, b) => (a.effectiveFrom || "").localeCompare(b.effectiveFrom || "")
  );
  const defaultDate = sortedTimeline.reduce((sel, p) => {
    const from = p.effectiveFrom || "0000-01-01";
    const to = p.effectiveTo || "9999-12-31";
    if (today >= from && today <= to) return from;
    if (today >= from) return from;
    return sel;
  }, sortedTimeline[0]?.effectiveFrom || today);

  const [calculationDate, setCalculationDate] = useState(defaultDate);
  const [dutyHelpOpen, setDutyHelpOpen] = useState(false);
  const [clearanceHelpOpen, setClearanceHelpOpen] = useState(false);

  const triggerCalculate = useCallback(() => {
    const val = parseFloat(itemValue) || 0;
    if (val <= 0) return;
    onCalculate({
      itemValue: val,
      shipping: parseFloat(shipping) || 0,
      currency,
      country,
      paymentMethod,
      taxMode,
      dutyMode,
      manualDutyRate,
      hsCode,
      clearanceProvider,
      calculationDate,
    });
  }, [
    itemValue, shipping, currency, country, paymentMethod,
    taxMode, dutyMode, manualDutyRate, hsCode, clearanceProvider,
    calculationDate, onCalculate,
  ]);

  // Auto-calculate on any change
  const handleChange = useCallback(
    (setter: (v: string) => void) => (
      e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>
    ) => {
      setter(e.target.value);
      setTimeout(triggerCalculate, 0);
    },
    [triggerCalculate]
  );

  return (
    <div className="space-y-3">
      {/* Card 1: Item value + shipping */}
      <div className="bg-white rounded-2xl shadow-sm p-5 space-y-4">
        <div>
          <label className="block text-sm font-medium text-apple-text mb-1.5">
            商品价值 <span className="text-red-500">*</span>
          </label>
          <div className="flex gap-2">
            <input
              type="number"
              value={itemValue}
              onChange={handleChange(setItemValue)}
              placeholder="输入金额"
              min="0"
              step="0.01"
              inputMode="decimal"
              className="flex-1 bg-apple-bg rounded-xl px-4 py-3 text-base outline-none focus:ring-2 focus:ring-apple-blue"
            />
            <select
              value={currency}
              onChange={(e) => {
                setCurrency(e.target.value);
                setTimeout(triggerCalculate, 0);
              }}
              className="bg-apple-bg rounded-xl px-3 py-3 text-sm outline-none"
            >
              {rules.currencies.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.symbol} {c.code}
                </option>
              ))}
            </select>
          </div>
        </div>
        <div>
          <label className="block text-sm font-medium text-apple-text mb-1.5">
            国际运费
          </label>
          <div className="flex gap-2 items-center">
            <input
              type="number"
              value={shipping}
              onChange={handleChange(setShipping)}
              placeholder="选填，默认 0"
              min="0"
              step="0.01"
              inputMode="decimal"
              className="flex-1 bg-apple-bg rounded-xl px-4 py-3 text-base outline-none focus:ring-2 focus:ring-apple-blue"
            />
            <span className="text-sm text-apple-secondary px-2">{currency}</span>
          </div>
        </div>
      </div>

      {/* Card 2: Country + Policy date */}
      <div className="bg-white rounded-2xl shadow-sm p-5 space-y-4">
        <div>
          <label className="block text-sm font-medium text-apple-text mb-1.5">
            目的国
          </label>
          <select
            value={country}
            onChange={handleChange(setCountry)}
            className="w-full bg-apple-bg rounded-xl px-4 py-3 text-base outline-none"
          >
            {rules.countries.map((c) => (
              <option key={c.code} value={c.code}>
                {c.flag} {c.name} (VAT {(c.vat * 100).toFixed(0)}%)
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-sm font-medium text-apple-text mb-1.5">
            政策日期
          </label>
          <select
            value={calculationDate}
            onChange={handleChange(setCalculationDate)}
            className="w-full bg-apple-bg rounded-xl px-4 py-3 text-base outline-none"
          >
            {sortedTimeline.map((p) => (
              <option key={p.effectiveFrom} value={p.effectiveFrom}>
                {p.effectiveTo
                  ? `${formatPolicyDate(p.effectiveFrom)} - ${formatPolicyDate(p.effectiveTo)} 政策`
                  : `${formatPolicyDate(p.effectiveFrom)} 起政策`}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Card 3: Payment, Tax, Duty, Clearance */}
      <div className="bg-white rounded-2xl shadow-sm p-5 space-y-4">
        <div>
          <label className="block text-sm font-medium text-apple-text mb-1.5">
            支付渠道
          </label>
          <select
            value={paymentMethod}
            onChange={handleChange(setPaymentMethod)}
            className="w-full bg-apple-bg rounded-xl px-4 py-3 text-base outline-none"
          >
            {rules.paymentMethods.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} ({(p.rate * 100).toFixed(1)}%)
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-sm font-medium text-apple-text mb-1.5">
            税务模式
          </label>
          <select
            value={taxMode}
            onChange={handleChange(setTaxMode)}
            className="w-full bg-apple-bg rounded-xl px-4 py-3 text-base outline-none"
          >
            {rules.taxModes.map((m) => (
              <option key={m.id} value={m.id}>{m.name}</option>
            ))}
          </select>
        </div>

        <div>
          <div className="flex items-center gap-2 mb-1.5">
            <label className="text-sm font-medium text-apple-text">关税模式</label>
            <button
              type="button"
              onClick={() => setDutyHelpOpen(!dutyHelpOpen)}
              className="w-5 h-5 rounded-full bg-apple-secondary/20 text-apple-secondary text-xs flex items-center justify-center"
            >
              ?
            </button>
          </div>
          {dutyHelpOpen && (
            <div className="bg-apple-bg rounded-xl p-3 mb-2 text-sm text-apple-secondary space-y-1">
              <div>按政策估算：使用当前政策日期对应规则自动计算。</div>
              <div>手动输入关税率：按你输入税率覆盖政策税率。</div>
              <div>按 HS Code 估算：按 HS 编码前缀匹配关税率，未命中回退政策。</div>
            </div>
          )}
          <select
            value={dutyMode}
            onChange={(e) => {
              setDutyMode(e.target.value);
              setTimeout(triggerCalculate, 0);
            }}
            className="w-full bg-apple-bg rounded-xl px-4 py-3 text-base outline-none"
          >
            {rules.dutyModes.map((m) => (
              <option key={m.id} value={m.id}>{m.name}</option>
            ))}
          </select>
        </div>

        {dutyMode === "manual_rate" && (
          <div>
            <label className="block text-sm font-medium text-apple-text mb-1.5">
              手动关税率 (%)
            </label>
            <input
              type="number"
              value={manualDutyRate}
              onChange={handleChange(setManualDutyRate)}
              min="0"
              step="0.01"
              inputMode="decimal"
              className="w-full bg-apple-bg rounded-xl px-4 py-3 text-base outline-none focus:ring-2 focus:ring-apple-blue"
            />
          </div>
        )}

        {dutyMode === "hs_code" && (
          <div>
            <label className="block text-sm font-medium text-apple-text mb-1.5">
              HS Code
            </label>
            <input
              type="text"
              value={hsCode}
              onChange={handleChange(setHsCode)}
              placeholder="例如 6203 或 851712"
              className="w-full bg-apple-bg rounded-xl px-4 py-3 text-base outline-none focus:ring-2 focus:ring-apple-blue"
            />
          </div>
        )}

        <div>
          <div className="flex items-center gap-2 mb-1.5">
            <label className="text-sm font-medium text-apple-text">清关渠道</label>
            <button
              type="button"
              onClick={() => setClearanceHelpOpen(!clearanceHelpOpen)}
              className="w-5 h-5 rounded-full bg-apple-secondary/20 text-apple-secondary text-xs flex items-center justify-center"
            >
              ?
            </button>
          </div>
          {clearanceHelpOpen && (
            <div className="bg-apple-bg rounded-xl p-3 mb-2 text-sm text-apple-secondary space-y-1">
              <div>说明：渠道只影响清关代办费，不改变关税率与 VAT 税率。</div>
              {rules.clearanceProviders.map((p) => (
                <div key={p.id}>
                  {p.name}：{p.description || ""}
                  {p.arrivalFeeEUR !== undefined &&
                    ` 到件征税清关费 €${p.arrivalFeeEUR?.toFixed(2)}，IOSS 清关费 €${p.iossFeeEUR?.toFixed(2)}。`}
                </div>
              ))}
            </div>
          )}
          <select
            value={clearanceProvider}
            onChange={handleChange(setClearanceProvider)}
            className="w-full bg-apple-bg rounded-xl px-4 py-3 text-base outline-none"
          >
            {rules.clearanceProviders.map((p) => (
              <option key={p.id} value={p.id}>{p.name}</option>
            ))}
          </select>
        </div>
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Commit**

```bash
git add src/components/calculator/InputForm.tsx
git commit -m "feat: build calculator InputForm component"
```

---

### Task 11: Build Result Display Components

**Files:**
- Create: `src/components/calculator/PieChart.tsx`, `src/components/calculator/ProportionBar.tsx`, `src/components/calculator/BreakdownList.tsx`, `src/components/calculator/ResultPanel.tsx`, `src/components/calculator/FloatingCard.tsx`

- [ ] **Step 1: Create `src/components/calculator/PieChart.tsx`**

```tsx
import type { BreakdownItem } from "@/types";

const COLORS = ["#3b82f6", "#60a5fa", "#f59e0b", "#ef4444", "#8b5cf6", "#14b8a6"];

interface PieChartProps {
  breakdown: BreakdownItem[];
}

export default function PieChart({ breakdown }: PieChartProps) {
  const total = breakdown.reduce((sum, item) => sum + item.amountEUR, 0);
  if (total <= 0) return null;

  const svgSize = 200;
  const cx = svgSize / 2;
  const cy = svgSize / 2;
  const r = cx - 10;
  let startAngle = -Math.PI / 2;

  const paths: string[] = [];
  breakdown.forEach((item, i) => {
    const pct = item.amountEUR / total;
    const endAngle = startAngle + pct * 2 * Math.PI;
    const x1 = cx + r * Math.cos(startAngle);
    const y1 = cy + r * Math.sin(startAngle);
    const x2 = cx + r * Math.cos(endAngle);
    const y2 = cy + r * Math.sin(endAngle);
    const largeArc = pct > 0.5 ? 1 : 0;
    if (pct > 0) {
      paths.push(
        `<path d="M${cx},${cy}L${x1.toFixed(2)},${y1.toFixed(2)}A${r},${r} 0 ${largeArc},1 ${x2.toFixed(2)},${y2.toFixed(2)}Z" fill="${COLORS[i]}" />`
      );
    }
    startAngle = endAngle;
  });

  return (
    <div className="flex flex-col sm:flex-row items-center gap-4">
      <svg
        viewBox={`0 0 ${svgSize} ${svgSize}`}
        className="w-40 h-40 flex-shrink-0"
        dangerouslySetInnerHTML={{ __html: paths.join("") }}
      />
      <div className="flex flex-wrap gap-2 text-sm">
        {breakdown.map((item, i) => (
          <span key={i} className="flex items-center gap-1.5">
            <span
              className="w-2.5 h-2.5 rounded-full inline-block"
              style={{ background: COLORS[i] }}
            />
            <span className="text-apple-secondary">
              {item.label} {((item.amountEUR / total) * 100).toFixed(0)}%
            </span>
          </span>
        ))}
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Create `src/components/calculator/ProportionBar.tsx`**

```tsx
import type { BreakdownItem } from "@/types";

const COLORS = ["#3b82f6", "#60a5fa", "#f59e0b", "#ef4444", "#8b5cf6", "#14b8a6"];

interface ProportionBarProps {
  breakdown: BreakdownItem[];
}

export default function ProportionBar({ breakdown }: ProportionBarProps) {
  const total = breakdown.reduce((sum, item) => sum + item.amountEUR, 0);
  if (total <= 0) return null;

  return (
    <div>
      <div className="text-sm font-medium text-apple-text mb-2">成本构成</div>
      <div className="flex h-3 rounded-full overflow-hidden">
        {breakdown.map((item, i) => {
          const pct = (item.amountEUR / total) * 100;
          return (
            <div
              key={i}
              style={{ flex: pct, background: COLORS[i] }}
            />
          );
        })}
      </div>
      <div className="flex flex-wrap gap-x-3 gap-y-1 mt-2 text-xs text-apple-secondary">
        {breakdown.map((item, i) => (
          <span key={i} className="flex items-center gap-1">
            <span
              className="w-2 h-2 rounded-full inline-block"
              style={{ background: COLORS[i] }}
            />
            {item.label} {((item.amountEUR / total) * 100).toFixed(0)}%
          </span>
        ))}
      </div>
    </div>
  );
}
```

- [ ] **Step 3: Create `src/components/calculator/BreakdownList.tsx`**

```tsx
import type { BreakdownItem } from "@/types";

const COLORS = ["#3b82f6", "#60a5fa", "#f59e0b", "#ef4444", "#8b5cf6", "#14b8a6"];

interface BreakdownListProps {
  breakdown: BreakdownItem[];
}

function fmt(n: number): string {
  return n.toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
}

export default function BreakdownList({ breakdown }: BreakdownListProps) {
  return (
    <div className="space-y-3">
      {breakdown.map((item, i) => (
        <div key={i} className="flex justify-between items-center">
          <span className="text-sm text-apple-text">{item.label}</span>
          <span
            className="text-sm font-medium"
            style={i >= 2 ? { color: COLORS[i] } : undefined}
          >
            {item.symbol} {fmt(item.amount)}
          </span>
        </div>
      ))}
    </div>
  );
}
```

- [ ] **Step 4: Create `src/components/calculator/ResultPanel.tsx`**

```tsx
"use client";

import { useState } from "react";
import type { CalculateResult, Currency, FallbackRates } from "@/types";
import PieChart from "./PieChart";
import ProportionBar from "./ProportionBar";
import BreakdownList from "./BreakdownList";

interface ResultPanelProps {
  result: CalculateResult | null;
  rates: FallbackRates;
  currencies: Currency[];
  defaultCurrency: string;
}

const SYMBOL_MAP: Record<string, string> = {
  CNY: "¥", USD: "$", EUR: "€", GBP: "£", JPY: "¥", HKD: "HK$",
};

function fmt(n: number): string {
  return n.toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
}

function getDutySummary(result: CalculateResult): string {
  if (result.dutyMode === "manual_rate") {
    return `手动关税 ${(result.dutyRate * 100).toFixed(1)}%`;
  }
  if (result.dutyMode === "hs_code") {
    if (result.hsMatchedPrefix) {
      return `HS ${result.hsMatchedPrefix} ${(result.dutyRate * 100).toFixed(1)}%`;
    }
    return "HS 未命中，回退政策";
  }
  return `政策关税 ${(result.dutyRate * 100).toFixed(1)}%`;
}

export default function ResultPanel({
  result,
  rates,
  currencies,
  defaultCurrency,
}: ResultPanelProps) {
  const [displayCurrency, setDisplayCurrency] = useState(defaultCurrency);

  if (!result) {
    return (
      <div className="text-center text-apple-secondary py-12">
        请先填写商品价值
      </div>
    );
  }

  const rate = rates[displayCurrency] || 1;
  const symbol = SYMBOL_MAP[displayCurrency] || `${displayCurrency} `;
  const total = result.totalEUR * rate;

  const subParts: string[] = [];
  subParts.push(`≈ €${fmt(result.totalEUR)}`);
  subParts.push(result.taxMode === "ioss" ? "IOSS" : "到件征税");
  subParts.push(getDutySummary(result));
  if (displayCurrency !== "CNY" && rates.CNY) {
    subParts.push(`≈ ¥${fmt(result.totalEUR * rates.CNY)}`);
  }
  if (displayCurrency !== "USD" && rates.USD) {
    subParts.push(`≈ $${fmt(result.totalEUR * rates.USD)}`);
  }

  return (
    <div className="space-y-3">
      {/* Total price card */}
      <div className="bg-white rounded-2xl shadow-sm p-5">
        <div className="flex items-center justify-between mb-2">
          <span className="text-sm text-apple-secondary">售卖价格</span>
          <select
            value={displayCurrency}
            onChange={(e) => setDisplayCurrency(e.target.value)}
            className="bg-apple-bg rounded-lg px-2 py-1 text-sm outline-none"
          >
            {currencies.map((c) => (
              <option key={c.code} value={c.code}>{c.code}</option>
            ))}
          </select>
        </div>
        <div className="text-3xl font-bold text-apple-text">
          {symbol} {fmt(total)}
        </div>
        <div className="text-xs text-apple-secondary mt-1 flex flex-wrap gap-2">
          {subParts.map((part, i) => (
            <span key={i}>{part}</span>
          ))}
        </div>
      </div>

      {/* Pie chart card */}
      <div className="bg-white rounded-2xl shadow-sm p-5">
        <PieChart breakdown={result.breakdown} />
      </div>

      {/* Proportion bar card */}
      <div className="bg-white rounded-2xl shadow-sm p-5">
        <ProportionBar breakdown={result.breakdown} />
      </div>

      {/* Breakdown list card */}
      <div className="bg-white rounded-2xl shadow-sm p-5">
        <BreakdownList breakdown={result.breakdown} />
      </div>
    </div>
  );
}
```

- [ ] **Step 5: Create `src/components/calculator/FloatingCard.tsx`**

```tsx
import type { CalculateResult, FallbackRates } from "@/types";

interface FloatingCardProps {
  result: CalculateResult | null;
  rates: FallbackRates;
  currency: string;
  onViewDetail: () => void;
}

const SYMBOL_MAP: Record<string, string> = {
  CNY: "¥", USD: "$", EUR: "€", GBP: "£", JPY: "¥", HKD: "HK$",
};

function fmt(n: number): string {
  return n.toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
}

export default function FloatingCard({
  result,
  rates,
  currency,
  onViewDetail,
}: FloatingCardProps) {
  const rate = rates[currency] || 1;
  const symbol = SYMBOL_MAP[currency] || `${currency} `;
  const total = result ? result.totalEUR * rate : 0;

  return (
    <div className="fixed bottom-0 left-0 right-0 bg-white shadow-[0_-2px_10px_rgba(0,0,0,0.06)] p-4 z-50">
      <div className="max-w-lg mx-auto flex items-center justify-between">
        <div>
          <div className="text-xs text-apple-secondary">售卖价格</div>
          <div className="text-xl font-bold text-apple-text">
            {result ? `${symbol} ${fmt(total)}` : "--"}
          </div>
        </div>
        <button
          onClick={onViewDetail}
          className="bg-apple-blue text-white px-6 py-2.5 rounded-full text-sm font-medium active:bg-apple-blue-active active:scale-95 transition-all"
        >
          查看明细
        </button>
      </div>
    </div>
  );
}
```

- [ ] **Step 6: Commit**

```bash
git add src/components/calculator/
git commit -m "feat: build calculator result display components"
```

---

### Task 12: Build Calculator Page

**Files:**
- Create: `src/app/page.tsx`

- [ ] **Step 1: Create `src/app/page.tsx`**

```tsx
"use client";

import { useState, useEffect, useCallback } from "react";
import type { RulesConfig, CalculateResult, FallbackRates } from "@/types";
import InputForm from "@/components/calculator/InputForm";
import ResultPanel from "@/components/calculator/ResultPanel";
import FloatingCard from "@/components/calculator/FloatingCard";
import { calculate } from "@/lib/calculator";

export default function CalculatorPage() {
  const [rules, setRules] = useState<RulesConfig | null>(null);
  const [rates, setRates] = useState<FallbackRates>({ EUR: 1 });
  const [isLive, setIsLive] = useState(false);
  const [result, setResult] = useState<CalculateResult | null>(null);
  const [activeTab, setActiveTab] = useState<"input" | "result">("input");
  const [inputCurrency, setInputCurrency] = useState("CNY");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    async function init() {
      try {
        const rulesRes = await fetch("/api/rules");
        const rulesData = await rulesRes.json();
        setRules(rulesData.content);

        const ratesRes = await fetch("/api/rates");
        const ratesData = await ratesRes.json();
        setRates(ratesData.rates);
        setIsLive(ratesData.isLive);
      } catch (err) {
        console.error("初始化失败:", err);
      }
    }
    init();
  }, []);

  const handleCalculate = useCallback(
    (params: {
      itemValue: number;
      shipping: number;
      currency: string;
      country: string;
      paymentMethod: string;
      taxMode: string;
      dutyMode: string;
      manualDutyRate: string;
      hsCode: string;
      clearanceProvider: string;
      calculationDate: string;
    }) => {
      if (!rules) return;
      setInputCurrency(params.currency);
      const res = calculate({
        rules,
        ...params,
        rates,
      });
      setResult(res);
    },
    [rules, rates]
  );

  const handleCopy = useCallback(() => {
    if (!result) return;
    const fmt = (n: number) =>
      n.toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
    const lines = [
      "跨境卖家价格核算",
      `税务模式：${result.taxMode === "ioss" ? "IOSS" : "到件征税"}`,
      `清关渠道：${result.clearanceProviderName}`,
      `政策日期：${result.calculationDate}`,
      "─────────────",
      ...result.breakdown.map(
        (item) => `${item.label}：${item.symbol}${fmt(item.amount)}`
      ),
      "─────────────",
      `到手总价：${result.symbol}${fmt(result.totalInCurrency)} (≈ €${fmt(result.totalEUR)})`,
    ];
    navigator.clipboard.writeText(lines.join("\n")).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  }, [result]);

  if (!rules) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-apple-secondary">加载中...</div>
      </div>
    );
  }

  return (
    <div className="max-w-lg mx-auto px-4 pb-28">
      <header className="py-6 text-center">
        <h1 className="text-2xl font-bold text-apple-text">跨境卖家价格核算</h1>
        <p className="text-sm text-apple-secondary mt-1">
          全链路成本估算与售价推算
        </p>
      </header>

      {!isLive && (
        <div className="bg-yellow-50 text-yellow-700 text-sm rounded-xl px-4 py-2 mb-3">
          汇率数据非实时，使用预设汇率计算
        </div>
      )}

      {/* Tab bar */}
      <div className="flex bg-apple-bg rounded-xl p-1 mb-4">
        <button
          onClick={() => setActiveTab("input")}
          className={`flex-1 py-2 text-sm font-medium rounded-lg transition-all ${
            activeTab === "input"
              ? "bg-white shadow-sm text-apple-text"
              : "text-apple-secondary"
          }`}
        >
          填写
        </button>
        <button
          onClick={() => setActiveTab("result")}
          className={`flex-1 py-2 text-sm font-medium rounded-lg transition-all ${
            activeTab === "result"
              ? "bg-white shadow-sm text-apple-text"
              : "text-apple-secondary"
          }`}
        >
          结果
        </button>
      </div>

      {/* Tab content */}
      {activeTab === "input" && (
        <>
          <InputForm rules={rules} onCalculate={handleCalculate} />
          <FloatingCard
            result={result}
            rates={rates}
            currency={inputCurrency}
            onViewDetail={() => setActiveTab("result")}
          />
        </>
      )}

      {activeTab === "result" && (
        <>
          <ResultPanel
            result={result}
            rates={rates}
            currencies={rules.currencies}
            defaultCurrency={inputCurrency}
          />
          {result && (
            <button
              onClick={handleCopy}
              className="w-full mt-4 bg-apple-bg text-apple-text py-3 rounded-xl text-sm font-medium active:bg-gray-200 transition-all"
            >
              {copied ? "已复制到剪贴板" : "复制明细"}
            </button>
          )}
        </>
      )}
    </div>
  );
}
```

- [ ] **Step 2: Verify calculator page renders**

```bash
npm run dev
```

Open `http://localhost:3000` in browser. Expected: Apple-style calculator with input form, tab switching, and calculation results.

- [ ] **Step 3: Commit**

```bash
git add src/app/page.tsx
git commit -m "feat: build calculator main page with tabs and state management"
```

---

## Phase 5: Admin Panel

### Task 13: Create Admin Layout with Simple Auth Middleware

**Files:**
- Create: `src/middleware.ts`, `src/app/admin/layout.tsx`

- [ ] **Step 1: Add admin password to `.env`**

Add to `.env`:

```
ADMIN_PASSWORD=admin123
```

- [ ] **Step 2: Create `src/middleware.ts`**

```typescript
import { NextRequest, NextResponse } from "next/server";

export function middleware(request: NextRequest) {
  if (!request.nextUrl.pathname.startsWith("/admin")) {
    return NextResponse.next();
  }

  const authCookie = request.cookies.get("admin_auth");
  if (authCookie?.value === "authenticated") {
    return NextResponse.next();
  }

  // Check for login attempt
  if (request.nextUrl.pathname === "/admin/login") {
    return NextResponse.next();
  }

  // Redirect to login
  return NextResponse.redirect(new URL("/admin/login", request.url));
}

export const config = {
  matcher: ["/admin/:path*"],
};
```

- [ ] **Step 3: Create admin login page at `src/app/admin/login/page.tsx`**

```tsx
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function AdminLogin() {
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const router = useRouter();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/admin/auth", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password }),
    });
    if (res.ok) {
      router.push("/admin");
    } else {
      setError("密码错误");
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-apple-bg">
      <div className="bg-white rounded-2xl shadow-sm p-8 w-full max-w-sm">
        <h1 className="text-xl font-bold text-apple-text mb-6 text-center">
          后台管理登录
        </h1>
        <form onSubmit={handleSubmit} className="space-y-4">
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="输入管理密码"
            className="w-full bg-apple-bg rounded-xl px-4 py-3 text-base outline-none focus:ring-2 focus:ring-apple-blue"
          />
          {error && <div className="text-red-500 text-sm">{error}</div>}
          <button
            type="submit"
            className="w-full bg-apple-blue text-white py-3 rounded-xl font-medium active:bg-apple-blue-active transition-all"
          >
            登录
          </button>
        </form>
      </div>
    </div>
  );
}
```

- [ ] **Step 4: Create auth API at `src/app/api/admin/auth/route.ts`**

```typescript
import { NextRequest, NextResponse } from "next/server";

export async function POST(request: NextRequest) {
  const { password } = await request.json();
  const adminPassword = process.env.ADMIN_PASSWORD || "admin123";

  if (password === adminPassword) {
    const response = NextResponse.json({ success: true });
    response.cookies.set("admin_auth", "authenticated", {
      httpOnly: true,
      sameSite: "lax",
      maxAge: 60 * 60 * 24, // 24 hours
    });
    return response;
  }

  return NextResponse.json({ error: "Invalid password" }, { status: 401 });
}
```

- [ ] **Step 5: Create `src/app/admin/layout.tsx`**

```tsx
import Link from "next/link";

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen bg-apple-bg">
      <nav className="bg-white shadow-sm border-b border-gray-100">
        <div className="max-w-5xl mx-auto px-4 flex items-center h-14 gap-6">
          <Link href="/admin" className="font-bold text-apple-text">
            后台管理
          </Link>
          <Link
            href="/admin/rules"
            className="text-sm text-apple-secondary hover:text-apple-text transition-colors"
          >
            规则编辑
          </Link>
          <Link
            href="/admin/history"
            className="text-sm text-apple-secondary hover:text-apple-text transition-colors"
          >
            历史版本
          </Link>
          <div className="flex-1" />
          <Link
            href="/"
            className="text-sm text-apple-blue hover:underline"
          >
            返回计算器
          </Link>
        </div>
      </nav>
      <main className="max-w-5xl mx-auto px-4 py-6">{children}</main>
    </div>
  );
}
```

- [ ] **Step 6: Commit**

```bash
git add src/middleware.ts src/app/admin/ src/app/api/admin/
git commit -m "feat: add admin layout with simple password authentication"
```

---

### Task 14: Build Admin Dashboard

**Files:**
- Create: `src/app/admin/page.tsx`

- [ ] **Step 1: Create `src/app/admin/page.tsx`**

```tsx
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import type { RulesConfig } from "@/types";

interface ConfigSummary {
  id: string;
  version: string;
  isActive: boolean;
  content: RulesConfig;
  createdAt: string;
}

export default function AdminDashboard() {
  const [config, setConfig] = useState<ConfigSummary | null>(null);

  useEffect(() => {
    fetch("/api/rules")
      .then((r) => r.json())
      .then(setConfig)
      .catch(console.error);
  }, []);

  if (!config) {
    return <div className="text-apple-secondary">加载中...</div>;
  }

  const c = config.content;

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold text-apple-text">仪表盘</h1>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <div className="bg-white rounded-2xl shadow-sm p-5">
          <div className="text-sm text-apple-secondary">当前版本</div>
          <div className="text-2xl font-bold text-apple-text mt-1">
            {config.version}
          </div>
          <div className="text-xs text-apple-secondary mt-1">
            更新于 {new Date(config.createdAt).toLocaleString("zh-CN")}
          </div>
        </div>

        <div className="bg-white rounded-2xl shadow-sm p-5">
          <div className="text-sm text-apple-secondary">支持国家</div>
          <div className="text-2xl font-bold text-apple-text mt-1">
            {c.countries.length}
          </div>
        </div>

        <div className="bg-white rounded-2xl shadow-sm p-5">
          <div className="text-sm text-apple-secondary">支付渠道</div>
          <div className="text-2xl font-bold text-apple-text mt-1">
            {c.paymentMethods.length}
          </div>
        </div>

        <div className="bg-white rounded-2xl shadow-sm p-5">
          <div className="text-sm text-apple-secondary">政策时间线</div>
          <div className="text-2xl font-bold text-apple-text mt-1">
            {c.policyTimeline.length} 个阶段
          </div>
        </div>

        <div className="bg-white rounded-2xl shadow-sm p-5">
          <div className="text-sm text-apple-secondary">HS 编码税率</div>
          <div className="text-2xl font-bold text-apple-text mt-1">
            {Object.keys(c.hsDutyRates).length} 条
          </div>
        </div>

        <div className="bg-white rounded-2xl shadow-sm p-5">
          <div className="text-sm text-apple-secondary">清关渠道</div>
          <div className="text-2xl font-bold text-apple-text mt-1">
            {c.clearanceProviders.length}
          </div>
        </div>
      </div>

      <div className="flex gap-3 mt-6">
        <Link
          href="/admin/rules"
          className="bg-apple-blue text-white px-6 py-2.5 rounded-xl text-sm font-medium"
        >
          编辑规则
        </Link>
        <Link
          href="/admin/history"
          className="bg-apple-bg text-apple-text px-6 py-2.5 rounded-xl text-sm font-medium"
        >
          查看历史
        </Link>
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Commit**

```bash
git add src/app/admin/page.tsx
git commit -m "feat: build admin dashboard with config overview"
```

---

### Task 15: Build Admin Rules Editor

**Files:**
- Create: `src/app/admin/rules/page.tsx`

- [ ] **Step 1: Create `src/app/admin/rules/page.tsx`**

```tsx
"use client";

import { useEffect, useState } from "react";
import type { RulesConfig } from "@/types";

const TABS = [
  { id: "countries", label: "国家管理" },
  { id: "currencies", label: "币种管理" },
  { id: "payment", label: "支付渠道" },
  { id: "tax", label: "税务/关税模式" },
  { id: "clearance", label: "清关渠道" },
  { id: "hs", label: "HS 编码税率" },
  { id: "policy", label: "政策时间线" },
];

export default function RulesEditor() {
  const [rules, setRules] = useState<RulesConfig | null>(null);
  const [configId, setConfigId] = useState("");
  const [activeTab, setActiveTab] = useState("countries");
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    fetch("/api/rules")
      .then((r) => r.json())
      .then((data) => {
        setRules(data.content);
        setConfigId(data.id);
      })
      .catch(console.error);
  }, []);

  const handleSave = async () => {
    if (!rules) return;
    setSaving(true);
    setMessage("");
    try {
      const newVersion = new Date().toISOString().slice(0, 19).replace(/[T:]/g, "-");
      const res = await fetch("/api/rules", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ version: newVersion, content: rules }),
      });
      if (res.ok) {
        const data = await res.json();
        setConfigId(data.id);
        setMessage("保存成功！版本: " + data.version);
      } else {
        setMessage("保存失败");
      }
    } catch {
      setMessage("保存失败");
    } finally {
      setSaving(false);
    }
  };

  if (!rules) {
    return <div className="text-apple-secondary">加载中...</div>;
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <h1 className="text-2xl font-bold text-apple-text">规则编辑</h1>
        <button
          onClick={handleSave}
          disabled={saving}
          className="bg-apple-blue text-white px-6 py-2.5 rounded-xl text-sm font-medium disabled:opacity-50"
        >
          {saving ? "保存中..." : "保存"}
        </button>
      </div>

      {message && (
        <div className="bg-green-50 text-green-700 text-sm rounded-xl px-4 py-2 mb-4">
          {message}
        </div>
      )}

      {/* Tabs */}
      <div className="flex overflow-x-auto gap-1 bg-apple-bg rounded-xl p-1 mb-4">
        {TABS.map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`px-3 py-2 text-sm font-medium rounded-lg whitespace-nowrap transition-all ${
              activeTab === tab.id
                ? "bg-white shadow-sm text-apple-text"
                : "text-apple-secondary"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Tab content */}
      <div className="bg-white rounded-2xl shadow-sm p-5">
        {activeTab === "countries" && (
          <CountriesEditor
            countries={rules.countries}
            onChange={(countries) => setRules({ ...rules, countries })}
          />
        )}
        {activeTab === "currencies" && (
          <CurrenciesEditor
            currencies={rules.currencies}
            fallbackRates={rules.fallbackRates}
            onChange={(currencies, fallbackRates) =>
              setRules({ ...rules, currencies, fallbackRates })
            }
          />
        )}
        {activeTab === "payment" && (
          <PaymentEditor
            methods={rules.paymentMethods}
            onChange={(paymentMethods) => setRules({ ...rules, paymentMethods })}
          />
        )}
        {activeTab === "tax" && (
          <TaxModesEditor
            taxModes={rules.taxModes}
            dutyModes={rules.dutyModes}
            onChange={(taxModes, dutyModes) =>
              setRules({ ...rules, taxModes, dutyModes })
            }
          />
        )}
        {activeTab === "clearance" && (
          <ClearanceEditor
            providers={rules.clearanceProviders}
            onChange={(clearanceProviders) =>
              setRules({ ...rules, clearanceProviders })
            }
          />
        )}
        {activeTab === "hs" && (
          <HsEditor
            rates={rules.hsDutyRates}
            onChange={(hsDutyRates) => setRules({ ...rules, hsDutyRates })}
          />
        )}
        {activeTab === "policy" && (
          <PolicyEditor
            timeline={rules.policyTimeline}
            onChange={(policyTimeline) => setRules({ ...rules, policyTimeline })}
          />
        )}
      </div>
    </div>
  );
}

/* --- Sub-editors --- */

function CountriesEditor({
  countries,
  onChange,
}: {
  countries: RulesConfig["countries"];
  onChange: (c: RulesConfig["countries"]) => void;
}) {
  const update = (idx: number, field: string, value: string | number) => {
    const next = [...countries];
    next[idx] = { ...next[idx], [field]: value };
    onChange(next);
  };
  const remove = (idx: number) => onChange(countries.filter((_, i) => i !== idx));
  const add = () =>
    onChange([...countries, { code: "", name: "", flag: "", vat: 0.2 }]);

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-[60px_80px_1fr_80px_40px] gap-2 text-xs font-medium text-apple-secondary">
        <span>国旗</span><span>代码</span><span>名称</span><span>VAT%</span><span></span>
      </div>
      {countries.map((c, i) => (
        <div key={i} className="grid grid-cols-[60px_80px_1fr_80px_40px] gap-2 items-center">
          <input value={c.flag} onChange={(e) => update(i, "flag", e.target.value)}
            className="bg-apple-bg rounded-lg px-2 py-1.5 text-sm" />
          <input value={c.code} onChange={(e) => update(i, "code", e.target.value)}
            className="bg-apple-bg rounded-lg px-2 py-1.5 text-sm" />
          <input value={c.name} onChange={(e) => update(i, "name", e.target.value)}
            className="bg-apple-bg rounded-lg px-2 py-1.5 text-sm" />
          <input type="number" value={(c.vat * 100).toFixed(1)}
            onChange={(e) => update(i, "vat", parseFloat(e.target.value) / 100 || 0)}
            className="bg-apple-bg rounded-lg px-2 py-1.5 text-sm" step="0.1" />
          <button onClick={() => remove(i)} className="text-red-400 text-lg">×</button>
        </div>
      ))}
      <button onClick={add} className="text-apple-blue text-sm font-medium">+ 添加国家</button>
    </div>
  );
}

function CurrenciesEditor({
  currencies,
  fallbackRates,
  onChange,
}: {
  currencies: RulesConfig["currencies"];
  fallbackRates: RulesConfig["fallbackRates"];
  onChange: (c: RulesConfig["currencies"], r: RulesConfig["fallbackRates"]) => void;
}) {
  const update = (idx: number, field: string, value: string) => {
    const next = [...currencies];
    next[idx] = { ...next[idx], [field]: value };
    onChange(next, fallbackRates);
  };
  const updateRate = (code: string, value: number) => {
    onChange(currencies, { ...fallbackRates, [code]: value });
  };
  const remove = (idx: number) => {
    const removed = currencies[idx];
    const nextRates = { ...fallbackRates };
    delete nextRates[removed.code];
    onChange(currencies.filter((_, i) => i !== idx), nextRates);
  };
  const add = () => onChange([...currencies, { code: "", name: "", symbol: "" }], fallbackRates);

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-[80px_1fr_60px_80px_40px] gap-2 text-xs font-medium text-apple-secondary">
        <span>代码</span><span>名称</span><span>符号</span><span>兜底汇率</span><span></span>
      </div>
      {currencies.map((c, i) => (
        <div key={i} className="grid grid-cols-[80px_1fr_60px_80px_40px] gap-2 items-center">
          <input value={c.code} onChange={(e) => update(i, "code", e.target.value)}
            className="bg-apple-bg rounded-lg px-2 py-1.5 text-sm" />
          <input value={c.name} onChange={(e) => update(i, "name", e.target.value)}
            className="bg-apple-bg rounded-lg px-2 py-1.5 text-sm" />
          <input value={c.symbol} onChange={(e) => update(i, "symbol", e.target.value)}
            className="bg-apple-bg rounded-lg px-2 py-1.5 text-sm" />
          <input type="number" value={fallbackRates[c.code] || ""}
            onChange={(e) => updateRate(c.code, parseFloat(e.target.value) || 0)}
            className="bg-apple-bg rounded-lg px-2 py-1.5 text-sm" step="0.01" />
          <button onClick={() => remove(i)} className="text-red-400 text-lg">×</button>
        </div>
      ))}
      <button onClick={add} className="text-apple-blue text-sm font-medium">+ 添加币种</button>
    </div>
  );
}

function PaymentEditor({
  methods,
  onChange,
}: {
  methods: RulesConfig["paymentMethods"];
  onChange: (m: RulesConfig["paymentMethods"]) => void;
}) {
  const update = (idx: number, field: string, value: string | number) => {
    const next = [...methods];
    next[idx] = { ...next[idx], [field]: value };
    onChange(next);
  };
  const remove = (idx: number) => onChange(methods.filter((_, i) => i !== idx));
  const add = () =>
    onChange([...methods, { id: "", name: "", rate: 0.01, checkoutRate: 0.01, importTaxRate: 0.01 }]);

  return (
    <div className="space-y-3">
      {methods.map((m, i) => (
        <div key={i} className="border border-gray-100 rounded-xl p-3 space-y-2">
          <div className="flex gap-2">
            <input value={m.id} onChange={(e) => update(i, "id", e.target.value)}
              placeholder="ID" className="bg-apple-bg rounded-lg px-2 py-1.5 text-sm flex-1" />
            <input value={m.name} onChange={(e) => update(i, "name", e.target.value)}
              placeholder="名称" className="bg-apple-bg rounded-lg px-2 py-1.5 text-sm flex-1" />
            <button onClick={() => remove(i)} className="text-red-400 text-lg">×</button>
          </div>
          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className="text-xs text-apple-secondary">费率%</label>
              <input type="number" value={(m.rate * 100).toFixed(2)}
                onChange={(e) => update(i, "rate", parseFloat(e.target.value) / 100 || 0)}
                className="w-full bg-apple-bg rounded-lg px-2 py-1.5 text-sm" step="0.01" />
            </div>
            <div>
              <label className="text-xs text-apple-secondary">结算费率%</label>
              <input type="number" value={(m.checkoutRate * 100).toFixed(2)}
                onChange={(e) => update(i, "checkoutRate", parseFloat(e.target.value) / 100 || 0)}
                className="w-full bg-apple-bg rounded-lg px-2 py-1.5 text-sm" step="0.01" />
            </div>
            <div>
              <label className="text-xs text-apple-secondary">进口费率%</label>
              <input type="number" value={(m.importTaxRate * 100).toFixed(2)}
                onChange={(e) => update(i, "importTaxRate", parseFloat(e.target.value) / 100 || 0)}
                className="w-full bg-apple-bg rounded-lg px-2 py-1.5 text-sm" step="0.01" />
            </div>
          </div>
        </div>
      ))}
      <button onClick={add} className="text-apple-blue text-sm font-medium">+ 添加支付渠道</button>
    </div>
  );
}

function TaxModesEditor({
  taxModes,
  dutyModes,
  onChange,
}: {
  taxModes: RulesConfig["taxModes"];
  dutyModes: RulesConfig["dutyModes"];
  onChange: (t: RulesConfig["taxModes"], d: RulesConfig["dutyModes"]) => void;
}) {
  return (
    <div className="space-y-6">
      <div>
        <h3 className="text-sm font-medium text-apple-text mb-2">税务模式</h3>
        {taxModes.map((m, i) => (
          <div key={i} className="flex gap-2 mb-2">
            <input value={m.id} onChange={(e) => {
              const next = [...taxModes]; next[i] = { ...next[i], id: e.target.value };
              onChange(next, dutyModes);
            }} className="bg-apple-bg rounded-lg px-2 py-1.5 text-sm w-32" />
            <input value={m.name} onChange={(e) => {
              const next = [...taxModes]; next[i] = { ...next[i], name: e.target.value };
              onChange(next, dutyModes);
            }} className="bg-apple-bg rounded-lg px-2 py-1.5 text-sm flex-1" />
          </div>
        ))}
      </div>
      <div>
        <h3 className="text-sm font-medium text-apple-text mb-2">关税模式</h3>
        {dutyModes.map((m, i) => (
          <div key={i} className="flex gap-2 mb-2">
            <input value={m.id} onChange={(e) => {
              const next = [...dutyModes]; next[i] = { ...next[i], id: e.target.value };
              onChange(taxModes, next);
            }} className="bg-apple-bg rounded-lg px-2 py-1.5 text-sm w-32" />
            <input value={m.name} onChange={(e) => {
              const next = [...dutyModes]; next[i] = { ...next[i], name: e.target.value };
              onChange(taxModes, next);
            }} className="bg-apple-bg rounded-lg px-2 py-1.5 text-sm flex-1" />
          </div>
        ))}
      </div>
    </div>
  );
}

function ClearanceEditor({
  providers,
  onChange,
}: {
  providers: RulesConfig["clearanceProviders"];
  onChange: (p: RulesConfig["clearanceProviders"]) => void;
}) {
  const update = (idx: number, field: string, value: unknown) => {
    const next = [...providers];
    next[idx] = { ...next[idx], [field]: value };
    onChange(next);
  };
  const remove = (idx: number) => onChange(providers.filter((_, i) => i !== idx));
  const add = () =>
    onChange([...providers, { id: "", name: "", description: "", arrivalFeeEUR: 0, iossFeeEUR: 0 }]);

  return (
    <div className="space-y-3">
      {providers.map((p, i) => (
        <div key={i} className="border border-gray-100 rounded-xl p-3 space-y-2">
          <div className="flex gap-2">
            <input value={p.id} onChange={(e) => update(i, "id", e.target.value)}
              placeholder="ID" className="bg-apple-bg rounded-lg px-2 py-1.5 text-sm w-32" />
            <input value={p.name} onChange={(e) => update(i, "name", e.target.value)}
              placeholder="名称" className="bg-apple-bg rounded-lg px-2 py-1.5 text-sm flex-1" />
            <button onClick={() => remove(i)} className="text-red-400 text-lg">×</button>
          </div>
          <input value={p.description || ""} onChange={(e) => update(i, "description", e.target.value)}
            placeholder="描述" className="w-full bg-apple-bg rounded-lg px-2 py-1.5 text-sm" />
          {p.id !== "policy_default" && (
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-xs text-apple-secondary">到件清关费 €</label>
                <input type="number" value={p.arrivalFeeEUR ?? ""}
                  onChange={(e) => update(i, "arrivalFeeEUR", parseFloat(e.target.value) || 0)}
                  className="w-full bg-apple-bg rounded-lg px-2 py-1.5 text-sm" step="0.01" />
              </div>
              <div>
                <label className="text-xs text-apple-secondary">IOSS 清关费 €</label>
                <input type="number" value={p.iossFeeEUR ?? ""}
                  onChange={(e) => update(i, "iossFeeEUR", parseFloat(e.target.value) || 0)}
                  className="w-full bg-apple-bg rounded-lg px-2 py-1.5 text-sm" step="0.01" />
              </div>
            </div>
          )}
        </div>
      ))}
      <button onClick={add} className="text-apple-blue text-sm font-medium">+ 添加渠道</button>
    </div>
  );
}

function HsEditor({
  rates,
  onChange,
}: {
  rates: RulesConfig["hsDutyRates"];
  onChange: (r: RulesConfig["hsDutyRates"]) => void;
}) {
  const entries = Object.entries(rates);
  const updateKey = (oldKey: string, newKey: string) => {
    const next = { ...rates };
    const val = next[oldKey];
    delete next[oldKey];
    next[newKey] = val;
    onChange(next);
  };
  const updateVal = (key: string, val: number) => {
    onChange({ ...rates, [key]: val });
  };
  const remove = (key: string) => {
    const next = { ...rates };
    delete next[key];
    onChange(next);
  };
  const add = () => onChange({ ...rates, "": 0 });

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-[1fr_100px_40px] gap-2 text-xs font-medium text-apple-secondary">
        <span>HS 前缀</span><span>税率%</span><span></span>
      </div>
      {entries.map(([key, val], i) => (
        <div key={i} className="grid grid-cols-[1fr_100px_40px] gap-2 items-center">
          <input value={key} onChange={(e) => updateKey(key, e.target.value)}
            className="bg-apple-bg rounded-lg px-2 py-1.5 text-sm" />
          <input type="number" value={(val * 100).toFixed(1)}
            onChange={(e) => updateVal(key, parseFloat(e.target.value) / 100 || 0)}
            className="bg-apple-bg rounded-lg px-2 py-1.5 text-sm" step="0.1" />
          <button onClick={() => remove(key)} className="text-red-400 text-lg">×</button>
        </div>
      ))}
      <button onClick={add} className="text-apple-blue text-sm font-medium">+ 添加 HS 编码</button>
    </div>
  );
}

function PolicyEditor({
  timeline,
  onChange,
}: {
  timeline: RulesConfig["policyTimeline"];
  onChange: (t: RulesConfig["policyTimeline"]) => void;
}) {
  const update = (idx: number, field: string, value: unknown) => {
    const next = [...timeline];
    next[idx] = { ...next[idx], [field]: value };
    onChange(next);
  };
  const remove = (idx: number) => onChange(timeline.filter((_, i) => i !== idx));
  const add = () =>
    onChange([
      ...timeline,
      {
        effectiveFrom: "",
        thresholdBasis: "item_only",
        dutyThresholdEUR: 150,
        dutyRateAboveThreshold: 0.05,
        dutyBaseIncludesShipping: true,
        smallParcelMaxItemValueEUR: 150,
        smallParcelFixedDutyEUR: 0,
        customsClearanceFeeArrivalEUR: 3,
        customsClearanceFeeIossEUR: 0,
        vatBaseIncludesCustomsClearanceFee: true,
      },
    ]);

  return (
    <div className="space-y-4">
      {timeline.map((p, i) => (
        <div key={i} className="border border-gray-100 rounded-xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-apple-text">
              政策 #{i + 1}
            </span>
            <button onClick={() => remove(i)} className="text-red-400 text-sm">删除</button>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs text-apple-secondary">生效日期</label>
              <input type="date" value={p.effectiveFrom}
                onChange={(e) => update(i, "effectiveFrom", e.target.value)}
                className="w-full bg-apple-bg rounded-lg px-2 py-1.5 text-sm" />
            </div>
            <div>
              <label className="text-xs text-apple-secondary">结束日期</label>
              <input type="date" value={p.effectiveTo || ""}
                onChange={(e) => update(i, "effectiveTo", e.target.value || undefined)}
                className="w-full bg-apple-bg rounded-lg px-2 py-1.5 text-sm" />
            </div>
            <div>
              <label className="text-xs text-apple-secondary">关税起征点 €</label>
              <input type="number" value={p.dutyThresholdEUR}
                onChange={(e) => update(i, "dutyThresholdEUR", parseFloat(e.target.value) || 0)}
                className="w-full bg-apple-bg rounded-lg px-2 py-1.5 text-sm" />
            </div>
            <div>
              <label className="text-xs text-apple-secondary">关税率</label>
              <input type="number" value={(p.dutyRateAboveThreshold * 100).toFixed(1)}
                onChange={(e) => update(i, "dutyRateAboveThreshold", parseFloat(e.target.value) / 100 || 0)}
                className="w-full bg-apple-bg rounded-lg px-2 py-1.5 text-sm" step="0.1" />
            </div>
            <div>
              <label className="text-xs text-apple-secondary">小包裹固定关税 €</label>
              <input type="number" value={p.smallParcelFixedDutyEUR}
                onChange={(e) => update(i, "smallParcelFixedDutyEUR", parseFloat(e.target.value) || 0)}
                className="w-full bg-apple-bg rounded-lg px-2 py-1.5 text-sm" />
            </div>
            <div>
              <label className="text-xs text-apple-secondary">小包裹最大商品价值 €</label>
              <input type="number" value={p.smallParcelMaxItemValueEUR}
                onChange={(e) => update(i, "smallParcelMaxItemValueEUR", parseFloat(e.target.value) || 0)}
                className="w-full bg-apple-bg rounded-lg px-2 py-1.5 text-sm" />
            </div>
            <div>
              <label className="text-xs text-apple-secondary">到件清关费 €</label>
              <input type="number" value={p.customsClearanceFeeArrivalEUR}
                onChange={(e) => update(i, "customsClearanceFeeArrivalEUR", parseFloat(e.target.value) || 0)}
                className="w-full bg-apple-bg rounded-lg px-2 py-1.5 text-sm" />
            </div>
            <div>
              <label className="text-xs text-apple-secondary">IOSS 清关费 €</label>
              <input type="number" value={p.customsClearanceFeeIossEUR}
                onChange={(e) => update(i, "customsClearanceFeeIossEUR", parseFloat(e.target.value) || 0)}
                className="w-full bg-apple-bg rounded-lg px-2 py-1.5 text-sm" />
            </div>
          </div>
          <div className="flex flex-wrap gap-4">
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={p.dutyBaseIncludesShipping}
                onChange={(e) => update(i, "dutyBaseIncludesShipping", e.target.checked)} />
              关税基数含运费
            </label>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={p.vatBaseIncludesCustomsClearanceFee}
                onChange={(e) => update(i, "vatBaseIncludesCustomsClearanceFee", e.target.checked)} />
              VAT 基数含清关费
            </label>
          </div>
        </div>
      ))}
      <button onClick={add} className="text-apple-blue text-sm font-medium">+ 添加政策阶段</button>
    </div>
  );
}
```

- [ ] **Step 2: Commit**

```bash
git add src/app/admin/rules/
git commit -m "feat: build admin rules editor with tabbed sections"
```

---

### Task 16: Build Admin History Page

**Files:**
- Create: `src/app/admin/history/page.tsx`

- [ ] **Step 1: Create `src/app/admin/history/page.tsx`**

```tsx
"use client";

import { useEffect, useState } from "react";

interface HistoryItem {
  id: string;
  version: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export default function HistoryPage() {
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [message, setMessage] = useState("");

  const loadHistory = () => {
    fetch("/api/rules/history")
      .then((r) => r.json())
      .then(setHistory)
      .catch(console.error);
  };

  useEffect(loadHistory, []);

  const handleRollback = async (id: string, version: string) => {
    if (!confirm(`确定回滚到版本 ${version}？`)) return;
    try {
      const res = await fetch(`/api/rules/${id}/rollback`, { method: "POST" });
      if (res.ok) {
        setMessage(`已回滚到版本 ${version}`);
        loadHistory();
      } else {
        setMessage("回滚失败");
      }
    } catch {
      setMessage("回滚失败");
    }
  };

  return (
    <div>
      <h1 className="text-2xl font-bold text-apple-text mb-4">历史版本</h1>

      {message && (
        <div className="bg-green-50 text-green-700 text-sm rounded-xl px-4 py-2 mb-4">
          {message}
        </div>
      )}

      <div className="bg-white rounded-2xl shadow-sm overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-gray-100">
              <th className="text-left px-5 py-3 text-apple-secondary font-medium">版本</th>
              <th className="text-left px-5 py-3 text-apple-secondary font-medium">状态</th>
              <th className="text-left px-5 py-3 text-apple-secondary font-medium">创建时间</th>
              <th className="text-right px-5 py-3 text-apple-secondary font-medium">操作</th>
            </tr>
          </thead>
          <tbody>
            {history.map((item) => (
              <tr key={item.id} className="border-b border-gray-50">
                <td className="px-5 py-3 font-medium text-apple-text">
                  {item.version}
                </td>
                <td className="px-5 py-3">
                  {item.isActive ? (
                    <span className="bg-green-100 text-green-700 px-2 py-0.5 rounded-full text-xs">
                      当前
                    </span>
                  ) : (
                    <span className="text-apple-secondary">历史</span>
                  )}
                </td>
                <td className="px-5 py-3 text-apple-secondary">
                  {new Date(item.createdAt).toLocaleString("zh-CN")}
                </td>
                <td className="px-5 py-3 text-right">
                  {!item.isActive && (
                    <button
                      onClick={() => handleRollback(item.id, item.version)}
                      className="text-apple-blue text-sm hover:underline"
                    >
                      回滚到此版本
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Commit**

```bash
git add src/app/admin/history/
git commit -m "feat: build admin history page with rollback"
```

---

## Phase 6: Final Integration

### Task 17: End-to-End Verification

- [ ] **Step 1: Start dev server and verify calculator**

```bash
npm run dev
```

Open `http://localhost:3000`:
- Fill in item value, select currency/country
- Verify calculation results appear
- Switch to result tab, verify pie chart, proportion bar, breakdown list
- Test copy button

- [ ] **Step 2: Verify admin panel**

Open `http://localhost:3000/admin/login`:
- Enter password "admin123"
- Verify dashboard shows stats
- Go to rules editor, change a country VAT rate
- Save, verify version is created
- Go to history, verify new version appears
- Rollback to original version

- [ ] **Step 3: Verify responsive layout on mobile**

Use browser dev tools mobile viewport (375px width):
- Calculator page should be fully usable
- Admin pages should be scrollable

- [ ] **Step 4: Run all tests**

```bash
npx jest
```

Expected: All tests pass.

- [ ] **Step 5: Final commit**

```bash
git add -A
git commit -m "feat: complete fullstack refactor with calculator, admin, and API"
```
