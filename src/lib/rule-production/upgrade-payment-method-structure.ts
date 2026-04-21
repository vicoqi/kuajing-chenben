import type { PaymentMethod, RulesConfig } from "@/types";
import { normalizeRulesConfig } from "@/lib/rule-production/normalize-rules";
import { validateRulesConfig } from "@/lib/rule-production/validate-rules";

function mergePaymentMethod(current: PaymentMethod, template: PaymentMethod): PaymentMethod {
  const fixedFee = current.fixedFee && current.fixedFee > 0 ? current.fixedFee : template.fixedFee ?? 0;
  const checkoutFixedFee =
    current.checkoutFixedFee && current.checkoutFixedFee > 0
      ? current.checkoutFixedFee
      : current.fixedFee && current.fixedFee > 0
        ? current.fixedFee
        : template.checkoutFixedFee ?? template.fixedFee ?? 0;
  const importTaxFixedFee =
    current.importTaxFixedFee && current.importTaxFixedFee > 0
      ? current.importTaxFixedFee
      : template.importTaxFixedFee ?? 0;

  return {
    ...template,
    ...current,
    providerKey: current.providerKey || template.providerKey,
    fixedFeeCurrency: current.fixedFeeCurrency || template.fixedFeeCurrency,
    fixedFee,
    checkoutFixedFee,
    importTaxFixedFee,
  };
}

export function upgradePaymentMethodStructure(
  activeConfig: Record<string, unknown>,
  templateConfig: Record<string, unknown>
): RulesConfig {
  const normalizedActive = normalizeRulesConfig(activeConfig);
  const normalizedTemplate = normalizeRulesConfig(templateConfig);

  const activeById = new Map(normalizedActive.paymentMethods.map((method) => [method.id, method]));
  const mergedPaymentMethods = normalizedTemplate.paymentMethods.map((templateMethod) => {
    const current = activeById.get(templateMethod.id);
    return current ? mergePaymentMethod(current, templateMethod) : templateMethod;
  });

  const mergedIds = new Set(mergedPaymentMethods.map((method) => method.id));
  normalizedActive.paymentMethods.forEach((method) => {
    if (!mergedIds.has(method.id)) {
      mergedPaymentMethods.push(method);
    }
  });

  return {
    ...normalizedActive,
    paymentMethods: mergedPaymentMethods,
  };
}

export function upgradeAndValidatePaymentMethodStructure(
  activeConfig: Record<string, unknown>,
  templateConfig: Record<string, unknown>
) {
  const upgraded = upgradePaymentMethodStructure(activeConfig, templateConfig);
  const validation = validateRulesConfig(upgraded);

  return {
    upgraded,
    validation,
  };
}
