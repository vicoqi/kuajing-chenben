import { parseStripePricingHtml } from "../src/lib/rule-production/parse-payment-method-html";

describe("stripe pricing parser", () => {
  it("parses domestic card pricing from Stripe pricing HTML", () => {
    const html = `
      <html>
        <body>
          <section>
            <h3>Cards and wallets</h3>
            <p>Accept widely used credit and debit cards for online payments.</p>
            <p>2.9% + 30¢</p>
            <p>per successful transaction for domestic cards</p>
          </section>
        </body>
      </html>
    `;

    expect(parseStripePricingHtml(html)).toEqual([
      {
        id: "stripe_international_cards",
        name: "Stripe Standard Cards",
        rate: 0.029,
        checkoutRate: 0.029,
        importTaxRate: 0.029,
        fixedFeeCurrency: "USD",
        checkoutFixedFee: 0.3,
        importTaxFixedFee: 0,
      },
    ]);
  });
});
