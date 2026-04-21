import { parsePolishTaxPortalVatHtml } from "../src/lib/rule-production/parse-country-vat-html";

describe("poland VAT parser", () => {
  it("parses the Polish standard VAT rate from the official tax portal page text", () => {
    const html = `
      <html>
        <body>
          <h1>List of VAT rates</h1>
          <h2>Standard rate</h2>
          <p>The standard VAT rate is 23%.</p>
          <h2>Reduced rates</h2>
          <p>The following reduced rates are applicable in Poland: 8%, 5%, 0%.</p>
        </body>
      </html>
    `;

    expect(parsePolishTaxPortalVatHtml(html)).toEqual([
      {
        code: "PL",
        name: "Poland",
        vat: 0.23,
      },
    ]);
  });
});
