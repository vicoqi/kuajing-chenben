import { parseDutchGovernmentVatHtml } from "../src/lib/rule-production/parse-country-vat-html";

describe("netherlands VAT parser", () => {
  it("parses the Dutch standard VAT rate from the official government page text", () => {
    const html = `
      <html>
        <body>
          <h1>VAT rates and exemptions</h1>
          <p>In the Netherlands, the standard VAT rate is 21%.</p>
          <p>There are two additional special rates: the 9% rate and the 0% rate.</p>
        </body>
      </html>
    `;

    expect(parseDutchGovernmentVatHtml(html)).toEqual([
      {
        code: "NL",
        name: "Netherlands",
        vat: 0.21,
      },
    ]);
  });
});
