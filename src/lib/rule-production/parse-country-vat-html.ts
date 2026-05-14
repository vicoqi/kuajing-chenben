import type { CountryVatRateRow } from "@/lib/rule-production/collect-country-vat-rates";

const EU_COUNTRY_CODE_BY_NAME: Record<string, string> = {
  austria: "AT",
  belgium: "BE",
  bulgaria: "BG",
  croatia: "HR",
  cyprus: "CY",
  czechia: "CZ",
  "czech republic": "CZ",
  denmark: "DK",
  estonia: "EE",
  finland: "FI",
  france: "FR",
  germany: "DE",
  greece: "EL",
  hungary: "HU",
  ireland: "IE",
  italy: "IT",
  latvia: "LV",
  lithuania: "LT",
  luxembourg: "LU",
  malta: "MT",
  netherlands: "NL",
  poland: "PL",
  portugal: "PT",
  romania: "RO",
  slovakia: "SK",
  slovenia: "SI",
  spain: "ES",
  sweden: "SE",
};

function decodeHtmlEntities(value: string) {
  return value
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&#(\d+);/g, (_, code) => String.fromCharCode(Number(code)))
    .replace(/&#x([0-9a-f]+);/gi, (_, code) => String.fromCharCode(Number.parseInt(code, 16)));
}

function stripTags(value: string) {
  return decodeHtmlEntities(value)
    .replace(/<br\s*\/?>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function normalizeCountryName(value: string) {
  return value
    .toLowerCase()
    .replace(/\([^)]*\)/g, " ")
    .replace(/[^a-z\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function parseVatRateValue(value: string) {
  const normalized = value.replace(",", ".");
  const match = normalized.match(/(\d+(?:\.\d+)?)/);
  if (!match) {
    return undefined;
  }

  const parsed = Number(match[1]);
  if (!Number.isFinite(parsed)) {
    return undefined;
  }

  return parsed > 1 ? parsed / 100 : parsed;
}

function parseTableCells(rowHtml: string) {
  const cells = Array.from(rowHtml.matchAll(/<(td|th)\b[^>]*>([\s\S]*?)<\/\1>/gi)).map((match) =>
    stripTags(match[2])
  );
  return cells.filter(Boolean);
}

function readCountryCode(rawCode: string, rawName: string) {
  const codeCandidate = rawCode.trim().toUpperCase();
  if (codeCandidate === "EL") {
    return "GR";
  }
  if (codeCandidate === "EU") {
    return undefined;
  }
  if (/^[A-Z]{2}$/.test(codeCandidate)) {
    return codeCandidate;
  }

  const normalizedName = normalizeCountryName(rawName);
  return EU_COUNTRY_CODE_BY_NAME[normalizedName];
}

function parseVatTableRows(tableHtml: string): CountryVatRateRow[] {
  const rows = Array.from(tableHtml.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)).map((match) =>
    parseTableCells(match[1])
  );

  if (rows.length < 2) {
    return [];
  }

  const headerRow = rows[0].map((cell) => cell.toLowerCase());
  const codeIndex = headerRow.findIndex((cell) => /country\s*code|member\s*state\s*code|\bcode\b/.test(cell));
  const nameIndex = headerRow.findIndex(
    (cell) =>
      !/country\s*code|member\s*state\s*code|\bcode\b/.test(cell) &&
      (/member\s*state/.test(cell) || /\bcountry\b/.test(cell))
  );
  const vatIndex = headerRow.findIndex((cell) => /standard\s*rate|standard\s*vat|vat\s*rate/.test(cell));

  if (vatIndex === -1 || (codeIndex === -1 && nameIndex === -1)) {
    return [];
  }

  return rows
    .slice(1)
    .map((cells): CountryVatRateRow | null => {
      const rawName = nameIndex >= 0 ? cells[nameIndex] || "" : "";
      const rawCode = codeIndex >= 0 ? cells[codeIndex] || "" : "";
      const code = readCountryCode(rawCode, rawName);
      const vat = parseVatRateValue(cells[vatIndex] || "");

      if (!code || code === "EU" || vat === undefined) {
        return null;
      }

      return {
        code,
        name: rawName || undefined,
        vat,
      } satisfies CountryVatRateRow;
    })
    .filter((row): row is CountryVatRateRow => Boolean(row));
}

function parseVatPlainTextBlock(html: string): CountryVatRateRow[] {
  const text = stripTags(html);
  const marker = "Country code Member State Standard rate";
  const markerIndex = text.indexOf(marker);
  if (markerIndex === -1) {
    return [];
  }

  const vatSection = text.slice(markerIndex + marker.length);
  const rows: CountryVatRateRow[] = Array.from(vatSection.matchAll(/\b([A-Z]{2})\s+([A-Za-z][A-Za-z\s-]+?)\s+(\d+(?:[.,]\d+)?)(?=\s)/g))
    .map((match): CountryVatRateRow | null => {
      const code = match[1].toUpperCase() === "EL" ? "GR" : match[1].toUpperCase();
      const name = match[2].trim();
      const vat = parseVatRateValue(match[3]);

      if (code === "EU" || vat === undefined) {
        return null;
      }

      return { code, name, vat };
    })
    .filter((row): row is CountryVatRateRow => row !== null);

  const uniqueRows = new Map<string, CountryVatRateRow>();
  rows.forEach((row) => {
    uniqueRows.set(row.code, row);
  });

  return Array.from(uniqueRows.values());
}

export function parseCountryVatHtmlTable(html: string): CountryVatRateRow[] {
  const tableMatches = Array.from(html.matchAll(/<table\b[^>]*>([\s\S]*?)<\/table>/gi));
  for (const match of tableMatches) {
    const rows = parseVatTableRows(match[1]);
    if (rows.length >= 5) {
      return rows;
    }
  }

  const textRows = parseVatPlainTextBlock(html);
  if (textRows.length >= 5) {
    return textRows;
  }

  throw new Error("country_vat_rates_html_table_v1 could not find a VAT table with standard rates");
}

export function parseGermanBmfVatHtml(html: string): CountryVatRateRow[] {
  const text = stripTags(html);
  const match =
    text.match(/Der Regelsteuersatz beträgt\s*(\d+(?:[.,]\d+)?)\s*Prozent/i) ||
    text.match(/Regelsteuersatz\s*(\d+(?:[.,]\d+)?)\s*%/i);

  if (!match) {
    throw new Error("country_vat_rates_de_bmf_html_v1 could not find the German standard VAT rate");
  }

  const vat = parseVatRateValue(match[1]);
  if (vat === undefined) {
    throw new Error("country_vat_rates_de_bmf_html_v1 parsed an invalid German VAT rate");
  }

  return [
    {
      code: "DE",
      name: "Germany",
      vat,
    },
  ];
}

export function parseFrenchEconomyVatHtml(html: string): CountryVatRateRow[] {
  const text = stripTags(html);
  const match =
    text.match(/taux normal\s*:\s*(\d+(?:[.,]\d+)?)\s*%/i) ||
    text.match(/taux normal de la TVA est fixé à\s*(\d+(?:[.,]\d+)?)\s*%/i) ||
    text.match(/Le taux normal est fixé à\s*(\d+(?:[.,]\d+)?)\s*%/i) ||
    text.match(/taux normal de TVA de\s*(\d+(?:[.,]\d+)?)\s*%/i) ||
    text.match(/taux normal de TVA est de\s*(\d+(?:[.,]\d+)?)\s*%/i);

  if (!match) {
    throw new Error("country_vat_rates_fr_economie_html_v1 could not find the French standard VAT rate");
  }

  const vat = parseVatRateValue(match[1]);
  if (vat === undefined) {
    throw new Error("country_vat_rates_fr_economie_html_v1 parsed an invalid French VAT rate");
  }

  return [
    {
      code: "FR",
      name: "France",
      vat,
    },
  ];
}

export function parseSpanishAdministrationVatHtml(html: string): CountryVatRateRow[] {
  const text = stripTags(html);
  const match =
    text.match(/The standard rate of VAT is\s*(\d+(?:[.,]\d+)?)\s*%/i) ||
    text.match(/El tipo general de IVA es el\s*(\d+(?:[.,]\d+)?)\s*%/i);

  if (!match) {
    throw new Error("country_vat_rates_es_administracion_html_v1 could not find the Spanish standard VAT rate");
  }

  const vat = parseVatRateValue(match[1]);
  if (vat === undefined) {
    throw new Error("country_vat_rates_es_administracion_html_v1 parsed an invalid Spanish VAT rate");
  }

  return [
    {
      code: "ES",
      name: "Spain",
      vat,
    },
  ];
}

export function parseDutchGovernmentVatHtml(html: string): CountryVatRateRow[] {
  const text = stripTags(html);
  const match =
    text.match(/In the Netherlands,\s*the standard VAT rate is\s*(\d+(?:[.,]\d+)?)\s*%/i) ||
    text.match(/the standard VAT rate is\s*(\d+(?:[.,]\d+)?)\s*%/i);

  if (!match) {
    throw new Error("country_vat_rates_nl_government_html_v1 could not find the Dutch standard VAT rate");
  }

  const vat = parseVatRateValue(match[1]);
  if (vat === undefined) {
    throw new Error("country_vat_rates_nl_government_html_v1 parsed an invalid Dutch VAT rate");
  }

  return [
    {
      code: "NL",
      name: "Netherlands",
      vat,
    },
  ];
}

export function parsePolishTaxPortalVatHtml(html: string): CountryVatRateRow[] {
  const text = stripTags(html);
  const match =
    text.match(/The standard VAT rate is\s*currently\s*(\d+(?:[.,]\d+)?)\s*%/i) ||
    text.match(/The standard VAT rate is\s*(\d+(?:[.,]\d+)?)\s*%/i);

  if (!match) {
    throw new Error("country_vat_rates_pl_podatki_html_v1 could not find the Polish standard VAT rate");
  }

  const vat = parseVatRateValue(match[1]);
  if (vat === undefined) {
    throw new Error("country_vat_rates_pl_podatki_html_v1 parsed an invalid Polish VAT rate");
  }

  return [
    {
      code: "PL",
      name: "Poland",
      vat,
    },
  ];
}

export function parseItalianRevenueAgencyVatHtml(html: string): CountryVatRateRow[] {
  const text = stripTags(html);
  const match =
    text.match(/aliquota Iva ordinaria del\s*(\d+(?:[.,]\d+)?)\s*%/i) ||
    text.match(/misura ordinaria del\s*(\d+(?:[.,]\d+)?)\s*%/i);

  if (!match) {
    throw new Error("country_vat_rates_it_agenzia_html_v1 could not find the Italian standard VAT rate");
  }

  const vat = parseVatRateValue(match[1]);
  if (vat === undefined) {
    throw new Error("country_vat_rates_it_agenzia_html_v1 parsed an invalid Italian VAT rate");
  }

  return [
    {
      code: "IT",
      name: "Italy",
      vat,
    },
  ];
}

export function parseBelgiumPortalVatHtml(html: string): CountryVatRateRow[] {
  const text = stripTags(html);
  const match =
    text.match(/The normal rate is\s*(\d+(?:[.,]\d+)?)\s*%/i) ||
    text.match(/standard rate:\s*(\d+(?:[.,]\d+)?)\s*%/i);

  if (!match) {
    throw new Error("country_vat_rates_be_belgium_html_v1 could not find the Belgian standard VAT rate");
  }

  const vat = parseVatRateValue(match[1]);
  if (vat === undefined) {
    throw new Error("country_vat_rates_be_belgium_html_v1 parsed an invalid Belgian VAT rate");
  }

  return [
    {
      code: "BE",
      name: "Belgium",
      vat,
    },
  ];
}

export function parseAustriaUspVatHtml(html: string): CountryVatRateRow[] {
  const text = stripTags(html);
  const match =
    text.match(/Der Normalsteuersatz der Umsatzsteuer beträgt\s*(\d+(?:[.,]\d+)?)\s*Prozent/i) ||
    text.match(/Der 20-prozentige Steuersatz ist der Normalsteuersatz in Österreich/i)
      ? ["", "20"]
      : null;

  if (!match) {
    throw new Error("country_vat_rates_at_usp_html_v1 could not find the Austrian standard VAT rate");
  }

  const vat = parseVatRateValue(match[1]);
  if (vat === undefined) {
    throw new Error("country_vat_rates_at_usp_html_v1 parsed an invalid Austrian VAT rate");
  }

  return [
    {
      code: "AT",
      name: "Austria",
      vat,
    },
  ];
}
