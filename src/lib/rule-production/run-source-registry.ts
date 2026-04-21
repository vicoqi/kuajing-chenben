import { collectCountryVatRates } from "@/lib/rule-production/collect-country-vat-rates";
import { collectFallbackRates } from "@/lib/rule-production/collect-fallback-rates";
import { collectPaymentMethodRates } from "@/lib/rule-production/collect-payment-method-rates";
import { appendRuleProductionLog } from "@/lib/rule-production/log-run-event";
import { parsePayPalBusinessPricingHtml, parseStripePricingHtml } from "@/lib/rule-production/parse-payment-method-html";
import { parseWiseQuoteResponse } from "@/lib/rule-production/parse-payment-method-quote";
import type { CollectedRuleImportResult } from "@/lib/rule-production/import-collected-rules";
import {
  parseAustriaUspVatHtml,
  parseBelgiumPortalVatHtml,
  parseCountryVatHtmlTable,
  parseDutchGovernmentVatHtml,
  parseGermanBmfVatHtml,
  parseFrenchEconomyVatHtml,
  parseItalianRevenueAgencyVatHtml,
  parsePolishTaxPortalVatHtml,
  parseSpanishAdministrationVatHtml,
} from "@/lib/rule-production/parse-country-vat-html";

type SourceRegistryRecord = {
  id: string;
  key: string;
  name: string;
  sourceType: string;
  sourceUrl: string;
  collectorKind: string;
  fetchMode: string;
  parserKind: string;
  config: string | null;
  isEnabled: boolean;
  lastFetchedAt: Date | null;
  lastRunStatus: string | null;
  lastError: string | null;
  createdAt: Date;
  updatedAt: Date;
};

type SourceRegistryDb = {
  sourceRegistry: {
    findUnique(args: { where: { key: string } }): Promise<SourceRegistryRecord | null>;
    update(args: {
      where: { key: string };
      data: {
        lastFetchedAt?: Date;
        lastRunStatus?: string;
        lastError?: string | null;
      };
    }): Promise<SourceRegistryRecord>;
  };
  ruleConfig: {
    findFirst(args: {
      where: { isActive: boolean };
      orderBy: { createdAt: "asc" | "desc" };
    }): Promise<{
      id: string;
      version: string;
      isActive: boolean;
      content: string;
      createdAt: Date;
      updatedAt: Date;
    } | null>;
  };
  sourceSnapshot: {
    create(args: {
      data: {
        sourceType: string;
        sourceKey: string;
        sourceUrl?: string;
        status: string;
        rawContent: string;
        parsedContent: string;
      };
    }): Promise<{
      id: string;
      sourceType: string;
      sourceKey: string;
      sourceUrl: string | null;
      fetchedAt: Date;
      status: string;
      rawContent: string;
      parsedContent: string | null;
      parseError: string | null;
      createdAt: Date;
      updatedAt: Date;
    }>;
  };
  ruleDraft: {
    create(args: {
      data: {
        version: string;
        status: string;
        content: string;
        validationSummary?: string;
        diffSummary?: string;
        generatedFromSnapshotIds: string;
      };
    }): Promise<{
      id: string;
      version: string;
      status: string;
      content: string;
      validationSummary: string | null;
      diffSummary: string | null;
      generatedFromSnapshotIds: string | null;
      createdAt: Date;
      updatedAt: Date;
    }>;
  };
};

type ParsedSourcePayload =
  | {
      collectorKind: "payment_method_rates";
      version?: string;
      rows: Array<{
        id: string;
        name?: string;
        rate: number | string;
        checkoutRate?: number | string;
        importTaxRate?: number | string;
        providerKey?: string;
        fixedFeeCurrency?: string;
        fixedFee?: number | string;
        checkoutFixedFee?: number | string;
        importTaxFixedFee?: number | string;
      }>;
    }
  | {
      collectorKind: "country_vat_rates";
      version?: string;
      rows: Array<{
        code: string;
        vat: number | string;
        name?: string;
        flag?: string;
      }>;
    }
  | {
      collectorKind: "fallback_rates";
      version?: string;
      rows: Array<{
        code: string;
        rate: number | string;
      }>;
    };

export type RunSourceRegistryResult = {
  registry: SourceRegistryRecord;
  importResult: CollectedRuleImportResult;
  mode: "run" | "probe";
};

export class SourceRegistryRunError extends Error {
  status: number;

  constructor(message: string, status = 400) {
    super(message);
    this.name = "SourceRegistryRunError";
    this.status = status;
  }
}

function isObject(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function readRows(value: unknown) {
  if (Array.isArray(value)) {
    return value;
  }
  if (isObject(value) && Array.isArray(value.rows)) {
    return value.rows;
  }
  return null;
}

function readConfig(config: string | null) {
  if (!config) {
    return {};
  }

  try {
    const parsed = JSON.parse(config) as unknown;
    return isObject(parsed) ? parsed : {};
  } catch {
    return {};
  }
}

function createProbeCollectorDb(db: SourceRegistryDb, sourceKey: string, now: Date) {
  const suffix = now.toISOString().replace(/[-:.]/g, "");

  return {
    ruleConfig: db.ruleConfig,
    sourceSnapshot: {
      async create(args: {
        data: {
          sourceType: string;
          sourceKey: string;
          sourceUrl?: string;
          status: string;
          rawContent: string;
          parsedContent: string;
        };
      }) {
        return {
          id: `probe_snapshot_${sourceKey}_${suffix}`,
          sourceType: args.data.sourceType,
          sourceKey: args.data.sourceKey,
          sourceUrl: args.data.sourceUrl || null,
          fetchedAt: now,
          status: args.data.status,
          rawContent: args.data.rawContent,
          parsedContent: args.data.parsedContent,
          parseError: null,
          createdAt: now,
          updatedAt: now,
        };
      },
    },
    ruleDraft: {
      async create(args: {
        data: {
          version: string;
          status: string;
          content: string;
          validationSummary?: string;
          diffSummary?: string;
          generatedFromSnapshotIds: string;
        };
      }) {
        return {
          id: `probe_draft_${sourceKey}_${suffix}`,
          version: args.data.version,
          status: args.data.status,
          content: args.data.content,
          validationSummary: args.data.validationSummary || null,
          diffSummary: args.data.diffSummary || null,
          generatedFromSnapshotIds: args.data.generatedFromSnapshotIds,
          createdAt: now,
          updatedAt: now,
        };
      },
    },
  };
}

function parseEcbExchangeRates(responseJson: unknown) {
  if (!isObject(responseJson)) {
    throw new SourceRegistryRunError("ecb_exchange_rates_sdmx_json_v1 expects a JSON object");
  }

  const structure = isObject(responseJson.structure) ? responseJson.structure : null;
  const dimensions = structure && isObject(structure.dimensions) ? structure.dimensions : null;
  const seriesDimensions = dimensions && Array.isArray(dimensions.series) ? dimensions.series : [];
  const dataSets = Array.isArray(responseJson.dataSets) ? responseJson.dataSets : [];
  const dataSet = dataSets[0];
  const series = isObject(dataSet) && isObject(dataSet.series) ? dataSet.series : null;

  if (!seriesDimensions.length || !series) {
    throw new SourceRegistryRunError("ecb_exchange_rates_sdmx_json_v1 could not find series dimensions");
  }

  const currencyDimIndex = seriesDimensions.findIndex((dimension) => {
    return isObject(dimension) && dimension.id === "CURRENCY";
  });
  const denominatorDimIndex = seriesDimensions.findIndex((dimension) => {
    return isObject(dimension) && dimension.id === "CURRENCY_DENOM";
  });

  if (currencyDimIndex === -1 || denominatorDimIndex === -1) {
    throw new SourceRegistryRunError("ecb_exchange_rates_sdmx_json_v1 requires CURRENCY and CURRENCY_DENOM");
  }

  const rows = Object.entries(series).flatMap(([seriesKey, seriesValue]) => {
    if (!isObject(seriesValue) || !isObject(seriesValue.observations)) {
      return [];
    }

    const indices = seriesKey.split(":").map((part) => Number(part));
    const currencyDimension = seriesDimensions[currencyDimIndex];
    const denominatorDimension = seriesDimensions[denominatorDimIndex];
    const currencyValues =
      isObject(currencyDimension) && Array.isArray(currencyDimension.values)
        ? currencyDimension.values
        : [];
    const denominatorValues =
      isObject(denominatorDimension) && Array.isArray(denominatorDimension.values)
        ? denominatorDimension.values
        : [];
    const currency = isObject(currencyValues[indices[currencyDimIndex]])
      ? currencyValues[indices[currencyDimIndex]].id
      : undefined;
    const denominator = isObject(denominatorValues[indices[denominatorDimIndex]])
      ? denominatorValues[indices[denominatorDimIndex]].id
      : undefined;

    if (typeof currency !== "string" || denominator !== "EUR") {
      return [];
    }

    const latestObservation = Object.entries(seriesValue.observations)
      .sort((a, b) => Number(a[0]) - Number(b[0]))
      .at(-1);
    const value = Array.isArray(latestObservation?.[1]) ? latestObservation?.[1]?.[0] : null;

    if (typeof value !== "number") {
      return [];
    }

    return [{ code: currency, rate: value }];
  });

  if (!rows.length) {
    throw new SourceRegistryRunError("ecb_exchange_rates_sdmx_json_v1 returned no EUR-denominated observations");
  }

  return rows;
}

function parseSourcePayload(
  collectorKind: string,
  parserKind: string,
  responsePayload: unknown,
  registryConfig: Record<string, unknown>
): ParsedSourcePayload {
  if (collectorKind === "payment_method_rates" && parserKind === "payment_method_rates_json_v1") {
    const rows = readRows(responsePayload);
    if (!rows) {
      throw new SourceRegistryRunError("payment_method_rates_json_v1 expects a JSON array or { rows: [...] }");
    }

    return {
      collectorKind: "payment_method_rates",
      version:
        isObject(responsePayload) && typeof responsePayload.version === "string"
          ? responsePayload.version
          : undefined,
      rows: rows.map((row) => {
        const item = isObject(row) ? row : {};
        return {
          id: typeof item.id === "string" ? item.id : "",
          name: typeof item.name === "string" ? item.name : undefined,
          rate: typeof item.rate === "number" || typeof item.rate === "string" ? item.rate : "",
          checkoutRate:
            typeof item.checkoutRate === "number" || typeof item.checkoutRate === "string"
              ? item.checkoutRate
              : undefined,
          importTaxRate:
            typeof item.importTaxRate === "number" || typeof item.importTaxRate === "string"
              ? item.importTaxRate
              : undefined,
          providerKey: typeof item.providerKey === "string" ? item.providerKey : undefined,
          fixedFeeCurrency:
            typeof item.fixedFeeCurrency === "string" ? item.fixedFeeCurrency : undefined,
          fixedFee:
            typeof item.fixedFee === "number" || typeof item.fixedFee === "string"
              ? item.fixedFee
              : undefined,
          checkoutFixedFee:
            typeof item.checkoutFixedFee === "number" || typeof item.checkoutFixedFee === "string"
              ? item.checkoutFixedFee
              : undefined,
          importTaxFixedFee:
            typeof item.importTaxFixedFee === "number" || typeof item.importTaxFixedFee === "string"
              ? item.importTaxFixedFee
              : undefined,
        };
      }),
    };
  }

  if (collectorKind === "country_vat_rates" && parserKind === "country_vat_rates_json_v1") {
    const rows = readRows(responsePayload);
    if (!rows) {
      throw new SourceRegistryRunError("country_vat_rates_json_v1 expects a JSON array or { rows: [...] }");
    }

    return {
      collectorKind: "country_vat_rates",
      version:
        isObject(responsePayload) && typeof responsePayload.version === "string"
          ? responsePayload.version
          : undefined,
      rows: rows.map((row) => {
        const item = isObject(row) ? row : {};
        return {
          code: typeof item.code === "string" ? item.code : "",
          vat: typeof item.vat === "number" || typeof item.vat === "string" ? item.vat : "",
          name: typeof item.name === "string" ? item.name : undefined,
          flag: typeof item.flag === "string" ? item.flag : undefined,
        };
      }),
    };
  }

  if (collectorKind === "country_vat_rates" && parserKind === "country_vat_rates_html_table_v1") {
    if (typeof responsePayload !== "string") {
      throw new SourceRegistryRunError("country_vat_rates_html_table_v1 expects an HTML string response");
    }

    try {
      return {
        collectorKind: "country_vat_rates",
        rows: parseCountryVatHtmlTable(responsePayload),
      };
    } catch (error) {
      throw new SourceRegistryRunError(
        error instanceof Error ? error.message : "country_vat_rates_html_table_v1 parse failed"
      );
    }
  }

  if (collectorKind === "country_vat_rates" && parserKind === "country_vat_rates_de_bmf_html_v1") {
    if (typeof responsePayload !== "string") {
      throw new SourceRegistryRunError("country_vat_rates_de_bmf_html_v1 expects an HTML string response");
    }

    try {
      return {
        collectorKind: "country_vat_rates",
        rows: parseGermanBmfVatHtml(responsePayload),
      };
    } catch (error) {
      throw new SourceRegistryRunError(
        error instanceof Error ? error.message : "country_vat_rates_de_bmf_html_v1 parse failed"
      );
    }
  }

  if (collectorKind === "country_vat_rates" && parserKind === "country_vat_rates_fr_economie_html_v1") {
    if (typeof responsePayload !== "string") {
      throw new SourceRegistryRunError("country_vat_rates_fr_economie_html_v1 expects an HTML string response");
    }

    try {
      return {
        collectorKind: "country_vat_rates",
        rows: parseFrenchEconomyVatHtml(responsePayload),
      };
    } catch (error) {
      throw new SourceRegistryRunError(
        error instanceof Error ? error.message : "country_vat_rates_fr_economie_html_v1 parse failed"
      );
    }
  }

  if (collectorKind === "country_vat_rates" && parserKind === "country_vat_rates_es_administracion_html_v1") {
    if (typeof responsePayload !== "string") {
      throw new SourceRegistryRunError("country_vat_rates_es_administracion_html_v1 expects an HTML string response");
    }

    try {
      return {
        collectorKind: "country_vat_rates",
        rows: parseSpanishAdministrationVatHtml(responsePayload),
      };
    } catch (error) {
      throw new SourceRegistryRunError(
        error instanceof Error ? error.message : "country_vat_rates_es_administracion_html_v1 parse failed"
      );
    }
  }

  if (collectorKind === "country_vat_rates" && parserKind === "country_vat_rates_nl_government_html_v1") {
    if (typeof responsePayload !== "string") {
      throw new SourceRegistryRunError("country_vat_rates_nl_government_html_v1 expects an HTML string response");
    }

    try {
      return {
        collectorKind: "country_vat_rates",
        rows: parseDutchGovernmentVatHtml(responsePayload),
      };
    } catch (error) {
      throw new SourceRegistryRunError(
        error instanceof Error ? error.message : "country_vat_rates_nl_government_html_v1 parse failed"
      );
    }
  }

  if (collectorKind === "country_vat_rates" && parserKind === "country_vat_rates_pl_podatki_html_v1") {
    if (typeof responsePayload !== "string") {
      throw new SourceRegistryRunError("country_vat_rates_pl_podatki_html_v1 expects an HTML string response");
    }

    try {
      return {
        collectorKind: "country_vat_rates",
        rows: parsePolishTaxPortalVatHtml(responsePayload),
      };
    } catch (error) {
      throw new SourceRegistryRunError(
        error instanceof Error ? error.message : "country_vat_rates_pl_podatki_html_v1 parse failed"
      );
    }
  }

  if (collectorKind === "country_vat_rates" && parserKind === "country_vat_rates_it_agenzia_html_v1") {
    if (typeof responsePayload !== "string") {
      throw new SourceRegistryRunError("country_vat_rates_it_agenzia_html_v1 expects an HTML string response");
    }

    try {
      return {
        collectorKind: "country_vat_rates",
        rows: parseItalianRevenueAgencyVatHtml(responsePayload),
      };
    } catch (error) {
      throw new SourceRegistryRunError(
        error instanceof Error ? error.message : "country_vat_rates_it_agenzia_html_v1 parse failed"
      );
    }
  }

  if (collectorKind === "country_vat_rates" && parserKind === "country_vat_rates_be_belgium_html_v1") {
    if (typeof responsePayload !== "string") {
      throw new SourceRegistryRunError("country_vat_rates_be_belgium_html_v1 expects an HTML string response");
    }

    try {
      return {
        collectorKind: "country_vat_rates",
        rows: parseBelgiumPortalVatHtml(responsePayload),
      };
    } catch (error) {
      throw new SourceRegistryRunError(
        error instanceof Error ? error.message : "country_vat_rates_be_belgium_html_v1 parse failed"
      );
    }
  }

  if (collectorKind === "country_vat_rates" && parserKind === "country_vat_rates_at_usp_html_v1") {
    if (typeof responsePayload !== "string") {
      throw new SourceRegistryRunError("country_vat_rates_at_usp_html_v1 expects an HTML string response");
    }

    try {
      return {
        collectorKind: "country_vat_rates",
        rows: parseAustriaUspVatHtml(responsePayload),
      };
    } catch (error) {
      throw new SourceRegistryRunError(
        error instanceof Error ? error.message : "country_vat_rates_at_usp_html_v1 parse failed"
      );
    }
  }

  if (collectorKind === "payment_method_rates" && parserKind === "payment_method_rates_paypal_pricing_html_v1") {
    if (typeof responsePayload !== "string") {
      throw new SourceRegistryRunError(
        "payment_method_rates_paypal_pricing_html_v1 expects an HTML string response"
      );
    }

    try {
      return {
        collectorKind: "payment_method_rates",
        rows: parsePayPalBusinessPricingHtml(responsePayload),
      };
    } catch (error) {
      throw new SourceRegistryRunError(
        error instanceof Error ? error.message : "payment_method_rates_paypal_pricing_html_v1 parse failed"
      );
    }
  }

  if (collectorKind === "payment_method_rates" && parserKind === "payment_method_rates_stripe_pricing_html_v1") {
    if (typeof responsePayload !== "string") {
      throw new SourceRegistryRunError(
        "payment_method_rates_stripe_pricing_html_v1 expects an HTML string response"
      );
    }

    try {
      return {
        collectorKind: "payment_method_rates",
        rows: parseStripePricingHtml(responsePayload),
      };
    } catch (error) {
      throw new SourceRegistryRunError(
        error instanceof Error ? error.message : "payment_method_rates_stripe_pricing_html_v1 parse failed"
      );
    }
  }

  if (collectorKind === "payment_method_rates" && parserKind === "payment_method_rates_wise_quote_json_v1") {
    try {
      return {
        collectorKind: "payment_method_rates",
        rows: parseWiseQuoteResponse(responsePayload, registryConfig),
      };
    } catch (error) {
      throw new SourceRegistryRunError(
        error instanceof Error ? error.message : "payment_method_rates_wise_quote_json_v1 parse failed"
      );
    }
  }

  if (collectorKind === "fallback_rates" && parserKind === "ecb_exchange_rates_sdmx_json_v1") {
    return {
      collectorKind: "fallback_rates",
      version:
        isObject(responsePayload) && typeof responsePayload.updated === "string"
          ? responsePayload.updated
          : undefined,
      rows: parseEcbExchangeRates(responsePayload),
    };
  }

  throw new SourceRegistryRunError(
    `Unsupported source registry combination: ${collectorKind} / ${parserKind}`
  );
}

export async function runSourceRegistry(
  key: string,
  options: {
    db: SourceRegistryDb;
    fetchImpl?: typeof fetch;
    now?: Date;
    dryRun?: boolean;
  }
): Promise<RunSourceRegistryResult> {
  const fetchImpl = options.fetchImpl ?? fetch;
  const now = options.now ?? new Date();
  const dryRun = options.dryRun === true;
  const registryKey = key.trim();

  if (!registryKey) {
    throw new SourceRegistryRunError("source registry key is required");
  }

  const registry = await options.db.sourceRegistry.findUnique({
    where: { key: registryKey },
  });

  if (!registry) {
    throw new SourceRegistryRunError("Source registry not found", 404);
  }
  if (!registry.isEnabled) {
    throw new SourceRegistryRunError("Source registry is disabled", 409);
  }
  if (!registry.sourceUrl) {
    throw new SourceRegistryRunError("Source registry sourceUrl is required", 400);
  }
  if (!["json", "json_api", "auth_api", "html"].includes(registry.fetchMode)) {
    throw new SourceRegistryRunError(`Unsupported fetchMode ${registry.fetchMode}`, 400);
  }

  const registryConfig = readConfig(registry.config);

  try {
    const fetchHeaders: Record<string, string> = {};
    if (registry.fetchMode === "json" || registry.fetchMode === "json_api" || registry.fetchMode === "auth_api") {
      fetchHeaders.Accept = "application/json";
    }
    if (registry.fetchMode === "html") {
      fetchHeaders.Accept = "text/html";
      fetchHeaders["Accept-Language"] = "en-US,en;q=0.9";
      fetchHeaders["User-Agent"] =
        "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/135.0.0.0 Safari/537.36";
    }
    if (isObject(registryConfig.headers)) {
      Object.entries(registryConfig.headers).forEach(([key, value]) => {
        if (typeof value === "string") {
          fetchHeaders[key] = value;
        }
      });
    }

    const requestMethod =
      typeof registryConfig.method === "string" && registryConfig.method.trim() !== ""
        ? registryConfig.method.trim().toUpperCase()
        : "GET";
    const requestBody =
      requestMethod !== "GET" && requestMethod !== "HEAD" && registryConfig.body !== undefined
        ? typeof registryConfig.body === "string"
          ? registryConfig.body
          : JSON.stringify(registryConfig.body)
        : undefined;
    if (requestBody && !fetchHeaders["Content-Type"]) {
      fetchHeaders["Content-Type"] = "application/json";
    }

    const requestInit: RequestInit = {
      headers: fetchHeaders,
    };
    if (requestMethod !== "GET") {
      requestInit.method = requestMethod;
    }
    if (requestBody !== undefined) {
      requestInit.body = requestBody;
    }

    const response = await fetchImpl(registry.sourceUrl, requestInit);

    if (!response.ok) {
      throw new SourceRegistryRunError(`Source fetch failed with status ${response.status}`, 502);
    }

    const responsePayload =
      registry.fetchMode === "html"
        ? ((await response.text()) as unknown)
        : ((await response.json()) as unknown);
    const parsedPayload = parseSourcePayload(
      registry.collectorKind,
      registry.parserKind,
      responsePayload,
      registryConfig
    );
    const collectorDb = dryRun ? createProbeCollectorDb(options.db, registry.key, now) : options.db;

    const importResult =
      parsedPayload.collectorKind === "payment_method_rates"
        ? await collectPaymentMethodRates(
            {
              sourceKey: registry.key,
              sourceUrl: registry.sourceUrl,
              version: parsedPayload.version,
              rows: parsedPayload.rows,
            },
            {
              db: collectorDb,
              now,
            }
          )
        : parsedPayload.collectorKind === "country_vat_rates"
          ? await collectCountryVatRates(
            {
              sourceKey: registry.key,
              sourceUrl: registry.sourceUrl,
              version: parsedPayload.version,
              rows: parsedPayload.rows,
            },
            {
              db: collectorDb,
              now,
            }
          )
          : await collectFallbackRates(
            {
              sourceKey: registry.key,
              sourceUrl: registry.sourceUrl,
              version: parsedPayload.version,
              rows: parsedPayload.rows,
            },
            {
              db: collectorDb,
              now,
            }
          );

    const status = importResult.skipped ? "skipped" : "success";
    const event = dryRun
      ? importResult.skipped
        ? "source_probe_skipped"
        : "source_probe_succeeded"
      : importResult.skipped
        ? "source_run_skipped"
        : "source_run_succeeded";

    await appendRuleProductionLog({
      scope: "source",
      event,
      sourceKey: registry.key,
      sourceType: registry.sourceType,
      sourceUrl: registry.sourceUrl,
      fetchMode: registry.fetchMode,
      parserKind: registry.parserKind,
      collectorKind: registry.collectorKind,
      mode: dryRun ? "probe" : "run",
      status,
      fetchedAt: now.toISOString(),
      snapshotId: importResult.snapshot.id,
      draftId: importResult.draft?.id,
      draftVersion: importResult.draft?.version,
      validationSummary: importResult.validation.summary,
      isPublishable: importResult.validation.isPublishable,
      skipReason: importResult.skipReason,
    });

    if (dryRun) {
      return {
        registry,
        importResult,
        mode: "probe",
      };
    }

    const updatedRegistry = await options.db.sourceRegistry.update({
      where: { key: registry.key },
      data: {
        lastFetchedAt: now,
        lastRunStatus: status,
        lastError: null,
      },
    });

    return {
      registry: updatedRegistry,
      importResult,
      mode: "run",
    };
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : "Unknown source registry run error";
    if (!dryRun) {
      await options.db.sourceRegistry.update({
        where: { key: registry.key },
        data: {
          lastFetchedAt: now,
          lastRunStatus: "failed",
          lastError: errorMessage,
        },
      });
    }

    await appendRuleProductionLog({
      scope: "source",
      event: dryRun ? "source_probe_failed" : "source_run_failed",
      sourceKey: registry.key,
      sourceType: registry.sourceType,
      sourceUrl: registry.sourceUrl,
      fetchMode: registry.fetchMode,
      parserKind: registry.parserKind,
      collectorKind: registry.collectorKind,
      mode: dryRun ? "probe" : "run",
      status: "failed",
      fetchedAt: now.toISOString(),
      error: errorMessage,
    });

    if (error instanceof SourceRegistryRunError) {
      throw error;
    }
    throw new SourceRegistryRunError(errorMessage, 502);
  }
}
