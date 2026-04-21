import { parseGermanBmfVatHtml } from "../src/lib/rule-production/parse-country-vat-html";

describe("germany VAT parser", () => {
  it("parses the German standard VAT rate from the official BMF page text", () => {
    const html = `
      <html>
        <body>
          <h3>Steuersatz/Steuerberechnung/Bemessungsgrundlage</h3>
          <p>Der Regelsteuersatz beträgt 19 Prozent. Bestimmte Umsätze werden mit einem ermäßigten Steuersatz von 7 Prozent besteuert.</p>
        </body>
      </html>
    `;

    expect(parseGermanBmfVatHtml(html)).toEqual([
      {
        code: "DE",
        name: "Germany",
        vat: 0.19,
      },
    ]);
  });
});
