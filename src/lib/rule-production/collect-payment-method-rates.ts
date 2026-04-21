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

type PaymentCollectorDb = {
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

export type PaymentMethodRateRow = {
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
};

export type CollectPaymentMethodRatesInput = {
  sourceKey: string;
  sourceUrl?: string;
  version?: string;
  rows: PaymentMethodRateRow[];
};

export class PaymentMethodCollectorError extends Error {
  status: number;

  constructor(message: string, status = 400) {
    super(message);
    this.name = "PaymentMethodCollectorError";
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

export async function collectPaymentMethodRates(
  input: CollectPaymentMethodRatesInput,
  options: {
    db: PaymentCollectorDb;
    now?: Date;
  }
): Promise<CollectedRuleImportResult> {
  const sourceKey = input.sourceKey?.trim();
  if (!sourceKey) {
    throw new PaymentMethodCollectorError("sourceKey is required");
  }
  if (!input.rows.length) {
    throw new PaymentMethodCollectorError("rows must contain at least one payment method");
  }

  const activeConfig = await options.db.ruleConfig.findFirst({
    where: { isActive: true },
    orderBy: { createdAt: "desc" },
  });

  if (!activeConfig) {
    throw new PaymentMethodCollectorError("Payment method collector requires an active RuleConfig base", 409);
  }

  let activeContent: unknown;
  try {
    activeContent = JSON.parse(activeConfig.content);
  } catch {
    throw new PaymentMethodCollectorError("Active RuleConfig content is not valid JSON", 500);
  }

  if (
    !activeContent ||
    typeof activeContent !== "object" ||
    Array.isArray(activeContent) ||
    !Array.isArray((activeContent as { paymentMethods?: unknown[] }).paymentMethods)
  ) {
    throw new PaymentMethodCollectorError("Active RuleConfig paymentMethods is not available", 500);
  }

  const currentPaymentMethods = (activeContent as {
    paymentMethods: Array<Record<string, unknown>>;
  }).paymentMethods;

  const rowMap = new Map(
    input.rows.map((row) => {
      const id = row.id?.trim();
      if (!id) {
        throw new PaymentMethodCollectorError("Each payment method row requires an id");
      }

      const rate = normalizeRate(row.rate);
      if (rate === undefined) {
        throw new PaymentMethodCollectorError(`Payment method ${id} requires a valid rate`);
      }

      const checkoutRate = normalizeRate(row.checkoutRate) ?? rate;
      const importTaxRate = normalizeRate(row.importTaxRate) ?? rate;
      const fixedFee = normalizeRate(row.fixedFee) ?? 0;
      const checkoutFixedFee = normalizeRate(row.checkoutFixedFee) ?? fixedFee;
      const importTaxFixedFee = normalizeRate(row.importTaxFixedFee) ?? 0;

      return [
        id,
        {
          id,
          name: row.name?.trim() || undefined,
          rate,
          checkoutRate,
          importTaxRate,
          providerKey: row.providerKey?.trim() || undefined,
          fixedFeeCurrency: row.fixedFeeCurrency?.trim().toUpperCase() || undefined,
          fixedFee,
          checkoutFixedFee,
          importTaxFixedFee,
        },
      ] as const;
    })
  );

  const mergedPaymentMethods = currentPaymentMethods.map((method) => {
    const methodId = typeof method.id === "string" ? method.id : "";
    const providerKey =
      typeof method.providerKey === "string" && method.providerKey.trim() !== ""
        ? method.providerKey.trim()
        : "";
    const collected = rowMap.get(methodId) || (providerKey ? rowMap.get(providerKey) : undefined);
    if (!collected) {
      return method;
    }

    return {
      ...method,
      name: collected.name || method.name,
      rate: collected.rate,
      checkoutRate: collected.checkoutRate,
      importTaxRate: collected.importTaxRate,
      providerKey: collected.providerKey || method.providerKey,
      fixedFeeCurrency: collected.fixedFeeCurrency || method.fixedFeeCurrency,
      fixedFee: collected.fixedFee,
      checkoutFixedFee: collected.checkoutFixedFee,
      importTaxFixedFee: collected.importTaxFixedFee,
    };
  });

  const missingMethodIds = Array.from(rowMap.keys()).filter(
    (id) =>
      !currentPaymentMethods.some((method) => {
        const methodProviderKey =
          typeof method.providerKey === "string" && method.providerKey.trim() !== ""
            ? method.providerKey.trim()
            : "";
        return method.id === id || methodProviderKey === id;
      })
  );

  if (missingMethodIds.length > 0) {
    throw new PaymentMethodCollectorError(
      `Unknown payment method ids in collector payload: ${missingMethodIds.join(", ")}`
    );
  }

  return importCollectedRules(
    {
      sourceType: "payment_method_fee_table",
      sourceKey,
      sourceUrl: input.sourceUrl,
      version: input.version,
      format: "rules_patch_v1",
      payload: {
        paymentMethods: mergedPaymentMethods,
      },
    },
    {
      db: options.db,
      now: options.now,
    }
  );
}
