import type { PaymentMethodRateRow } from "@/lib/rule-production/collect-payment-method-rates";

function isObject(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function asNumber(value: unknown) {
  return typeof value === "number" && Number.isFinite(value) ? value : undefined;
}

function roundRate(value: number) {
  return Number(value.toFixed(6));
}

export function parseWiseQuoteResponse(
  responseJson: unknown,
  config: Record<string, unknown>
): PaymentMethodRateRow[] {
  if (!isObject(responseJson)) {
    throw new Error("payment_method_rates_wise_quote_json_v1 expects a JSON object");
  }

  const paymentOptions = Array.isArray(responseJson.paymentOptions) ? responseJson.paymentOptions : [];
  if (!paymentOptions.length) {
    throw new Error("payment_method_rates_wise_quote_json_v1 could not find paymentOptions");
  }

  const preferredPayIn = typeof config.preferredPayIn === "string" ? config.preferredPayIn : undefined;
  const selectedOption =
    paymentOptions.find((option) => {
      if (!isObject(option) || option.disabled === true) {
        return false;
      }
      return preferredPayIn ? option.payIn === preferredPayIn : true;
    }) ||
    paymentOptions.find((option) => isObject(option) && option.disabled !== true);

  if (!selectedOption || !isObject(selectedOption)) {
    throw new Error("payment_method_rates_wise_quote_json_v1 could not find an enabled payment option");
  }

  const fee = isObject(selectedOption.fee) ? selectedOption.fee : null;
  const totalFee = fee ? asNumber(fee.total) : undefined;
  const sourceAmount =
    asNumber(selectedOption.sourceAmount) ??
    asNumber(responseJson.sourceAmount);
  const sourceCurrency =
    typeof responseJson.sourceCurrency === "string" ? responseJson.sourceCurrency : "EUR";

  if (totalFee === undefined || sourceAmount === undefined || sourceAmount <= 0) {
    throw new Error("payment_method_rates_wise_quote_json_v1 could not derive fee and source amount");
  }

  const effectiveRate = roundRate(totalFee / sourceAmount);
  const rowId =
    typeof config.providerKey === "string"
      ? config.providerKey
      : typeof config.paymentMethodId === "string"
        ? config.paymentMethodId
        : "wise";

  return [
    {
      id: rowId,
      providerKey: typeof config.providerKey === "string" ? config.providerKey : "wise",
      name: typeof config.name === "string" ? config.name : "Wise",
      rate: effectiveRate,
      checkoutRate: effectiveRate,
      importTaxRate: effectiveRate,
      fixedFeeCurrency: sourceCurrency,
      checkoutFixedFee: 0,
      importTaxFixedFee: 0,
    },
  ];
}
