import { parseCountryVatHtmlTable } from "../src/lib/rule-production/parse-country-vat-html";

describe("country VAT HTML parser", () => {
  it("parses VAT rates from an HTML table", () => {
    const html = `
      <html>
        <body>
          <table>
            <thead>
              <tr>
                <th>Country code</th>
                <th>Member State</th>
                <th>Standard rate</th>
                <th>Reduced rate</th>
              </tr>
            </thead>
            <tbody>
              <tr><td>DE</td><td>Germany</td><td>19</td><td>7</td></tr>
              <tr><td>FR</td><td>France</td><td>20</td><td>5.5 / 10</td></tr>
              <tr><td>NL</td><td>Netherlands</td><td>21%</td><td>9</td></tr>
              <tr><td>PL</td><td>Poland</td><td>23</td><td>5 / 8</td></tr>
              <tr><td>SE</td><td>Sweden</td><td>25</td><td>6 / 12</td></tr>
            </tbody>
          </table>
        </body>
      </html>
    `;

    expect(parseCountryVatHtmlTable(html)).toEqual([
      { code: "DE", name: "Germany", vat: 0.19 },
      { code: "FR", name: "France", vat: 0.2 },
      { code: "NL", name: "Netherlands", vat: 0.21 },
      { code: "PL", name: "Poland", vat: 0.23 },
      { code: "SE", name: "Sweden", vat: 0.25 },
    ]);
  });

  it("falls back to parsing the plain-text VAT list block", () => {
    const html = `
      <html>
        <body>
          <h3>VAT rates applied in EU member countries</h3>
          <p>Country code Member State Standard rate Reduced rate Super reduced rate Parking rate</p>
          <p>AT Austria 20 10 / 13 - 13</p>
          <p>BE Belgium 21 6 / 12 - 12</p>
          <p>DE Germany 19 7 - -</p>
          <p>FR France 20 5.5 / 10 2.1 -</p>
          <p>NL Netherlands 21 9 - -</p>
          <p>PL Poland 23 5 / 8 - -</p>
        </body>
      </html>
    `;

    expect(parseCountryVatHtmlTable(html)).toEqual([
      { code: "AT", name: "Austria", vat: 0.2 },
      { code: "BE", name: "Belgium", vat: 0.21 },
      { code: "DE", name: "Germany", vat: 0.19 },
      { code: "FR", name: "France", vat: 0.2 },
      { code: "NL", name: "Netherlands", vat: 0.21 },
      { code: "PL", name: "Poland", vat: 0.23 },
    ]);
  });
});
