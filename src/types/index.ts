export interface Country {
  code: string;
  name: string;
  flag: string;
  vat: number;
  vatRule?: CountryVatRule;
}

export interface CountryVatRule {
  defaultVat: number;
  categoryRates?: Record<string, number>;
}

export interface Currency {
  code: string;
  name: string;
  symbol: string;
}

export interface ProductTaxCategory {
  id: string;
  name: string;
  description?: string;
  hsPrefixes?: string[];
}

export interface PaymentMethod {
  id: string;
  name: string;
  rate: number;
  checkoutRate: number;
  importTaxRate: number;
  providerKey?: string;
  fixedFeeCurrency?: string;
  fixedFee?: number;
  checkoutFixedFee?: number;
  importTaxFixedFee?: number;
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
  vatBaseIncludesShipping: boolean;
  vatBaseIncludesCustomsClearanceFee: boolean;
}

export interface HsDutyRates {
  [prefix: string]: number;
}

export interface HsDutyRule {
  effectiveFrom: string;
  effectiveTo?: string;
  rates: HsDutyRates;
}

export interface FallbackRates {
  [currencyCode: string]: number;
}

export interface RulesConfig {
  version: string;
  countries: Country[];
  currencies: Currency[];
  productTaxCategories?: ProductTaxCategory[];
  paymentMethods: PaymentMethod[];
  taxModes: TaxMode[];
  dutyModes: DutyMode[];
  clearanceProviders: ClearanceProvider[];
  hsDutyRates: HsDutyRates;
  hsDutyRules?: HsDutyRule[];
  dutyThresholdEUR: number;
  dutyRate: number;
  customsFeeEUR: number;
  policyTimeline: PolicyTimeline[];
  fallbackRates: FallbackRates;
}

export interface CalculationInput {
  itemValue: number;
  shipping: number;
  otherFulfillmentFee?: number;
  productTaxCategoryId?: string;
  currency: string;
  country: string;
  paymentMethod: string;
  taxMode: string;
  dutyMode: string;
  manualDutyRate?: string | number;
  hsCode?: string;
  clearanceProvider: string;
  calculationDate: string;
}

export interface CalculateParams extends CalculationInput {
  rules: RulesConfig;
  rates: FallbackRates;
}

export type Confidence = "high" | "medium" | "low";

export interface DutyRange {
  min: number;
  max: number;
  confidence: Confidence;
  note?: string;
}

export interface BreakdownItem {
  label: string;
  amountEUR: number;
  amount: number;
  currency: string;
  symbol: string;
  confidence: Confidence;
  amountEURMin: number;
  amountEURMax: number;
  rangeNote?: string;
}

export interface CalculationWarning {
  code: string;
  message: string;
}

export interface CalculateResult {
  declaredEUR: number;
  itemValueEUR: number;
  shippingEUR: number;
  otherFulfillmentFee: number;
  productTaxCategoryId: string;
  productTaxCategoryName: string | null;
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
  isSmallParcelDuty: boolean;
  calculationDate: string;
  policy: Partial<PolicyTimeline>;
  warnings: CalculationWarning[];
  breakdown: BreakdownItem[];
  overallConfidence: Confidence;
  dutyRange: DutyRange;
  totalEURMin: number;
  totalEURMax: number;
}

export interface ProfitResult {
  sellingPrice: number;
  sellingPriceEUR: number;
  totalCostEUR: number;
  totalCostInCurrency: number;
  profitEUR: number;
  profitInCurrency: number;
  profitMargin: number;
  currency: string;
  symbol: string;
}

export interface PricingResult {
  targetMargin: number;
  recommendedPriceEUR: number;
  recommendedPriceInCurrency: number;
  profitEUR: number;
  profitInCurrency: number;
  currency: string;
  symbol: string;
}

export interface ScenarioConfig {
  id: string;
  label: string;
  overrides: Partial<CalculationInput>;
}

export interface ScenarioResult {
  config: ScenarioConfig;
  result: CalculateResult;
  isCheapest: boolean;
  isMostExpensive: boolean;
}
