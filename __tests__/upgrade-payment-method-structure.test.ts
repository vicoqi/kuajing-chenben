import { upgradePaymentMethodStructure } from "../src/lib/rule-production/upgrade-payment-method-structure";

describe("upgrade payment method structure", () => {
  it("upgrades legacy active payment methods with provider keys and missing channels", () => {
    const activeConfig = {
      version: "2026-01-01",
      countries: [{ code: "DE", name: "Germany", flag: "🇩🇪", vat: 0.19 }],
      currencies: [{ code: "EUR", name: "Euro", symbol: "€" }],
      productTaxCategories: [],
      paymentMethods: [
        { id: "credit_card", name: "全币种信用卡", rate: 0.015, checkoutRate: 0.015, importTaxRate: 0.015 },
        { id: "wise", name: "Wise", rate: 0.004, checkoutRate: 0.004, importTaxRate: 0.004 },
        { id: "digital_bank", name: "数字银行", rate: 0.005, checkoutRate: 0.005, importTaxRate: 0.005 },
      ],
      taxModes: [{ id: "arrival", name: "到件征税" }],
      dutyModes: [{ id: "policy", name: "按政策估算" }],
      clearanceProviders: [{ id: "policy_default", name: "政策默认", followPolicy: true }],
      hsDutyRates: { "4202": 0.08 },
      dutyThresholdEUR: 150,
      dutyRate: 0.05,
      customsFeeEUR: 3,
      policyTimeline: [
        {
          effectiveFrom: "2026-01-01",
          thresholdBasis: "item_only",
          dutyThresholdEUR: 150,
          dutyRateAboveThreshold: 0.05,
          dutyBaseIncludesShipping: true,
          smallParcelMaxItemValueEUR: 150,
          smallParcelFixedDutyEUR: 0,
          customsClearanceFeeArrivalEUR: 3,
          customsClearanceFeeIossEUR: 0,
          vatBaseIncludesShipping: true,
          vatBaseIncludesCustomsClearanceFee: true,
        },
      ],
      fallbackRates: { EUR: 1 },
    };

    const templateConfig = {
      ...activeConfig,
      paymentMethods: [
        {
          id: "credit_card",
          name: "全币种信用卡",
          providerKey: "paypal_expanded_checkout_cards",
          rate: 0.0289,
          checkoutRate: 0.0289,
          importTaxRate: 0.0289,
          fixedFeeCurrency: "USD",
          checkoutFixedFee: 0.29,
          importTaxFixedFee: 0,
        },
        {
          id: "wise",
          name: "Wise",
          providerKey: "wise",
          rate: 0.004,
          checkoutRate: 0.004,
          importTaxRate: 0.004,
        },
        {
          id: "stripe_cards",
          name: "Stripe 标准卡支付",
          providerKey: "stripe_standard_cards",
          rate: 0.029,
          checkoutRate: 0.029,
          importTaxRate: 0.029,
          fixedFeeCurrency: "USD",
          checkoutFixedFee: 0.3,
          importTaxFixedFee: 0,
        },
      ],
    };

    const upgraded = upgradePaymentMethodStructure(activeConfig, templateConfig);

    expect(upgraded.paymentMethods.find((method) => method.id === "credit_card")).toEqual(
      expect.objectContaining({
        providerKey: "paypal_expanded_checkout_cards",
        rate: 0.015,
        checkoutRate: 0.015,
        importTaxRate: 0.015,
        fixedFeeCurrency: "USD",
        checkoutFixedFee: 0.29,
      })
    );
    expect(upgraded.paymentMethods.find((method) => method.id === "wise")).toEqual(
      expect.objectContaining({
        providerKey: "wise",
      })
    );
    expect(upgraded.paymentMethods.find((method) => method.id === "stripe_cards")).toEqual(
      expect.objectContaining({
        providerKey: "stripe_standard_cards",
      })
    );
  });
});
