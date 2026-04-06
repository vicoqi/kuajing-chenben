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
