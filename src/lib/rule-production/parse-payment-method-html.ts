import type { PaymentMethodRateRow } from "@/lib/rule-production/collect-payment-method-rates";

function stripTags(value: string) {
  return value
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, " ")
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/\s+/g, " ")
    .trim();
}

function roundRate(value: number) {
  return Number(value.toFixed(6));
}

export function parsePayPalBusinessPricingHtml(html: string): PaymentMethodRateRow[] {
  const text = stripTags(html);
  const expandedCheckoutMatch = text.match(
    /Expanded Checkout[\s\S]{0,600}?Credit and debit cards\s+(\d+(?:\.\d+)?)%\s+\+\s+\$?(\d+(?:\.\d+)?)/i
  );

  if (!expandedCheckoutMatch) {
    throw new Error("payment_method_rates_paypal_pricing_html_v1 could not find Expanded Checkout card pricing");
  }

  const rate = roundRate(Number(expandedCheckoutMatch[1]) / 100);
  const fixedFee = roundRate(Number(expandedCheckoutMatch[2]));

  if (!Number.isFinite(rate) || !Number.isFinite(fixedFee)) {
    throw new Error("payment_method_rates_paypal_pricing_html_v1 parsed invalid PayPal pricing values");
  }

  return [
    {
      id: "paypal_expanded_checkout_cards",
      name: "PayPal Expanded Checkout (卡)",
      rate,
      checkoutRate: rate,
      importTaxRate: rate,
      fixedFeeCurrency: "USD",
      checkoutFixedFee: fixedFee,
      importTaxFixedFee: 0,
    },
  ];
}

export function parseStripePricingHtml(html: string): PaymentMethodRateRow[] {
  const text = stripTags(html);
  const cardsMatch = text.match(
    /(\d+(?:\.\d+)?)%\s*\+\s*(\d+)(?:¢|c)\s+per successful transaction for domestic cards/i
  );

  if (!cardsMatch) {
    throw new Error("payment_method_rates_stripe_pricing_html_v1 could not find domestic card pricing");
  }

  const rate = roundRate(Number(cardsMatch[1]) / 100);
  const fixedFee = roundRate(Number(cardsMatch[2]) / 100);

  if (!Number.isFinite(rate) || !Number.isFinite(fixedFee)) {
    throw new Error("payment_method_rates_stripe_pricing_html_v1 parsed invalid Stripe pricing values");
  }

  return [
    {
      id: "stripe_international_cards",
      name: "Stripe Standard Cards",
      rate,
      checkoutRate: rate,
      importTaxRate: rate,
      fixedFeeCurrency: "USD",
      checkoutFixedFee: fixedFee,
      importTaxFixedFee: 0,
    },
  ];
}
