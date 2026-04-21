import { parseSpanishAdministrationVatHtml } from "../src/lib/rule-production/parse-country-vat-html";

describe("spain VAT parser", () => {
  it("parses the Spanish standard VAT rate from the official administration page text", () => {
    const html = `
      <html>
        <body>
          <h2>VAT rates</h2>
          <p>The standard rate of VAT is 21%.</p>
          <p>The current reduced rates are 10%, 4% and 0%.</p>
        </body>
      </html>
    `;

    expect(parseSpanishAdministrationVatHtml(html)).toEqual([
      {
        code: "ES",
        name: "Spain",
        vat: 0.21,
      },
    ]);
  });
});
