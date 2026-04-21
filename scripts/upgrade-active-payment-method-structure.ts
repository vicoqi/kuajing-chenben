import "dotenv/config";
import { readFileSync } from "node:fs";
import path from "node:path";
import { prisma } from "../src/lib/prisma";
import { upgradeAndValidatePaymentMethodStructure } from "../src/lib/rule-production/upgrade-payment-method-structure";

async function main() {
  const active = await prisma.ruleConfig.findFirst({
    where: { isActive: true },
    orderBy: { createdAt: "desc" },
  });

  if (!active) {
    throw new Error("Active RuleConfig not found");
  }

  const rulesPath = path.join(process.cwd(), "data", "rules.json");
  const template = JSON.parse(readFileSync(rulesPath, "utf8")) as Record<string, unknown>;
  const activeContent = JSON.parse(active.content) as Record<string, unknown>;

  const { upgraded, validation } = upgradeAndValidatePaymentMethodStructure(activeContent, template);

  if (!validation.isPublishable) {
    throw new Error(`Upgraded payment structure is not publishable: ${validation.summary}`);
  }

  await prisma.ruleConfig.update({
    where: { id: active.id },
    data: {
      content: JSON.stringify(upgraded),
    },
  });

  console.log(
    JSON.stringify(
      {
        activeVersion: active.version,
        paymentMethodIds: upgraded.paymentMethods.map((method) => method.id),
        validation: validation.summary,
      },
      null,
      2
    )
  );
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
