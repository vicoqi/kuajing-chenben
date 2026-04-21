import "dotenv/config";
import { prisma } from "../src/lib/prisma";
import { syncSourceRegistries } from "../src/lib/rule-production/sync-source-registries";

async function main() {
  const result = await syncSourceRegistries({
    db: prisma,
  });

  console.log(JSON.stringify(result, null, 2));
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
