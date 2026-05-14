export type SourceManifest = {
  key: string;
  name: string;
  sourceType: string;
  sourceUrl: string;
  collectorKind: string;
  fetchMode: string;
  parserKind: string;
  config?: Record<string, unknown>;
  isEnabled?: boolean;
};

function withSchedulerConfig(config: Record<string, unknown>, minIntervalMinutes: number) {
  return {
    ...config,
    scheduler: {
      minIntervalMinutes,
    },
  };
}

export function getRuleProductionSourceManifests(): SourceManifest[] {
  return [
    {
      key: "ecb_fallback_rates",
      name: "ECB Fallback Rates",
      sourceType: "fallback_rate_table",
      sourceUrl:
        "https://data-api.ecb.europa.eu/service/data/EXR/D.USD+GBP+JPY+CNY+HKD.EUR.SP00.A?lastNObservations=1&format=sdmx-jsondata",
      collectorKind: "fallback_rates",
      fetchMode: "json_api",
      parserKind: "ecb_exchange_rates_sdmx_json_v1",
      config: withSchedulerConfig({
        method: "GET",
      }, 360),
      isEnabled: true,
    },
    {
      key: "eu_vat_official_html",
      name: "EU VAT Official HTML",
      sourceType: "country_vat_table",
      sourceUrl: "https://europa.eu/youreurope/business/taxation/vat/vat-rules-rates/indexamp_en.htm",
      collectorKind: "country_vat_rates",
      fetchMode: "html",
      parserKind: "country_vat_rates_html_table_v1",
      config: withSchedulerConfig({
        method: "GET",
      }, 1440),
      isEnabled: true,
    },
    {
      key: "de_bzst_vat_html",
      name: "Germany BMF VAT HTML",
      sourceType: "country_vat_table",
      sourceUrl:
        "https://www.bundesfinanzministerium.de/Web/DE/Service/FAQ_Glossar/Glossar/Functions/glossar.html?lv2=176942&lv3=507052",
      collectorKind: "country_vat_rates",
      fetchMode: "html",
      parserKind: "country_vat_rates_de_bmf_html_v1",
      config: withSchedulerConfig({
        method: "GET",
      }, 1440),
      isEnabled: true,
    },
    {
      key: "fr_economie_vat_html",
      name: "France Tax Portal VAT HTML",
      sourceType: "country_vat_table",
      sourceUrl: "https://www.impots.gouv.fr/particulier/plusieurs-taux-de-tva",
      collectorKind: "country_vat_rates",
      fetchMode: "html",
      parserKind: "country_vat_rates_fr_economie_html_v1",
      config: withSchedulerConfig({
        method: "GET",
      }, 1440),
      isEnabled: true,
    },
    {
      key: "es_administracion_vat_html",
      name: "Spain Administration VAT HTML",
      sourceType: "country_vat_table",
      sourceUrl:
        "https://administracion.gob.es/pag_Home/en/Tu-espacio-europeo/derechos-obligaciones/empresas/impuestos/IVA/tipos-exenciones.html",
      collectorKind: "country_vat_rates",
      fetchMode: "html",
      parserKind: "country_vat_rates_es_administracion_html_v1",
      config: withSchedulerConfig({
        method: "GET",
      }, 1440),
      isEnabled: true,
    },
    {
      key: "nl_government_vat_html",
      name: "Netherlands Government VAT HTML",
      sourceType: "country_vat_table",
      sourceUrl: "https://www.government.nl/topics/vat/vat-rates-and-exemptions",
      collectorKind: "country_vat_rates",
      fetchMode: "html",
      parserKind: "country_vat_rates_nl_government_html_v1",
      config: withSchedulerConfig({
        method: "GET",
      }, 1440),
      isEnabled: true,
    },
    {
      key: "pl_podatki_vat_html",
      name: "Poland Tax Portal VAT HTML",
      sourceType: "country_vat_table",
      sourceUrl: "https://www.podatki.gov.pl/en/value-added-tax/general-vat-rules-and-rates/list-of-vat-rates/",
      collectorKind: "country_vat_rates",
      fetchMode: "html",
      parserKind: "country_vat_rates_pl_podatki_html_v1",
      config: withSchedulerConfig({
        method: "GET",
      }, 1440),
      isEnabled: true,
    },
    {
      key: "it_agenzia_vat_html",
      name: "Italy Revenue Agency VAT HTML",
      sourceType: "country_vat_table",
      sourceUrl: "https://www1.agenziaentrate.gov.it/web_app_entrate/agevolazioni_risparmio_energetico.html",
      collectorKind: "country_vat_rates",
      fetchMode: "html",
      parserKind: "country_vat_rates_it_agenzia_html_v1",
      config: withSchedulerConfig({
        method: "GET",
      }, 1440),
      isEnabled: true,
    },
    {
      key: "be_belgium_vat_html",
      name: "Belgium Portal VAT HTML",
      sourceType: "country_vat_table",
      sourceUrl: "https://www.belgium.be/en/economy/business/taxation_and_accounting/tva",
      collectorKind: "country_vat_rates",
      fetchMode: "html",
      parserKind: "country_vat_rates_be_belgium_html_v1",
      config: withSchedulerConfig({
        method: "GET",
      }, 1440),
      isEnabled: true,
    },
    {
      key: "at_usp_vat_html",
      name: "Austria USP VAT HTML",
      sourceType: "country_vat_table",
      sourceUrl:
        "https://www.usp.gv.at/themen/steuern-finanzen/umsatzsteuer-ueberblick/steuersaetze-und-steuerbefreiungen-der-umsatzsteuer.html",
      collectorKind: "country_vat_rates",
      fetchMode: "html",
      parserKind: "country_vat_rates_at_usp_html_v1",
      config: withSchedulerConfig({
        method: "GET",
      }, 1440),
      isEnabled: true,
    },
    {
      key: "paypal_pricing_html",
      name: "PayPal Pricing HTML (Cross-border)",
      sourceType: "payment_method_fee_table",
      sourceUrl: "https://pep.paypal.com/cn/business/fees",
      collectorKind: "payment_method_rates",
      fetchMode: "html",
      parserKind: "payment_method_rates_paypal_pricing_html_v1",
      config: withSchedulerConfig({
        method: "GET",
      }, 720),
      isEnabled: true,
    },
    {
      key: "stripe_pricing_html",
      name: "Stripe Pricing HTML",
      sourceType: "payment_method_fee_table",
      sourceUrl: "https://stripe.com/us/pricing",
      collectorKind: "payment_method_rates",
      fetchMode: "html",
      parserKind: "payment_method_rates_stripe_pricing_html_v1",
      config: withSchedulerConfig({
        method: "GET",
      }, 720),
      isEnabled: true,
    },
  ];
}
