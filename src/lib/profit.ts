import type {
  CalculateResult,
  ProfitResult,
  PricingResult,
  FallbackRates,
  Currency,
} from "../types";
import { convert } from "./rates";
import { findSymbol } from "./format";

export function calculateProfit(
  costResult: CalculateResult,
  sellingPrice: number,
  userCurrency: string,
  rates: FallbackRates,
  currencies: Currency[]
): ProfitResult {
  const sellingPriceEUR = convert(sellingPrice, userCurrency, "EUR", rates);
  const profitEUR = sellingPriceEUR - costResult.totalEUR;

  const profitInCurrency =
    userCurrency === costResult.currency
      ? sellingPrice - costResult.totalInCurrency
      : convert(profitEUR, "EUR", userCurrency, rates);

  const profitMargin = sellingPrice > 0 ? profitInCurrency / sellingPrice : 0;

  return {
    sellingPrice,
    sellingPriceEUR,
    totalCostEUR: costResult.totalEUR,
    totalCostInCurrency: costResult.totalInCurrency,
    profitEUR,
    profitInCurrency,
    profitMargin,
    currency: userCurrency,
    symbol: findSymbol(currencies, userCurrency),
  };
}

export function recommendPrice(
  costResult: CalculateResult,
  targetMargin: number,
  userCurrency: string,
  rates: FallbackRates,
  currencies: Currency[]
): PricingResult {
  const clampedMargin = Math.max(0, Math.min(targetMargin, 0.99));
  const recommendedPriceEUR = costResult.totalEUR / (1 - clampedMargin);
  const recommendedPriceInCurrency = convert(
    recommendedPriceEUR,
    "EUR",
    userCurrency,
    rates
  );

  const profitEUR = recommendedPriceEUR - costResult.totalEUR;
  const profitInCurrency =
    userCurrency === costResult.currency
      ? recommendedPriceInCurrency - costResult.totalInCurrency
      : convert(profitEUR, "EUR", userCurrency, rates);

  return {
    targetMargin: clampedMargin,
    recommendedPriceEUR,
    recommendedPriceInCurrency,
    profitEUR,
    profitInCurrency,
    currency: userCurrency,
    symbol: findSymbol(currencies, userCurrency),
  };
}
