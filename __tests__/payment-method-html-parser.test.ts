import { parsePayPalBusinessPricingHtml } from "../src/lib/rule-production/parse-payment-method-html";

describe("payment method HTML parser", () => {
  it("parses PayPal Expanded Checkout card pricing", () => {
    const html = `
      <html>
        <body>
          <section>
            <h3>Expanded Checkout</h3>
            <p>Your customers can pay with cards, Apple Pay, Google Pay, and more.</p>
            <p>Credit and debit cards</p>
            <p>2.89%</p>
            <p>+ $0.29 per transaction</p>
          </section>
        </body>
      </html>
    `;

    expect(parsePayPalBusinessPricingHtml(html)).toEqual([
      {
        id: "paypal_expanded_checkout_cards",
        name: "PayPal Expanded Checkout (卡)",
        rate: 0.0289,
        checkoutRate: 0.0289,
        importTaxRate: 0.0289,
        fixedFeeCurrency: "USD",
        checkoutFixedFee: 0.29,
        importTaxFixedFee: 0,
      },
    ]);
  });
});
