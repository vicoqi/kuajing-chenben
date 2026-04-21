import { parseWiseQuoteResponse } from "../src/lib/rule-production/parse-payment-method-quote";

describe("payment method quote parser", () => {
  it("parses a Wise quote response into a payment method row", () => {
    const response = {
      sourceCurrency: "EUR",
      sourceAmount: 100,
      paymentOptions: [
        {
          payIn: "BALANCE",
          disabled: false,
          fee: {
            total: 1.25,
          },
        },
      ],
    };

    expect(
      parseWiseQuoteResponse(response, {
        providerKey: "wise",
        paymentMethodId: "wise",
        preferredPayIn: "BALANCE",
        name: "Wise",
      })
    ).toEqual([
      {
        id: "wise",
        providerKey: "wise",
        name: "Wise",
        rate: 0.0125,
        checkoutRate: 0.0125,
        importTaxRate: 0.0125,
        fixedFeeCurrency: "EUR",
        checkoutFixedFee: 0,
        importTaxFixedFee: 0,
      },
    ]);
  });
});
