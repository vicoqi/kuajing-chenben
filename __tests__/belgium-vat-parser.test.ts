import { parseBelgiumPortalVatHtml } from "../src/lib/rule-production/parse-country-vat-html";

describe("belgium VAT parser", () => {
  it("parses the Belgian standard VAT rate from the official portal page text", () => {
    const html = `
      <html>
        <body>
          <h1>TVA</h1>
          <p>The normal rate is 21%. However, the lower rates of 0%, 6% and 12% are applied to certain categories of goods and services.</p>
        </body>
      </html>
    `;

    expect(parseBelgiumPortalVatHtml(html)).toEqual([
      {
        code: "BE",
        name: "Belgium",
        vat: 0.21,
      },
    ]);
  });
});
