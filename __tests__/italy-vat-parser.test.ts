import { parseItalianRevenueAgencyVatHtml } from "../src/lib/rule-production/parse-country-vat-html";

describe("italy VAT parser", () => {
  it("parses the Italian standard VAT rate from the official revenue agency page text", () => {
    const html = `
      <html>
        <body>
          <p>Sul valore residuo dei beni (2.000 euro) l'Iva si applica nella misura ordinaria del 22%.</p>
        </body>
      </html>
    `;

    expect(parseItalianRevenueAgencyVatHtml(html)).toEqual([
      {
        code: "IT",
        name: "Italy",
        vat: 0.22,
      },
    ]);
  });

  it("parses the Italian standard VAT rate from alternate agenzia wording", () => {
    const html = `
      <html>
        <body>
          <p>Sul valore residuo (700 euro) l'Iva si applica nella misura ordinaria del 22%.</p>
        </body>
      </html>
    `;

    expect(parseItalianRevenueAgencyVatHtml(html)).toEqual([
      {
        code: "IT",
        name: "Italy",
        vat: 0.22,
      },
    ]);
  });
});
