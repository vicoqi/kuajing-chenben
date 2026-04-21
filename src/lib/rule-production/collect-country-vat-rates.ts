import { importCollectedRules, type CollectedRuleImportResult } from "@/lib/rule-production/import-collected-rules";

type RuleConfigRecord = {
  id: string;
  version: string;
  isActive: boolean;
  content: string;
  createdAt: Date;
  updatedAt: Date;
};

type SourceSnapshotRecord = {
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
};

type RuleDraftRecord = {
  id: string;
  version: string;
  status: string;
  content: string;
  validationSummary: string | null;
  diffSummary: string | null;
  generatedFromSnapshotIds: string | null;
  createdAt: Date;
  updatedAt: Date;
};

type VatCollectorDb = {
  ruleConfig: {
    findFirst(args: {
      where: { isActive: boolean };
      orderBy: { createdAt: "asc" | "desc" };
    }): Promise<RuleConfigRecord | null>;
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
    }): Promise<SourceSnapshotRecord>;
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
    }): Promise<RuleDraftRecord>;
  };
};

export type CountryVatRateRow = {
  code: string;
  vat: number | string;
  name?: string;
  flag?: string;
};

export type CollectCountryVatRatesInput = {
  sourceKey: string;
  sourceUrl?: string;
  version?: string;
  rows: CountryVatRateRow[];
};

export class CountryVatCollectorError extends Error {
  status: number;

  constructor(message: string, status = 400) {
    super(message);
    this.name = "CountryVatCollectorError";
    this.status = status;
  }
}

function normalizeRate(value: number | string | undefined) {
  if (typeof value === "number") {
    return value;
  }
  if (typeof value === "string" && value.trim() !== "") {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) {
      return parsed;
    }
  }
  return undefined;
}

export async function collectCountryVatRates(
  input: CollectCountryVatRatesInput,
  options: {
    db: VatCollectorDb;
    now?: Date;
  }
): Promise<CollectedRuleImportResult> {
  const sourceKey = input.sourceKey?.trim();
  if (!sourceKey) {
    throw new CountryVatCollectorError("sourceKey is required");
  }
  if (!input.rows.length) {
    throw new CountryVatCollectorError("rows must contain at least one country VAT row");
  }

  const activeConfig = await options.db.ruleConfig.findFirst({
    where: { isActive: true },
    orderBy: { createdAt: "desc" },
  });

  if (!activeConfig) {
    throw new CountryVatCollectorError("VAT collector requires an active RuleConfig base", 409);
  }

  let activeContent: unknown;
  try {
    activeContent = JSON.parse(activeConfig.content);
  } catch {
    throw new CountryVatCollectorError("Active RuleConfig content is not valid JSON", 500);
  }

  if (
    !activeContent ||
    typeof activeContent !== "object" ||
    Array.isArray(activeContent) ||
    !Array.isArray((activeContent as { countries?: unknown[] }).countries)
  ) {
    throw new CountryVatCollectorError("Active RuleConfig countries is not available", 500);
  }

  const currentCountries = (activeContent as {
    countries: Array<Record<string, unknown>>;
  }).countries;

  const rowMap = new Map(
    input.rows.map((row) => {
      const code = row.code?.trim().toUpperCase();
      if (!code) {
        throw new CountryVatCollectorError("Each VAT row requires a country code");
      }

      const vat = normalizeRate(row.vat);
      if (vat === undefined) {
        throw new CountryVatCollectorError(`Country ${code} requires a valid VAT rate`);
      }

      return [
        code,
        {
          code,
          vat,
          name: row.name?.trim() || undefined,
          flag: row.flag?.trim() || undefined,
        },
      ] as const;
    })
  );

  const mergedCountries = currentCountries.map((country) => {
    const countryCode = typeof country.code === "string" ? country.code.toUpperCase() : "";
    const collected = rowMap.get(countryCode);
    if (!collected) {
      return country;
    }

    const nextVatRule =
      country.vatRule && typeof country.vatRule === "object" && !Array.isArray(country.vatRule)
        ? {
            ...country.vatRule,
            defaultVat: collected.vat,
          }
        : {
            defaultVat: collected.vat,
          };

    return {
      ...country,
      name: collected.name || country.name,
      flag: collected.flag || country.flag,
      vat: collected.vat,
      vatRule: nextVatRule,
    };
  });

  const missingCountryCodes = Array.from(rowMap.keys()).filter(
    (code) => !currentCountries.some((country) => country.code === code)
  );

  if (missingCountryCodes.length > 0) {
    throw new CountryVatCollectorError(
      `Unknown country codes in VAT collector payload: ${missingCountryCodes.join(", ")}`
    );
  }

  return importCollectedRules(
    {
      sourceType: "country_vat_table",
      sourceKey,
      sourceUrl: input.sourceUrl,
      version: input.version,
      format: "rules_patch_v1",
      payload: {
        countries: mergedCountries,
      },
    },
    {
      db: options.db,
      now: options.now,
    }
  );
}
