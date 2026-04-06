import { PrismaClient } from "../src/generated/prisma/client";
import { readFileSync } from "fs";
import { join } from "path";

const prisma = new PrismaClient();

async function main() {
  const rulesPath = join(__dirname, "..", "data", "rules.json");
  const rulesContent = readFileSync(rulesPath, "utf-8");
  const rules = JSON.parse(rulesContent);

  const existing = await prisma.ruleConfig.findUnique({
    where: { version: rules.version || "2026-01-01" },
  });

  if (existing) {
    console.log(`Version ${rules.version} already exists, skipping seed.`);
    return;
  }

  await prisma.ruleConfig.create({
    data: {
      version: rules.version || "2026-01-01",
      isActive: true,
      content: rulesContent,
    },
  });

  console.log(`Seeded RuleConfig version ${rules.version}`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
