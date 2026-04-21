import { parseFrenchEconomyVatHtml } from "../src/lib/rule-production/parse-country-vat-html";

describe("france VAT parser", () => {
  it("parses the French standard VAT rate from the official economy ministry page text", () => {
    const html = `
      <html>
        <body>
          <h2>Les taux de TVA en vigueur en France</h2>
          <ul>
            <li>taux normal : 20 %</li>
            <li>taux intermédiaire : 10 %</li>
            <li>taux réduit : 5,5 %</li>
          </ul>
        </body>
      </html>
    `;

    expect(parseFrenchEconomyVatHtml(html)).toEqual([
      {
        code: "FR",
        name: "France",
        vat: 0.2,
      },
    ]);
  });

  it("parses the French standard VAT rate from the newer economy portal wording", () => {
    const html = `
      <html>
        <body>
          <h2>Le taux normal de TVA</h2>
          <p>Le taux normal est fixé à 20 %. Il s'applique à la plupart des ventes de biens et des prestations de services.</p>
        </body>
      </html>
    `;

    expect(parseFrenchEconomyVatHtml(html)).toEqual([
      {
        code: "FR",
        name: "France",
        vat: 0.2,
      },
    ]);
  });

  it("parses the French standard VAT rate from the tax portal wording", () => {
    const html = `
      <html>
        <body>
          <h1>Plusieurs taux de TVA</h1>
          <p>Le taux normal de TVA de 20 % concerne la majorité des ventes de biens et des prestations de services.</p>
        </body>
      </html>
    `;

    expect(parseFrenchEconomyVatHtml(html)).toEqual([
      {
        code: "FR",
        name: "France",
        vat: 0.2,
      },
    ]);
  });
});
