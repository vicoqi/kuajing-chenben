import { runSourceRegistry, SourceRegistryRunError } from "../src/lib/rule-production/run-source-registry";

const activeRules = {
  version: "2026.04.12",
  countries: [
    { code: "AT", name: "奥地利", flag: "🇦🇹", vat: 0.2, vatRule: { defaultVat: 0.2, categoryRates: {} } },
    { code: "BE", name: "比利时", flag: "🇧🇪", vat: 0.21, vatRule: { defaultVat: 0.21, categoryRates: {} } },
    { code: "DE", name: "德国", flag: "🇩🇪", vat: 0.19, vatRule: { defaultVat: 0.19, categoryRates: {} } },
    { code: "FR", name: "法国", flag: "🇫🇷", vat: 0.2, vatRule: { defaultVat: 0.2, categoryRates: {} } },
    { code: "IT", name: "意大利", flag: "🇮🇹", vat: 0.22, vatRule: { defaultVat: 0.22, categoryRates: {} } },
    { code: "NL", name: "荷兰", flag: "🇳🇱", vat: 0.21, vatRule: { defaultVat: 0.21, categoryRates: {} } },
    { code: "ES", name: "西班牙", flag: "🇪🇸", vat: 0.21, vatRule: { defaultVat: 0.21, categoryRates: {} } },
    { code: "PL", name: "波兰", flag: "🇵🇱", vat: 0.23, vatRule: { defaultVat: 0.23, categoryRates: {} } },
    { code: "SE", name: "瑞典", flag: "🇸🇪", vat: 0.25, vatRule: { defaultVat: 0.25, categoryRates: {} } },
  ],
  currencies: [{ code: "EUR", name: "欧元", symbol: "€" }],
  productTaxCategories: [],
  paymentMethods: [
    {
      id: "credit_card",
      name: "信用卡",
      providerKey: "paypal_expanded_checkout_cards",
      rate: 0.015,
      checkoutRate: 0.015,
      importTaxRate: 0.015,
    },
    { id: "wise", name: "Wise", providerKey: "wise", rate: 0.004, checkoutRate: 0.004, importTaxRate: 0.004 },
    {
      id: "stripe_cards",
      name: "Stripe 卡支付",
      providerKey: "stripe_standard_cards",
      rate: 0.029,
      checkoutRate: 0.029,
      importTaxRate: 0.029,
    },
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

describe("source registry run", () => {
  it("runs a payment source registry and creates a draft", async () => {
    const db = {
      sourceRegistry: {
        findUnique: jest.fn().mockResolvedValue({
          id: "source_1",
          key: "payment_source",
          name: "Payment Source",
          sourceType: "payment_method_fee_table",
          sourceUrl: "https://example.com/payment.json",
          collectorKind: "payment_method_rates",
          fetchMode: "json",
          parserKind: "payment_method_rates_json_v1",
          config: null,
          isEnabled: true,
          lastFetchedAt: null,
          lastRunStatus: null,
          lastError: null,
          createdAt: new Date("2026-04-12T09:00:00.000Z"),
          updatedAt: new Date("2026-04-12T09:00:00.000Z"),
        }),
        update: jest.fn().mockResolvedValue({
          id: "source_1",
          key: "payment_source",
          name: "Payment Source",
          sourceType: "payment_method_fee_table",
          sourceUrl: "https://example.com/payment.json",
          collectorKind: "payment_method_rates",
          fetchMode: "json",
          parserKind: "payment_method_rates_json_v1",
          config: null,
          isEnabled: true,
          lastFetchedAt: new Date("2026-04-12T10:00:00.000Z"),
          lastRunStatus: "success",
          lastError: null,
          createdAt: new Date("2026-04-12T09:00:00.000Z"),
          updatedAt: new Date("2026-04-12T10:00:00.000Z"),
        }),
      },
      ruleConfig: {
        findFirst: jest.fn().mockResolvedValue({
          id: "config_1",
          version: "2026.04.12",
          isActive: true,
          content: JSON.stringify(activeRules),
          createdAt: new Date("2026-04-12T09:00:00.000Z"),
          updatedAt: new Date("2026-04-12T09:00:00.000Z"),
        }),
      },
      sourceSnapshot: {
        create: jest.fn().mockResolvedValue({
          id: "snapshot_1",
          sourceType: "payment_method_fee_table",
          sourceKey: "payment_source",
          sourceUrl: "https://example.com/payment.json",
          fetchedAt: new Date("2026-04-12T10:00:00.000Z"),
          status: "imported",
          rawContent: "",
          parsedContent: "",
          parseError: null,
          createdAt: new Date("2026-04-12T10:00:00.000Z"),
          updatedAt: new Date("2026-04-12T10:00:00.000Z"),
        }),
      },
      ruleDraft: {
        create: jest.fn().mockResolvedValue({
          id: "draft_1",
          version: "payment-fetch-1",
          status: "draft",
          content: "",
          validationSummary: "valid: 0 errors, 0 warnings",
          diffSummary: "patch keys: paymentMethods",
          generatedFromSnapshotIds: '["snapshot_1"]',
          createdAt: new Date("2026-04-12T10:00:01.000Z"),
          updatedAt: new Date("2026-04-12T10:00:01.000Z"),
        }),
      },
    };

    const fetchImpl = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        version: "payment-fetch-1",
        rows: [{ id: "wise", rate: 0.005 }],
      }),
    });

    const result = await runSourceRegistry("payment_source", {
      db,
      fetchImpl: fetchImpl as unknown as typeof fetch,
      now: new Date("2026-04-12T10:00:00.000Z"),
    });

    expect(fetchImpl).toHaveBeenCalledWith("https://example.com/payment.json", {
      headers: { Accept: "application/json" },
    });
    expect(result.importResult.baseVersion).toBe("2026.04.12");
    expect(db.sourceRegistry.update).toHaveBeenCalledWith({
      where: { key: "payment_source" },
      data: {
        lastFetchedAt: new Date("2026-04-12T10:00:00.000Z"),
        lastRunStatus: "success",
        lastError: null,
      },
    });
  });

  it("probes a payment source registry without writing snapshots, drafts, or run status", async () => {
    const db = {
      sourceRegistry: {
        findUnique: jest.fn().mockResolvedValue({
          id: "source_1",
          key: "payment_source",
          name: "Payment Source",
          sourceType: "payment_method_fee_table",
          sourceUrl: "https://example.com/payment.json",
          collectorKind: "payment_method_rates",
          fetchMode: "json",
          parserKind: "payment_method_rates_json_v1",
          config: null,
          isEnabled: true,
          lastFetchedAt: null,
          lastRunStatus: null,
          lastError: null,
          createdAt: new Date("2026-04-12T09:00:00.000Z"),
          updatedAt: new Date("2026-04-12T09:00:00.000Z"),
        }),
        update: jest.fn(),
      },
      ruleConfig: {
        findFirst: jest.fn().mockResolvedValue({
          id: "config_1",
          version: "2026.04.12",
          isActive: true,
          content: JSON.stringify(activeRules),
          createdAt: new Date("2026-04-12T09:00:00.000Z"),
          updatedAt: new Date("2026-04-12T09:00:00.000Z"),
        }),
      },
      sourceSnapshot: {
        create: jest.fn(),
      },
      ruleDraft: {
        create: jest.fn(),
      },
    };

    const fetchImpl = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        version: "payment-fetch-1",
        rows: [{ id: "wise", rate: 0.005 }],
      }),
    });

    const result = await runSourceRegistry("payment_source", {
      db,
      fetchImpl: fetchImpl as unknown as typeof fetch,
      now: new Date("2026-04-12T10:00:00.000Z"),
      dryRun: true,
    });

    expect(result.mode).toBe("probe");
    expect(result.importResult.draft.id).toMatch(/^probe_draft_payment_source_/);
    expect(db.sourceRegistry.update).not.toHaveBeenCalled();
    expect(db.sourceSnapshot.create).not.toHaveBeenCalled();
    expect(db.ruleDraft.create).not.toHaveBeenCalled();
  });

  it("marks source registry run as skipped when collected data does not change the active rules", async () => {
    const db = {
      sourceRegistry: {
        findUnique: jest.fn().mockResolvedValue({
          id: "source_1",
          key: "payment_source",
          name: "Payment Source",
          sourceType: "payment_method_fee_table",
          sourceUrl: "https://example.com/payment.json",
          collectorKind: "payment_method_rates",
          fetchMode: "json",
          parserKind: "payment_method_rates_json_v1",
          config: null,
          isEnabled: true,
          lastFetchedAt: null,
          lastRunStatus: null,
          lastError: null,
          createdAt: new Date("2026-04-12T09:00:00.000Z"),
          updatedAt: new Date("2026-04-12T09:00:00.000Z"),
        }),
        update: jest.fn().mockResolvedValue({
          id: "source_1",
          key: "payment_source",
          name: "Payment Source",
          sourceType: "payment_method_fee_table",
          sourceUrl: "https://example.com/payment.json",
          collectorKind: "payment_method_rates",
          fetchMode: "json",
          parserKind: "payment_method_rates_json_v1",
          config: null,
          isEnabled: true,
          lastFetchedAt: new Date("2026-04-12T10:30:00.000Z"),
          lastRunStatus: "skipped",
          lastError: null,
          createdAt: new Date("2026-04-12T09:00:00.000Z"),
          updatedAt: new Date("2026-04-12T10:30:00.000Z"),
        }),
      },
      ruleConfig: {
        findFirst: jest.fn().mockResolvedValue({
          id: "config_1",
          version: "2026.04.12",
          isActive: true,
          content: JSON.stringify(activeRules),
          createdAt: new Date("2026-04-12T09:00:00.000Z"),
          updatedAt: new Date("2026-04-12T09:00:00.000Z"),
        }),
      },
      sourceSnapshot: {
        create: jest.fn().mockResolvedValue({
          id: "snapshot_unchanged",
          sourceType: "payment_method_fee_table",
          sourceKey: "payment_source",
          sourceUrl: "https://example.com/payment.json",
          fetchedAt: new Date("2026-04-12T10:30:00.000Z"),
          status: "unchanged",
          rawContent: "",
          parsedContent: "",
          parseError: null,
          createdAt: new Date("2026-04-12T10:30:00.000Z"),
          updatedAt: new Date("2026-04-12T10:30:00.000Z"),
        }),
      },
      ruleDraft: {
        create: jest.fn(),
      },
    };

    const fetchImpl = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        version: "payment-fetch-1",
        rows: [{ id: "wise", rate: 0.004 }],
      }),
    });

    const result = await runSourceRegistry("payment_source", {
      db,
      fetchImpl: fetchImpl as unknown as typeof fetch,
      now: new Date("2026-04-12T10:30:00.000Z"),
    });

    expect(result.importResult.skipped).toBe(true);
    expect(result.importResult.draft).toBeNull();
    expect(db.ruleDraft.create).not.toHaveBeenCalled();
    expect(db.sourceRegistry.update).toHaveBeenCalledWith({
      where: { key: "payment_source" },
      data: {
        lastFetchedAt: new Date("2026-04-12T10:30:00.000Z"),
        lastRunStatus: "skipped",
        lastError: null,
      },
    });
  });

  it("marks source registry run as failed when fetch fails", async () => {
    const db = {
      sourceRegistry: {
        findUnique: jest.fn().mockResolvedValue({
          id: "source_1",
          key: "vat_source",
          name: "VAT Source",
          sourceType: "country_vat_table",
          sourceUrl: "https://example.com/vat.json",
          collectorKind: "country_vat_rates",
          fetchMode: "json",
          parserKind: "country_vat_rates_json_v1",
          config: null,
          isEnabled: true,
          lastFetchedAt: null,
          lastRunStatus: null,
          lastError: null,
          createdAt: new Date("2026-04-12T09:00:00.000Z"),
          updatedAt: new Date("2026-04-12T09:00:00.000Z"),
        }),
        update: jest.fn().mockResolvedValue({
          id: "source_1",
          key: "vat_source",
          name: "VAT Source",
          sourceType: "country_vat_table",
          sourceUrl: "https://example.com/vat.json",
          collectorKind: "country_vat_rates",
          fetchMode: "json",
          parserKind: "country_vat_rates_json_v1",
          config: null,
          isEnabled: true,
          lastFetchedAt: new Date("2026-04-12T10:00:00.000Z"),
          lastRunStatus: "failed",
          lastError: "Source fetch failed with status 500",
          createdAt: new Date("2026-04-12T09:00:00.000Z"),
          updatedAt: new Date("2026-04-12T10:00:00.000Z"),
        }),
      },
      ruleConfig: {
        findFirst: jest.fn(),
      },
      sourceSnapshot: {
        create: jest.fn(),
      },
      ruleDraft: {
        create: jest.fn(),
      },
    };

    const fetchImpl = jest.fn().mockResolvedValue({
      ok: false,
      status: 500,
      json: async () => ({}),
    });

    await expect(
      runSourceRegistry("vat_source", {
        db,
        fetchImpl: fetchImpl as unknown as typeof fetch,
        now: new Date("2026-04-12T10:00:00.000Z"),
      })
    ).rejects.toThrow(new SourceRegistryRunError("Source fetch failed with status 500", 502));

    expect(db.sourceRegistry.update).toHaveBeenCalledWith({
      where: { key: "vat_source" },
      data: {
        lastFetchedAt: new Date("2026-04-12T10:00:00.000Z"),
        lastRunStatus: "failed",
        lastError: "Source fetch failed with status 500",
      },
    });
  });

  it("runs an ECB exchange rate source registry and creates a fallback rate draft", async () => {
    const db = {
      sourceRegistry: {
        findUnique: jest.fn().mockResolvedValue({
          id: "source_2",
          key: "ecb_exr",
          name: "ECB EXR",
          sourceType: "fallback_rate_table",
          sourceUrl:
            "https://data-api.ecb.europa.eu/service/data/EXR/D.USD+GBP.EUR.SP00.A?lastNObservations=1&format=sdmx-jsondata",
          collectorKind: "fallback_rates",
          fetchMode: "json_api",
          parserKind: "ecb_exchange_rates_sdmx_json_v1",
          config: null,
          isEnabled: true,
          lastFetchedAt: null,
          lastRunStatus: null,
          lastError: null,
          createdAt: new Date("2026-04-12T09:00:00.000Z"),
          updatedAt: new Date("2026-04-12T09:00:00.000Z"),
        }),
        update: jest.fn().mockResolvedValue({
          id: "source_2",
          key: "ecb_exr",
          name: "ECB EXR",
          sourceType: "fallback_rate_table",
          sourceUrl:
            "https://data-api.ecb.europa.eu/service/data/EXR/D.USD+GBP.EUR.SP00.A?lastNObservations=1&format=sdmx-jsondata",
          collectorKind: "fallback_rates",
          fetchMode: "json_api",
          parserKind: "ecb_exchange_rates_sdmx_json_v1",
          config: null,
          isEnabled: true,
          lastFetchedAt: new Date("2026-04-12T10:30:00.000Z"),
          lastRunStatus: "success",
          lastError: null,
          createdAt: new Date("2026-04-12T09:00:00.000Z"),
          updatedAt: new Date("2026-04-12T10:30:00.000Z"),
        }),
      },
      ruleConfig: {
        findFirst: jest.fn().mockResolvedValue({
          id: "config_1",
          version: "2026.04.12",
          isActive: true,
          content: JSON.stringify(activeRules),
          createdAt: new Date("2026-04-12T09:00:00.000Z"),
          updatedAt: new Date("2026-04-12T09:00:00.000Z"),
        }),
      },
      sourceSnapshot: {
        create: jest.fn().mockResolvedValue({
          id: "snapshot_fx_1",
          sourceType: "fallback_rate_table",
          sourceKey: "ecb_exr",
          sourceUrl:
            "https://data-api.ecb.europa.eu/service/data/EXR/D.USD+GBP.EUR.SP00.A?lastNObservations=1&format=sdmx-jsondata",
          fetchedAt: new Date("2026-04-12T10:30:00.000Z"),
          status: "imported",
          rawContent: "",
          parsedContent: "",
          parseError: null,
          createdAt: new Date("2026-04-12T10:30:00.000Z"),
          updatedAt: new Date("2026-04-12T10:30:00.000Z"),
        }),
      },
      ruleDraft: {
        create: jest.fn().mockResolvedValue({
          id: "draft_fx_1",
          version: "draft-20260412T103000Z",
          status: "draft",
          content: "",
          validationSummary: "valid: 0 errors, 0 warnings",
          diffSummary: "patch keys: fallbackRates",
          generatedFromSnapshotIds: '["snapshot_fx_1"]',
          createdAt: new Date("2026-04-12T10:30:01.000Z"),
          updatedAt: new Date("2026-04-12T10:30:01.000Z"),
        }),
      },
    };

    const fetchImpl = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        dataSets: [
          {
            series: {
              "0:0:0:0:0": { observations: { "0": [1.1] } },
              "0:1:0:0:0": { observations: { "0": [0.85] } },
            },
          },
        ],
        structure: {
          dimensions: {
            series: [
              { id: "FREQ", values: [{ id: "D" }] },
              { id: "CURRENCY", values: [{ id: "USD" }, { id: "GBP" }] },
              { id: "CURRENCY_DENOM", values: [{ id: "EUR" }] },
              { id: "EXR_TYPE", values: [{ id: "SP00" }] },
              { id: "EXR_SUFFIX", values: [{ id: "A" }] },
            ],
          },
        },
      }),
    });

    const result = await runSourceRegistry("ecb_exr", {
      db,
      fetchImpl: fetchImpl as unknown as typeof fetch,
      now: new Date("2026-04-12T10:30:00.000Z"),
    });

    expect(fetchImpl).toHaveBeenCalledWith(
      "https://data-api.ecb.europa.eu/service/data/EXR/D.USD+GBP.EUR.SP00.A?lastNObservations=1&format=sdmx-jsondata",
      {
        headers: { Accept: "application/json" },
      }
    );
    expect(result.importResult.content.fallbackRates.USD).toBe(1.1);
    expect(result.importResult.content.fallbackRates.GBP).toBe(0.85);
  });

  it("runs a VAT HTML source registry and creates a draft", async () => {
    const db = {
      sourceRegistry: {
        findUnique: jest.fn().mockResolvedValue({
          id: "source_3",
          key: "eu_vat_html",
          name: "EU VAT HTML",
          sourceType: "country_vat_table",
          sourceUrl: "https://europa.eu/youreurope/business/taxation/vat/vat-rules-rates/indexamp_en.htm",
          collectorKind: "country_vat_rates",
          fetchMode: "html",
          parserKind: "country_vat_rates_html_table_v1",
          config: null,
          isEnabled: true,
          lastFetchedAt: null,
          lastRunStatus: null,
          lastError: null,
          createdAt: new Date("2026-04-15T08:00:00.000Z"),
          updatedAt: new Date("2026-04-15T08:00:00.000Z"),
        }),
        update: jest.fn().mockResolvedValue({
          id: "source_3",
          key: "eu_vat_html",
          name: "EU VAT HTML",
          sourceType: "country_vat_table",
          sourceUrl: "https://europa.eu/youreurope/business/taxation/vat/vat-rules-rates/indexamp_en.htm",
          collectorKind: "country_vat_rates",
          fetchMode: "html",
          parserKind: "country_vat_rates_html_table_v1",
          config: null,
          isEnabled: true,
          lastFetchedAt: new Date("2026-04-15T09:00:00.000Z"),
          lastRunStatus: "success",
          lastError: null,
          createdAt: new Date("2026-04-15T08:00:00.000Z"),
          updatedAt: new Date("2026-04-15T09:00:00.000Z"),
        }),
      },
      ruleConfig: {
        findFirst: jest.fn().mockResolvedValue({
          id: "config_1",
          version: "2026.04.12",
          isActive: true,
          content: JSON.stringify(activeRules),
          createdAt: new Date("2026-04-12T09:00:00.000Z"),
          updatedAt: new Date("2026-04-12T09:00:00.000Z"),
        }),
      },
      sourceSnapshot: {
        create: jest.fn().mockResolvedValue({
          id: "snapshot_3",
          sourceType: "country_vat_table",
          sourceKey: "eu_vat_html",
          sourceUrl: "https://europa.eu/youreurope/business/taxation/vat/vat-rules-rates/indexamp_en.htm",
          fetchedAt: new Date("2026-04-15T09:00:00.000Z"),
          status: "imported",
          rawContent: "",
          parsedContent: "",
          parseError: null,
          createdAt: new Date("2026-04-15T09:00:00.000Z"),
          updatedAt: new Date("2026-04-15T09:00:00.000Z"),
        }),
      },
      ruleDraft: {
        create: jest.fn().mockResolvedValue({
          id: "draft_3",
          version: "draft-20260415T090000Z",
          status: "draft",
          content: "",
          validationSummary: "valid: 0 errors, 0 warnings",
          diffSummary: "patch keys: countries",
          generatedFromSnapshotIds: '["snapshot_3"]',
          createdAt: new Date("2026-04-15T09:00:01.000Z"),
          updatedAt: new Date("2026-04-15T09:00:01.000Z"),
        }),
      },
    };

    const fetchImpl = jest.fn().mockResolvedValue({
      ok: true,
      text: async () => `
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
                <tr><td>NL</td><td>Netherlands</td><td>21</td><td>9</td></tr>
                <tr><td>PL</td><td>Poland</td><td>23</td><td>5 / 8</td></tr>
                <tr><td>SE</td><td>Sweden</td><td>25</td><td>6 / 12</td></tr>
              </tbody>
            </table>
          </body>
        </html>
      `,
    });

    const result = await runSourceRegistry("eu_vat_html", {
      db,
      fetchImpl: fetchImpl as unknown as typeof fetch,
      now: new Date("2026-04-15T09:00:00.000Z"),
    });

    expect(fetchImpl).toHaveBeenCalledWith(
      "https://europa.eu/youreurope/business/taxation/vat/vat-rules-rates/indexamp_en.htm",
      {
        headers: {
          Accept: "text/html",
          "Accept-Language": "en-US,en;q=0.9",
          "User-Agent":
            "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/135.0.0.0 Safari/537.36",
        },
      }
    );
    expect(result.importResult.baseVersion).toBe("2026.04.12");
    expect(result.importResult.content.countries.find((country) => country.code === "FR")?.vat).toBe(0.2);
    expect(result.importResult.content.countries.find((country) => country.code === "NL")?.vat).toBe(0.21);
  });

  it("runs a Germany BMF VAT source registry and updates Germany VAT", async () => {
    const db = {
      sourceRegistry: {
        findUnique: jest.fn().mockResolvedValue({
          id: "source_3b",
          key: "de_bzst_vat",
          name: "Germany BMF VAT",
          sourceType: "country_vat_table",
          sourceUrl:
            "https://www.bundesfinanzministerium.de/Web/DE/Service/FAQ_Glossar/Glossar/Functions/glossar.html?lv2=176942&lv3=507052",
          collectorKind: "country_vat_rates",
          fetchMode: "html",
          parserKind: "country_vat_rates_de_bmf_html_v1",
          config: null,
          isEnabled: true,
          lastFetchedAt: null,
          lastRunStatus: null,
          lastError: null,
          createdAt: new Date("2026-04-17T08:30:00.000Z"),
          updatedAt: new Date("2026-04-17T08:30:00.000Z"),
        }),
        update: jest.fn().mockResolvedValue({
          id: "source_3b",
          key: "de_bzst_vat",
          name: "Germany BMF VAT",
          sourceType: "country_vat_table",
          sourceUrl:
            "https://www.bundesfinanzministerium.de/Web/DE/Service/FAQ_Glossar/Glossar/Functions/glossar.html?lv2=176942&lv3=507052",
          collectorKind: "country_vat_rates",
          fetchMode: "html",
          parserKind: "country_vat_rates_de_bmf_html_v1",
          config: null,
          isEnabled: true,
          lastFetchedAt: new Date("2026-04-17T09:00:00.000Z"),
          lastRunStatus: "success",
          lastError: null,
          createdAt: new Date("2026-04-17T08:30:00.000Z"),
          updatedAt: new Date("2026-04-17T09:00:00.000Z"),
        }),
      },
      ruleConfig: {
        findFirst: jest.fn().mockResolvedValue({
          id: "config_1",
          version: "2026.04.12",
          isActive: true,
          content: JSON.stringify(activeRules),
          createdAt: new Date("2026-04-12T09:00:00.000Z"),
          updatedAt: new Date("2026-04-12T09:00:00.000Z"),
        }),
      },
      sourceSnapshot: {
        create: jest.fn().mockResolvedValue({
          id: "snapshot_3b",
          sourceType: "country_vat_table",
          sourceKey: "de_bzst_vat",
          sourceUrl:
            "https://www.bundesfinanzministerium.de/Web/DE/Service/FAQ_Glossar/Glossar/Functions/glossar.html?lv2=176942&lv3=507052",
          fetchedAt: new Date("2026-04-17T09:00:00.000Z"),
          status: "imported",
          rawContent: "",
          parsedContent: "",
          parseError: null,
          createdAt: new Date("2026-04-17T09:00:00.000Z"),
          updatedAt: new Date("2026-04-17T09:00:00.000Z"),
        }),
      },
      ruleDraft: {
        create: jest.fn().mockResolvedValue({
          id: "draft_3b",
          version: "draft-20260417T090000Z",
          status: "draft",
          content: "",
          validationSummary: "valid: 0 errors, 0 warnings",
          diffSummary: "patch keys: countries",
          generatedFromSnapshotIds: '["snapshot_3b"]',
          createdAt: new Date("2026-04-17T09:00:01.000Z"),
          updatedAt: new Date("2026-04-17T09:00:01.000Z"),
        }),
      },
    };

    const fetchImpl = jest.fn().mockResolvedValue({
      ok: true,
      text: async () => `
        <html>
          <body>
            <h3>Steuersatz/Steuerberechnung/Bemessungsgrundlage</h3>
            <p>Der Regelsteuersatz beträgt 19 Prozent. Bestimmte Umsätze werden mit einem ermäßigten Steuersatz von 7 Prozent besteuert.</p>
          </body>
        </html>
      `,
    });

    const result = await runSourceRegistry("de_bzst_vat", {
      db,
      fetchImpl: fetchImpl as unknown as typeof fetch,
      now: new Date("2026-04-17T09:00:00.000Z"),
    });

    expect(fetchImpl).toHaveBeenCalledWith(
      "https://www.bundesfinanzministerium.de/Web/DE/Service/FAQ_Glossar/Glossar/Functions/glossar.html?lv2=176942&lv3=507052",
      {
        headers: {
          Accept: "text/html",
          "Accept-Language": "en-US,en;q=0.9",
          "User-Agent":
            "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/135.0.0.0 Safari/537.36",
        },
      }
    );
    expect(result.importResult.content.countries.find((country) => country.code === "DE")?.vat).toBe(0.19);
  });

  it("runs a France economy VAT source registry and updates France VAT", async () => {
    const db = {
      sourceRegistry: {
        findUnique: jest.fn().mockResolvedValue({
          id: "source_3c",
          key: "fr_economie_vat",
          name: "France Economy VAT",
          sourceType: "country_vat_table",
          sourceUrl: "https://www.impots.gouv.fr/particulier/plusieurs-taux-de-tva",
          collectorKind: "country_vat_rates",
          fetchMode: "html",
          parserKind: "country_vat_rates_fr_economie_html_v1",
          config: null,
          isEnabled: true,
          lastFetchedAt: null,
          lastRunStatus: null,
          lastError: null,
          createdAt: new Date("2026-04-17T08:40:00.000Z"),
          updatedAt: new Date("2026-04-17T08:40:00.000Z"),
        }),
        update: jest.fn().mockResolvedValue({
          id: "source_3c",
          key: "fr_economie_vat",
          name: "France Economy VAT",
          sourceType: "country_vat_table",
          sourceUrl: "https://www.impots.gouv.fr/particulier/plusieurs-taux-de-tva",
          collectorKind: "country_vat_rates",
          fetchMode: "html",
          parserKind: "country_vat_rates_fr_economie_html_v1",
          config: null,
          isEnabled: true,
          lastFetchedAt: new Date("2026-04-17T09:10:00.000Z"),
          lastRunStatus: "success",
          lastError: null,
          createdAt: new Date("2026-04-17T08:40:00.000Z"),
          updatedAt: new Date("2026-04-17T09:10:00.000Z"),
        }),
      },
      ruleConfig: {
        findFirst: jest.fn().mockResolvedValue({
          id: "config_1",
          version: "2026.04.12",
          isActive: true,
          content: JSON.stringify(activeRules),
          createdAt: new Date("2026-04-12T09:00:00.000Z"),
          updatedAt: new Date("2026-04-12T09:00:00.000Z"),
        }),
      },
      sourceSnapshot: {
        create: jest.fn().mockResolvedValue({
          id: "snapshot_3c",
          sourceType: "country_vat_table",
          sourceKey: "fr_economie_vat",
          sourceUrl: "https://www.impots.gouv.fr/particulier/plusieurs-taux-de-tva",
          fetchedAt: new Date("2026-04-17T09:10:00.000Z"),
          status: "imported",
          rawContent: "",
          parsedContent: "",
          parseError: null,
          createdAt: new Date("2026-04-17T09:10:00.000Z"),
          updatedAt: new Date("2026-04-17T09:10:00.000Z"),
        }),
      },
      ruleDraft: {
        create: jest.fn().mockResolvedValue({
          id: "draft_3c",
          version: "draft-20260417T091000Z",
          status: "draft",
          content: "",
          validationSummary: "valid: 0 errors, 0 warnings",
          diffSummary: "patch keys: countries",
          generatedFromSnapshotIds: '["snapshot_3c"]',
          createdAt: new Date("2026-04-17T09:10:01.000Z"),
          updatedAt: new Date("2026-04-17T09:10:01.000Z"),
        }),
      },
    };

    const fetchImpl = jest.fn().mockResolvedValue({
          ok: true,
          text: async () => `
            <html>
              <body>
                <h1>Plusieurs taux de TVA</h1>
                <p>Le taux normal de TVA de 20 % concerne la majorité des ventes de biens et des prestations de services.</p>
              </body>
            </html>
          `,
    });

    const result = await runSourceRegistry("fr_economie_vat", {
      db,
      fetchImpl: fetchImpl as unknown as typeof fetch,
      now: new Date("2026-04-17T09:10:00.000Z"),
    });

    expect(result.importResult.content.countries.find((country) => country.code === "FR")?.vat).toBe(0.2);
  });

  it("runs a Spain administration VAT source registry and updates Spain VAT", async () => {
    const db = {
      sourceRegistry: {
        findUnique: jest.fn().mockResolvedValue({
          id: "source_3d",
          key: "es_administracion_vat",
          name: "Spain Administration VAT",
          sourceType: "country_vat_table",
          sourceUrl:
            "https://administracion.gob.es/pag_Home/en/Tu-espacio-europeo/derechos-obligaciones/empresas/impuestos/IVA/tipos-exenciones.html",
          collectorKind: "country_vat_rates",
          fetchMode: "html",
          parserKind: "country_vat_rates_es_administracion_html_v1",
          config: null,
          isEnabled: true,
          lastFetchedAt: null,
          lastRunStatus: null,
          lastError: null,
          createdAt: new Date("2026-04-17T09:40:00.000Z"),
          updatedAt: new Date("2026-04-17T09:40:00.000Z"),
        }),
        update: jest.fn().mockResolvedValue({
          id: "source_3d",
          key: "es_administracion_vat",
          name: "Spain Administration VAT",
          sourceType: "country_vat_table",
          sourceUrl:
            "https://administracion.gob.es/pag_Home/en/Tu-espacio-europeo/derechos-obligaciones/empresas/impuestos/IVA/tipos-exenciones.html",
          collectorKind: "country_vat_rates",
          fetchMode: "html",
          parserKind: "country_vat_rates_es_administracion_html_v1",
          config: null,
          isEnabled: true,
          lastFetchedAt: new Date("2026-04-17T10:00:00.000Z"),
          lastRunStatus: "success",
          lastError: null,
          createdAt: new Date("2026-04-17T09:40:00.000Z"),
          updatedAt: new Date("2026-04-17T10:00:00.000Z"),
        }),
      },
      ruleConfig: {
        findFirst: jest.fn().mockResolvedValue({
          id: "config_es",
          version: "2026.04.12",
          isActive: true,
          content: JSON.stringify(activeRules),
          createdAt: new Date("2026-04-12T09:00:00.000Z"),
          updatedAt: new Date("2026-04-12T09:00:00.000Z"),
        }),
      },
      sourceSnapshot: {
        create: jest.fn().mockResolvedValue({
          id: "snapshot_es",
          sourceType: "country_vat_table",
          sourceKey: "es_administracion_vat",
          sourceUrl:
            "https://administracion.gob.es/pag_Home/en/Tu-espacio-europeo/derechos-obligaciones/empresas/impuestos/IVA/tipos-exenciones.html",
          fetchedAt: new Date("2026-04-17T10:00:00.000Z"),
          status: "imported",
          rawContent: "",
          parsedContent: "",
          parseError: null,
          createdAt: new Date("2026-04-17T10:00:00.000Z"),
          updatedAt: new Date("2026-04-17T10:00:00.000Z"),
        }),
      },
      ruleDraft: {
        create: jest.fn().mockResolvedValue({
          id: "draft_es",
          version: "draft-20260417T100000Z",
          status: "draft",
          content: "",
          validationSummary: "valid: 0 errors, 0 warnings",
          diffSummary: "patch keys: countries",
          generatedFromSnapshotIds: '["snapshot_es"]',
          createdAt: new Date("2026-04-17T10:00:01.000Z"),
          updatedAt: new Date("2026-04-17T10:00:01.000Z"),
        }),
      },
    };

    const fetchImpl = jest.fn().mockResolvedValue({
      ok: true,
      text: async () => `
        <html>
          <body>
            <h2>VAT: Rates and exemptions</h2>
            <p>The standard rate of VAT is 21%.</p>
            <p>The current reduced rates are 10%, 4% and 0%.</p>
          </body>
        </html>
      `,
    });

    const result = await runSourceRegistry("es_administracion_vat", {
      db,
      fetchImpl: fetchImpl as unknown as typeof fetch,
      now: new Date("2026-04-17T10:00:00.000Z"),
    });

    expect(fetchImpl).toHaveBeenCalledWith(
      "https://administracion.gob.es/pag_Home/en/Tu-espacio-europeo/derechos-obligaciones/empresas/impuestos/IVA/tipos-exenciones.html",
      {
        headers: {
          Accept: "text/html",
          "Accept-Language": "en-US,en;q=0.9",
          "User-Agent":
            "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/135.0.0.0 Safari/537.36",
        },
      }
    );
    expect(result.importResult.content.countries.find((country) => country.code === "ES")?.vat).toBe(0.21);
  });

  it("runs a Netherlands government VAT source registry and updates Netherlands VAT", async () => {
    const db = {
      sourceRegistry: {
        findUnique: jest.fn().mockResolvedValue({
          id: "source_3e",
          key: "nl_government_vat",
          name: "Netherlands Government VAT",
          sourceType: "country_vat_table",
          sourceUrl: "https://www.government.nl/topics/vat/vat-rates-and-exemptions",
          collectorKind: "country_vat_rates",
          fetchMode: "html",
          parserKind: "country_vat_rates_nl_government_html_v1",
          config: null,
          isEnabled: true,
          lastFetchedAt: null,
          lastRunStatus: null,
          lastError: null,
          createdAt: new Date("2026-04-17T10:10:00.000Z"),
          updatedAt: new Date("2026-04-17T10:10:00.000Z"),
        }),
        update: jest.fn().mockResolvedValue({
          id: "source_3e",
          key: "nl_government_vat",
          name: "Netherlands Government VAT",
          sourceType: "country_vat_table",
          sourceUrl: "https://www.government.nl/topics/vat/vat-rates-and-exemptions",
          collectorKind: "country_vat_rates",
          fetchMode: "html",
          parserKind: "country_vat_rates_nl_government_html_v1",
          config: null,
          isEnabled: true,
          lastFetchedAt: new Date("2026-04-17T10:20:00.000Z"),
          lastRunStatus: "success",
          lastError: null,
          createdAt: new Date("2026-04-17T10:10:00.000Z"),
          updatedAt: new Date("2026-04-17T10:20:00.000Z"),
        }),
      },
      ruleConfig: {
        findFirst: jest.fn().mockResolvedValue({
          id: "config_nl",
          version: "2026.04.12",
          isActive: true,
          content: JSON.stringify(activeRules),
          createdAt: new Date("2026-04-12T09:00:00.000Z"),
          updatedAt: new Date("2026-04-12T09:00:00.000Z"),
        }),
      },
      sourceSnapshot: {
        create: jest.fn().mockResolvedValue({
          id: "snapshot_nl",
          sourceType: "country_vat_table",
          sourceKey: "nl_government_vat",
          sourceUrl: "https://www.government.nl/topics/vat/vat-rates-and-exemptions",
          fetchedAt: new Date("2026-04-17T10:20:00.000Z"),
          status: "imported",
          rawContent: "",
          parsedContent: "",
          parseError: null,
          createdAt: new Date("2026-04-17T10:20:00.000Z"),
          updatedAt: new Date("2026-04-17T10:20:00.000Z"),
        }),
      },
      ruleDraft: {
        create: jest.fn().mockResolvedValue({
          id: "draft_nl",
          version: "draft-20260417T102000Z",
          status: "draft",
          content: "",
          validationSummary: "valid: 0 errors, 0 warnings",
          diffSummary: "patch keys: countries",
          generatedFromSnapshotIds: '["snapshot_nl"]',
          createdAt: new Date("2026-04-17T10:20:01.000Z"),
          updatedAt: new Date("2026-04-17T10:20:01.000Z"),
        }),
      },
    };

    const fetchImpl = jest.fn().mockResolvedValue({
      ok: true,
      text: async () => `
        <html>
          <body>
            <h1>VAT rates and exemptions</h1>
            <p>In the Netherlands, the standard VAT rate is 21%.</p>
            <p>There are two additional special rates: the 9% rate and the 0% rate.</p>
          </body>
        </html>
      `,
    });

    const result = await runSourceRegistry("nl_government_vat", {
      db,
      fetchImpl: fetchImpl as unknown as typeof fetch,
      now: new Date("2026-04-17T10:20:00.000Z"),
    });

    expect(fetchImpl).toHaveBeenCalledWith("https://www.government.nl/topics/vat/vat-rates-and-exemptions", {
      headers: {
        Accept: "text/html",
        "Accept-Language": "en-US,en;q=0.9",
        "User-Agent":
          "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/135.0.0.0 Safari/537.36",
      },
    });
    expect(result.importResult.content.countries.find((country) => country.code === "NL")?.vat).toBe(0.21);
  });

  it("runs a Poland tax portal VAT source registry and updates Poland VAT", async () => {
    const db = {
      sourceRegistry: {
        findUnique: jest.fn().mockResolvedValue({
          id: "source_3f",
          key: "pl_podatki_vat",
          name: "Poland Tax Portal VAT",
          sourceType: "country_vat_table",
          sourceUrl: "https://www.podatki.gov.pl/en/value-added-tax/general-vat-rules-and-rates/list-of-vat-rates/",
          collectorKind: "country_vat_rates",
          fetchMode: "html",
          parserKind: "country_vat_rates_pl_podatki_html_v1",
          config: null,
          isEnabled: true,
          lastFetchedAt: null,
          lastRunStatus: null,
          lastError: null,
          createdAt: new Date("2026-04-17T10:30:00.000Z"),
          updatedAt: new Date("2026-04-17T10:30:00.000Z"),
        }),
        update: jest.fn().mockResolvedValue({
          id: "source_3f",
          key: "pl_podatki_vat",
          name: "Poland Tax Portal VAT",
          sourceType: "country_vat_table",
          sourceUrl: "https://www.podatki.gov.pl/en/value-added-tax/general-vat-rules-and-rates/list-of-vat-rates/",
          collectorKind: "country_vat_rates",
          fetchMode: "html",
          parserKind: "country_vat_rates_pl_podatki_html_v1",
          config: null,
          isEnabled: true,
          lastFetchedAt: new Date("2026-04-17T10:40:00.000Z"),
          lastRunStatus: "success",
          lastError: null,
          createdAt: new Date("2026-04-17T10:30:00.000Z"),
          updatedAt: new Date("2026-04-17T10:40:00.000Z"),
        }),
      },
      ruleConfig: {
        findFirst: jest.fn().mockResolvedValue({
          id: "config_pl",
          version: "2026.04.12",
          isActive: true,
          content: JSON.stringify(activeRules),
          createdAt: new Date("2026-04-12T09:00:00.000Z"),
          updatedAt: new Date("2026-04-12T09:00:00.000Z"),
        }),
      },
      sourceSnapshot: {
        create: jest.fn().mockResolvedValue({
          id: "snapshot_pl",
          sourceType: "country_vat_table",
          sourceKey: "pl_podatki_vat",
          sourceUrl: "https://www.podatki.gov.pl/en/value-added-tax/general-vat-rules-and-rates/list-of-vat-rates/",
          fetchedAt: new Date("2026-04-17T10:40:00.000Z"),
          status: "imported",
          rawContent: "",
          parsedContent: "",
          parseError: null,
          createdAt: new Date("2026-04-17T10:40:00.000Z"),
          updatedAt: new Date("2026-04-17T10:40:00.000Z"),
        }),
      },
      ruleDraft: {
        create: jest.fn().mockResolvedValue({
          id: "draft_pl",
          version: "draft-20260417T104000Z",
          status: "draft",
          content: "",
          validationSummary: "valid: 0 errors, 0 warnings",
          diffSummary: "patch keys: countries",
          generatedFromSnapshotIds: '["snapshot_pl"]',
          createdAt: new Date("2026-04-17T10:40:01.000Z"),
          updatedAt: new Date("2026-04-17T10:40:01.000Z"),
        }),
      },
    };

    const fetchImpl = jest.fn().mockResolvedValue({
      ok: true,
      text: async () => `
        <html>
          <body>
            <h1>List of VAT rates</h1>
            <h2>Standard rate</h2>
            <p>The standard VAT rate is 23%.</p>
            <h2>Reduced rates</h2>
            <p>The following reduced rates are applicable in Poland: 8%, 5%, 0%.</p>
          </body>
        </html>
      `,
    });

    const result = await runSourceRegistry("pl_podatki_vat", {
      db,
      fetchImpl: fetchImpl as unknown as typeof fetch,
      now: new Date("2026-04-17T10:40:00.000Z"),
    });

    expect(fetchImpl).toHaveBeenCalledWith(
      "https://www.podatki.gov.pl/en/value-added-tax/general-vat-rules-and-rates/list-of-vat-rates/",
      {
        headers: {
          Accept: "text/html",
          "Accept-Language": "en-US,en;q=0.9",
          "User-Agent":
            "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/135.0.0.0 Safari/537.36",
        },
      }
    );
    expect(result.importResult.content.countries.find((country) => country.code === "PL")?.vat).toBe(0.23);
  });

  it("runs an Italy revenue agency VAT source registry and updates Italy VAT", async () => {
    const db = {
      sourceRegistry: {
        findUnique: jest.fn().mockResolvedValue({
          id: "source_3g",
          key: "it_agenzia_vat",
          name: "Italy Revenue Agency VAT",
          sourceType: "country_vat_table",
          sourceUrl: "https://www1.agenziaentrate.gov.it/web_app_entrate/agevolazioni_risparmio_energetico.html",
          collectorKind: "country_vat_rates",
          fetchMode: "html",
          parserKind: "country_vat_rates_it_agenzia_html_v1",
          config: null,
          isEnabled: true,
          lastFetchedAt: null,
          lastRunStatus: null,
          lastError: null,
          createdAt: new Date("2026-04-17T10:50:00.000Z"),
          updatedAt: new Date("2026-04-17T10:50:00.000Z"),
        }),
        update: jest.fn().mockResolvedValue({
          id: "source_3g",
          key: "it_agenzia_vat",
          name: "Italy Revenue Agency VAT",
          sourceType: "country_vat_table",
          sourceUrl: "https://www1.agenziaentrate.gov.it/web_app_entrate/agevolazioni_risparmio_energetico.html",
          collectorKind: "country_vat_rates",
          fetchMode: "html",
          parserKind: "country_vat_rates_it_agenzia_html_v1",
          config: null,
          isEnabled: true,
          lastFetchedAt: new Date("2026-04-17T11:00:00.000Z"),
          lastRunStatus: "success",
          lastError: null,
          createdAt: new Date("2026-04-17T10:50:00.000Z"),
          updatedAt: new Date("2026-04-17T11:00:00.000Z"),
        }),
      },
      ruleConfig: {
        findFirst: jest.fn().mockResolvedValue({
          id: "config_it",
          version: "2026.04.12",
          isActive: true,
          content: JSON.stringify(activeRules),
          createdAt: new Date("2026-04-12T09:00:00.000Z"),
          updatedAt: new Date("2026-04-12T09:00:00.000Z"),
        }),
      },
      sourceSnapshot: {
        create: jest.fn().mockResolvedValue({
          id: "snapshot_it",
          sourceType: "country_vat_table",
          sourceKey: "it_agenzia_vat",
          sourceUrl: "https://www1.agenziaentrate.gov.it/web_app_entrate/agevolazioni_risparmio_energetico.html",
          fetchedAt: new Date("2026-04-17T11:00:00.000Z"),
          status: "imported",
          rawContent: "",
          parsedContent: "",
          parseError: null,
          createdAt: new Date("2026-04-17T11:00:00.000Z"),
          updatedAt: new Date("2026-04-17T11:00:00.000Z"),
        }),
      },
      ruleDraft: {
        create: jest.fn().mockResolvedValue({
          id: "draft_it",
          version: "draft-20260417T110000Z",
          status: "draft",
          content: "",
          validationSummary: "valid: 0 errors, 0 warnings",
          diffSummary: "patch keys: countries",
          generatedFromSnapshotIds: '["snapshot_it"]',
          createdAt: new Date("2026-04-17T11:00:01.000Z"),
          updatedAt: new Date("2026-04-17T11:00:01.000Z"),
        }),
      },
    };

    const fetchImpl = jest.fn().mockResolvedValue({
      ok: true,
      text: async () => `
        <html>
          <body>
            <p>Su questi 3.000 euro di beni significativi, l'Iva al 10% si applica solo su 2.300 euro.</p>
            <p>Sul valore residuo (700 euro) l'Iva si applica nella misura ordinaria del 22%.</p>
          </body>
        </html>
      `,
    });

    const result = await runSourceRegistry("it_agenzia_vat", {
      db,
      fetchImpl: fetchImpl as unknown as typeof fetch,
      now: new Date("2026-04-17T11:00:00.000Z"),
    });

    expect(fetchImpl).toHaveBeenCalledWith(
      "https://www1.agenziaentrate.gov.it/web_app_entrate/agevolazioni_risparmio_energetico.html",
      {
        headers: {
          Accept: "text/html",
          "Accept-Language": "en-US,en;q=0.9",
          "User-Agent":
            "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/135.0.0.0 Safari/537.36",
        },
      }
    );
    expect(result.importResult.content.countries.find((country) => country.code === "IT")?.vat).toBe(0.22);
  });

  it("runs a Belgium portal VAT source registry and updates Belgium VAT", async () => {
    const db = {
      sourceRegistry: {
        findUnique: jest.fn().mockResolvedValue({
          id: "source_3h",
          key: "be_belgium_vat",
          name: "Belgium Portal VAT",
          sourceType: "country_vat_table",
          sourceUrl: "https://www.belgium.be/en/economy/business/taxation_and_accounting/tva",
          collectorKind: "country_vat_rates",
          fetchMode: "html",
          parserKind: "country_vat_rates_be_belgium_html_v1",
          config: null,
          isEnabled: true,
          lastFetchedAt: null,
          lastRunStatus: null,
          lastError: null,
          createdAt: new Date("2026-04-17T11:10:00.000Z"),
          updatedAt: new Date("2026-04-17T11:10:00.000Z"),
        }),
        update: jest.fn().mockResolvedValue({
          id: "source_3h",
          key: "be_belgium_vat",
          name: "Belgium Portal VAT",
          sourceType: "country_vat_table",
          sourceUrl: "https://www.belgium.be/en/economy/business/taxation_and_accounting/tva",
          collectorKind: "country_vat_rates",
          fetchMode: "html",
          parserKind: "country_vat_rates_be_belgium_html_v1",
          config: null,
          isEnabled: true,
          lastFetchedAt: new Date("2026-04-17T11:20:00.000Z"),
          lastRunStatus: "success",
          lastError: null,
          createdAt: new Date("2026-04-17T11:10:00.000Z"),
          updatedAt: new Date("2026-04-17T11:20:00.000Z"),
        }),
      },
      ruleConfig: {
        findFirst: jest.fn().mockResolvedValue({
          id: "config_be",
          version: "2026.04.12",
          isActive: true,
          content: JSON.stringify(activeRules),
          createdAt: new Date("2026-04-12T09:00:00.000Z"),
          updatedAt: new Date("2026-04-12T09:00:00.000Z"),
        }),
      },
      sourceSnapshot: {
        create: jest.fn().mockResolvedValue({
          id: "snapshot_be",
          sourceType: "country_vat_table",
          sourceKey: "be_belgium_vat",
          sourceUrl: "https://www.belgium.be/en/economy/business/taxation_and_accounting/tva",
          fetchedAt: new Date("2026-04-17T11:20:00.000Z"),
          status: "imported",
          rawContent: "",
          parsedContent: "",
          parseError: null,
          createdAt: new Date("2026-04-17T11:20:00.000Z"),
          updatedAt: new Date("2026-04-17T11:20:00.000Z"),
        }),
      },
      ruleDraft: {
        create: jest.fn().mockResolvedValue({
          id: "draft_be",
          version: "draft-20260417T112000Z",
          status: "draft",
          content: "",
          validationSummary: "valid: 0 errors, 0 warnings",
          diffSummary: "patch keys: countries",
          generatedFromSnapshotIds: '["snapshot_be"]',
          createdAt: new Date("2026-04-17T11:20:01.000Z"),
          updatedAt: new Date("2026-04-17T11:20:01.000Z"),
        }),
      },
    };

    const fetchImpl = jest.fn().mockResolvedValue({
      ok: true,
      text: async () => `
        <html>
          <body>
            <h1>TVA</h1>
            <p>The normal rate is 21%. However, the lower rates of 0%, 6% and 12% are applied to certain categories of goods and services.</p>
          </body>
        </html>
      `,
    });

    const result = await runSourceRegistry("be_belgium_vat", {
      db,
      fetchImpl: fetchImpl as unknown as typeof fetch,
      now: new Date("2026-04-17T11:20:00.000Z"),
    });

    expect(fetchImpl).toHaveBeenCalledWith("https://www.belgium.be/en/economy/business/taxation_and_accounting/tva", {
      headers: {
        Accept: "text/html",
        "Accept-Language": "en-US,en;q=0.9",
        "User-Agent":
          "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/135.0.0.0 Safari/537.36",
      },
    });
    expect(result.importResult.content.countries.find((country) => country.code === "BE")?.vat).toBe(0.21);
  });

  it("runs an Austria USP VAT source registry and updates Austria VAT", async () => {
    const db = {
      sourceRegistry: {
        findUnique: jest.fn().mockResolvedValue({
          id: "source_3i",
          key: "at_usp_vat",
          name: "Austria USP VAT",
          sourceType: "country_vat_table",
          sourceUrl:
            "https://www.usp.gv.at/themen/steuern-finanzen/umsatzsteuer-ueberblick/steuersaetze-und-steuerbefreiungen-der-umsatzsteuer.html",
          collectorKind: "country_vat_rates",
          fetchMode: "html",
          parserKind: "country_vat_rates_at_usp_html_v1",
          config: null,
          isEnabled: true,
          lastFetchedAt: null,
          lastRunStatus: null,
          lastError: null,
          createdAt: new Date("2026-04-17T11:30:00.000Z"),
          updatedAt: new Date("2026-04-17T11:30:00.000Z"),
        }),
        update: jest.fn().mockResolvedValue({
          id: "source_3i",
          key: "at_usp_vat",
          name: "Austria USP VAT",
          sourceType: "country_vat_table",
          sourceUrl:
            "https://www.usp.gv.at/themen/steuern-finanzen/umsatzsteuer-ueberblick/steuersaetze-und-steuerbefreiungen-der-umsatzsteuer.html",
          collectorKind: "country_vat_rates",
          fetchMode: "html",
          parserKind: "country_vat_rates_at_usp_html_v1",
          config: null,
          isEnabled: true,
          lastFetchedAt: new Date("2026-04-17T11:40:00.000Z"),
          lastRunStatus: "success",
          lastError: null,
          createdAt: new Date("2026-04-17T11:30:00.000Z"),
          updatedAt: new Date("2026-04-17T11:40:00.000Z"),
        }),
      },
      ruleConfig: {
        findFirst: jest.fn().mockResolvedValue({
          id: "config_at",
          version: "2026.04.12",
          isActive: true,
          content: JSON.stringify(activeRules),
          createdAt: new Date("2026-04-12T09:00:00.000Z"),
          updatedAt: new Date("2026-04-12T09:00:00.000Z"),
        }),
      },
      sourceSnapshot: {
        create: jest.fn().mockResolvedValue({
          id: "snapshot_at",
          sourceType: "country_vat_table",
          sourceKey: "at_usp_vat",
          sourceUrl:
            "https://www.usp.gv.at/themen/steuern-finanzen/umsatzsteuer-ueberblick/steuersaetze-und-steuerbefreiungen-der-umsatzsteuer.html",
          fetchedAt: new Date("2026-04-17T11:40:00.000Z"),
          status: "imported",
          rawContent: "",
          parsedContent: "",
          parseError: null,
          createdAt: new Date("2026-04-17T11:40:00.000Z"),
          updatedAt: new Date("2026-04-17T11:40:00.000Z"),
        }),
      },
      ruleDraft: {
        create: jest.fn().mockResolvedValue({
          id: "draft_at",
          version: "draft-20260417T114000Z",
          status: "draft",
          content: "",
          validationSummary: "valid: 0 errors, 0 warnings",
          diffSummary: "patch keys: countries",
          generatedFromSnapshotIds: '["snapshot_at"]',
          createdAt: new Date("2026-04-17T11:40:01.000Z"),
          updatedAt: new Date("2026-04-17T11:40:01.000Z"),
        }),
      },
    };

    const fetchImpl = jest.fn().mockResolvedValue({
      ok: true,
      text: async () => `
        <html>
          <body>
            <h1>Steuersätze und Steuerbefreiungen der Umsatzsteuer</h1>
            <p>Der Normalsteuersatz der Umsatzsteuer beträgt 20 Prozent.</p>
            <p>Die wichtigsten Steuersätze sind der allgemeine Steuersatz von 20 Prozent und die ermäßigten Steuersätze von 10 Prozent und 13 Prozent.</p>
          </body>
        </html>
      `,
    });

    const result = await runSourceRegistry("at_usp_vat", {
      db,
      fetchImpl: fetchImpl as unknown as typeof fetch,
      now: new Date("2026-04-17T11:40:00.000Z"),
    });

    expect(fetchImpl).toHaveBeenCalledWith(
      "https://www.usp.gv.at/themen/steuern-finanzen/umsatzsteuer-ueberblick/steuersaetze-und-steuerbefreiungen-der-umsatzsteuer.html",
      {
        headers: {
          Accept: "text/html",
          "Accept-Language": "en-US,en;q=0.9",
          "User-Agent":
            "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/135.0.0.0 Safari/537.36",
        },
      }
    );
    expect(result.importResult.content.countries.find((country) => country.code === "AT")?.vat).toBe(0.2);
  });

  it("runs a PayPal pricing HTML source registry and updates payment fees", async () => {
    const db = {
      sourceRegistry: {
        findUnique: jest.fn().mockResolvedValue({
          id: "source_4",
          key: "paypal_pricing",
          name: "PayPal Pricing",
          sourceType: "payment_method_fee_table",
          sourceUrl: "https://pep.paypal.com/us/business/fees",
          collectorKind: "payment_method_rates",
          fetchMode: "html",
          parserKind: "payment_method_rates_paypal_pricing_html_v1",
          config: null,
          isEnabled: true,
          lastFetchedAt: null,
          lastRunStatus: null,
          lastError: null,
          createdAt: new Date("2026-04-15T08:00:00.000Z"),
          updatedAt: new Date("2026-04-15T08:00:00.000Z"),
        }),
        update: jest.fn().mockResolvedValue({
          id: "source_4",
          key: "paypal_pricing",
          name: "PayPal Pricing",
          sourceType: "payment_method_fee_table",
          sourceUrl: "https://pep.paypal.com/us/business/fees",
          collectorKind: "payment_method_rates",
          fetchMode: "html",
          parserKind: "payment_method_rates_paypal_pricing_html_v1",
          config: null,
          isEnabled: true,
          lastFetchedAt: new Date("2026-04-15T09:00:00.000Z"),
          lastRunStatus: "success",
          lastError: null,
          createdAt: new Date("2026-04-15T08:00:00.000Z"),
          updatedAt: new Date("2026-04-15T09:00:00.000Z"),
        }),
      },
      ruleConfig: {
        findFirst: jest.fn().mockResolvedValue({
          id: "config_1",
          version: "2026.04.12",
          isActive: true,
          content: JSON.stringify(activeRules),
          createdAt: new Date("2026-04-12T09:00:00.000Z"),
          updatedAt: new Date("2026-04-12T09:00:00.000Z"),
        }),
      },
      sourceSnapshot: {
        create: jest.fn().mockResolvedValue({
          id: "snapshot_4",
          sourceType: "payment_method_fee_table",
          sourceKey: "paypal_pricing",
          sourceUrl: "https://pep.paypal.com/us/business/fees",
          fetchedAt: new Date("2026-04-15T09:00:00.000Z"),
          status: "imported",
          rawContent: "",
          parsedContent: "",
          parseError: null,
          createdAt: new Date("2026-04-15T09:00:00.000Z"),
          updatedAt: new Date("2026-04-15T09:00:00.000Z"),
        }),
      },
      ruleDraft: {
        create: jest.fn().mockResolvedValue({
          id: "draft_4",
          version: "draft-20260415T090000Z",
          status: "draft",
          content: "",
          validationSummary: "valid: 0 errors, 0 warnings",
          diffSummary: "patch keys: paymentMethods",
          generatedFromSnapshotIds: '["snapshot_4"]',
          createdAt: new Date("2026-04-15T09:00:01.000Z"),
          updatedAt: new Date("2026-04-15T09:00:01.000Z"),
        }),
      },
    };

    const fetchImpl = jest.fn().mockResolvedValue({
      ok: true,
      text: async () => `
        <html>
          <body>
            <section>
              <h3>Expanded Checkout</h3>
              <p>Credit and debit cards</p>
              <p>2.89%</p>
              <p>+ $0.29 per transaction</p>
            </section>
          </body>
        </html>
      `,
    });

    const result = await runSourceRegistry("paypal_pricing", {
      db,
      fetchImpl: fetchImpl as unknown as typeof fetch,
      now: new Date("2026-04-15T09:00:00.000Z"),
    });

    expect(fetchImpl).toHaveBeenCalledWith("https://pep.paypal.com/us/business/fees", {
      headers: {
        Accept: "text/html",
        "Accept-Language": "en-US,en;q=0.9",
        "User-Agent":
          "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/135.0.0.0 Safari/537.36",
      },
    });
    expect(result.importResult.content.paymentMethods.find((method) => method.id === "credit_card")?.rate).toBe(0.0289);
    expect(
      result.importResult.content.paymentMethods.find((method) => method.id === "credit_card")?.checkoutFixedFee
    ).toBe(0.29);
  });

  it("runs an auth_api Wise quote source registry with headers and JSON body", async () => {
    const db = {
      sourceRegistry: {
        findUnique: jest.fn().mockResolvedValue({
          id: "source_5",
          key: "wise_quote",
          name: "Wise Quote",
          sourceType: "payment_method_fee_table",
          sourceUrl: "https://api.wise.com/v3/quotes",
          collectorKind: "payment_method_rates",
          fetchMode: "auth_api",
          parserKind: "payment_method_rates_wise_quote_json_v1",
          config: JSON.stringify({
            method: "POST",
            headers: {
              Authorization: "Bearer token-123",
            },
            body: {
              sourceCurrency: "EUR",
              targetCurrency: "USD",
              sourceAmount: 100,
            },
            providerKey: "wise",
            paymentMethodId: "wise",
            preferredPayIn: "BALANCE",
            name: "Wise",
          }),
          isEnabled: true,
          lastFetchedAt: null,
          lastRunStatus: null,
          lastError: null,
          createdAt: new Date("2026-04-15T08:00:00.000Z"),
          updatedAt: new Date("2026-04-15T08:00:00.000Z"),
        }),
        update: jest.fn().mockResolvedValue({
          id: "source_5",
          key: "wise_quote",
          name: "Wise Quote",
          sourceType: "payment_method_fee_table",
          sourceUrl: "https://api.wise.com/v3/quotes",
          collectorKind: "payment_method_rates",
          fetchMode: "auth_api",
          parserKind: "payment_method_rates_wise_quote_json_v1",
          config: null,
          isEnabled: true,
          lastFetchedAt: new Date("2026-04-15T09:00:00.000Z"),
          lastRunStatus: "success",
          lastError: null,
          createdAt: new Date("2026-04-15T08:00:00.000Z"),
          updatedAt: new Date("2026-04-15T09:00:00.000Z"),
        }),
      },
      ruleConfig: {
        findFirst: jest.fn().mockResolvedValue({
          id: "config_1",
          version: "2026.04.12",
          isActive: true,
          content: JSON.stringify(activeRules),
          createdAt: new Date("2026-04-12T09:00:00.000Z"),
          updatedAt: new Date("2026-04-12T09:00:00.000Z"),
        }),
      },
      sourceSnapshot: {
        create: jest.fn().mockResolvedValue({
          id: "snapshot_5",
          sourceType: "payment_method_fee_table",
          sourceKey: "wise_quote",
          sourceUrl: "https://api.wise.com/v3/quotes",
          fetchedAt: new Date("2026-04-15T09:00:00.000Z"),
          status: "imported",
          rawContent: "",
          parsedContent: "",
          parseError: null,
          createdAt: new Date("2026-04-15T09:00:00.000Z"),
          updatedAt: new Date("2026-04-15T09:00:00.000Z"),
        }),
      },
      ruleDraft: {
        create: jest.fn().mockResolvedValue({
          id: "draft_5",
          version: "draft-20260415T090000Z",
          status: "draft",
          content: "",
          validationSummary: "valid: 0 errors, 0 warnings",
          diffSummary: "patch keys: paymentMethods",
          generatedFromSnapshotIds: '["snapshot_5"]',
          createdAt: new Date("2026-04-15T09:00:01.000Z"),
          updatedAt: new Date("2026-04-15T09:00:01.000Z"),
        }),
      },
    };

    const fetchImpl = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        sourceCurrency: "EUR",
        sourceAmount: 100,
        paymentOptions: [
          {
            payIn: "BALANCE",
            disabled: false,
            fee: {
              total: 1.2,
            },
          },
        ],
      }),
    });

    const result = await runSourceRegistry("wise_quote", {
      db,
      fetchImpl: fetchImpl as unknown as typeof fetch,
      now: new Date("2026-04-15T09:00:00.000Z"),
    });

    expect(fetchImpl).toHaveBeenCalledWith("https://api.wise.com/v3/quotes", {
      method: "POST",
      headers: {
        Accept: "application/json",
        Authorization: "Bearer token-123",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        sourceCurrency: "EUR",
        targetCurrency: "USD",
        sourceAmount: 100,
      }),
    });
    expect(result.importResult.content.paymentMethods.find((method) => method.id === "wise")?.rate).toBe(0.012);
  });

  it("runs a Stripe pricing HTML source registry and updates stripe cards", async () => {
    const db = {
      sourceRegistry: {
        findUnique: jest.fn().mockResolvedValue({
          id: "source_6",
          key: "stripe_pricing",
          name: "Stripe Pricing",
          sourceType: "payment_method_fee_table",
          sourceUrl: "https://stripe.com/us/pricing",
          collectorKind: "payment_method_rates",
          fetchMode: "html",
          parserKind: "payment_method_rates_stripe_pricing_html_v1",
          config: null,
          isEnabled: true,
          lastFetchedAt: null,
          lastRunStatus: null,
          lastError: null,
          createdAt: new Date("2026-04-17T08:00:00.000Z"),
          updatedAt: new Date("2026-04-17T08:00:00.000Z"),
        }),
        update: jest.fn().mockResolvedValue({
          id: "source_6",
          key: "stripe_pricing",
          name: "Stripe Pricing",
          sourceType: "payment_method_fee_table",
          sourceUrl: "https://stripe.com/us/pricing",
          collectorKind: "payment_method_rates",
          fetchMode: "html",
          parserKind: "payment_method_rates_stripe_pricing_html_v1",
          config: null,
          isEnabled: true,
          lastFetchedAt: new Date("2026-04-17T09:00:00.000Z"),
          lastRunStatus: "success",
          lastError: null,
          createdAt: new Date("2026-04-17T08:00:00.000Z"),
          updatedAt: new Date("2026-04-17T09:00:00.000Z"),
        }),
      },
      ruleConfig: {
        findFirst: jest.fn().mockResolvedValue({
          id: "config_1",
          version: "2026.04.12",
          isActive: true,
          content: JSON.stringify(activeRules),
          createdAt: new Date("2026-04-12T09:00:00.000Z"),
          updatedAt: new Date("2026-04-12T09:00:00.000Z"),
        }),
      },
      sourceSnapshot: {
        create: jest.fn().mockResolvedValue({
          id: "snapshot_6",
          sourceType: "payment_method_fee_table",
          sourceKey: "stripe_pricing",
          sourceUrl: "https://stripe.com/us/pricing",
          fetchedAt: new Date("2026-04-17T09:00:00.000Z"),
          status: "imported",
          rawContent: "",
          parsedContent: "",
          parseError: null,
          createdAt: new Date("2026-04-17T09:00:00.000Z"),
          updatedAt: new Date("2026-04-17T09:00:00.000Z"),
        }),
      },
      ruleDraft: {
        create: jest.fn().mockResolvedValue({
          id: "draft_6",
          version: "draft-20260417T090000Z",
          status: "draft",
          content: "",
          validationSummary: "valid: 0 errors, 0 warnings",
          diffSummary: "patch keys: paymentMethods",
          generatedFromSnapshotIds: '["snapshot_6"]',
          createdAt: new Date("2026-04-17T09:00:01.000Z"),
          updatedAt: new Date("2026-04-17T09:00:01.000Z"),
        }),
      },
    };

    const fetchImpl = jest.fn().mockResolvedValue({
      ok: true,
      text: async () => `
        <html>
          <body>
            <section>
              <h3>Cards and wallets</h3>
              <p>2.9% + 30¢</p>
              <p>per successful transaction for domestic cards</p>
            </section>
          </body>
        </html>
      `,
    });

    const result = await runSourceRegistry("stripe_pricing", {
      db,
      fetchImpl: fetchImpl as unknown as typeof fetch,
      now: new Date("2026-04-17T09:00:00.000Z"),
    });

    expect(fetchImpl).toHaveBeenCalledWith("https://stripe.com/us/pricing", {
      headers: {
        Accept: "text/html",
        "Accept-Language": "en-US,en;q=0.9",
        "User-Agent":
          "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/135.0.0.0 Safari/537.36",
      },
    });
    expect(result.importResult.content.paymentMethods.find((method) => method.id === "stripe_cards")?.rate).toBe(0.029);
    expect(
      result.importResult.content.paymentMethods.find((method) => method.id === "stripe_cards")?.checkoutFixedFee
    ).toBe(0.3);
  });
});
