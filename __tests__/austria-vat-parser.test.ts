import { parseAustriaUspVatHtml } from "../src/lib/rule-production/parse-country-vat-html";

describe("austria VAT parser", () => {
  it("parses the Austrian standard VAT rate from the official USP page text", () => {
    const html = `
      <html>
        <body>
          <h1>Steuersätze und Steuerbefreiungen der Umsatzsteuer</h1>
          <p>Der Normalsteuersatz der Umsatzsteuer beträgt 20 Prozent.</p>
          <p>Die wichtigsten Steuersätze sind der allgemeine Steuersatz von 20 Prozent und die ermäßigten Steuersätze von 10 Prozent und 13 Prozent.</p>
        </body>
      </html>
    `;

    expect(parseAustriaUspVatHtml(html)).toEqual([
      {
        code: "AT",
        name: "Austria",
        vat: 0.2,
      },
    ]);
  });
});
