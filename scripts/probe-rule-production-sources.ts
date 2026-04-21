import "dotenv/config";
import { prisma } from "../src/lib/prisma";
import { runAllSourceRegistries } from "../src/lib/rule-production/run-all-source-registries";
import { syncSourceRegistries } from "../src/lib/rule-production/sync-source-registries";

async function main() {
  const syncResult = await syncSourceRegistries({
    db: prisma,
  });
  const result = await runAllSourceRegistries({
    db: prisma,
    dryRun: true,
  });

  console.log(
    JSON.stringify(
      {
        sync: syncResult,
        probe: result,
      },
      null,
      2
    )
  );

  if (result.failureCount > 0) {
    process.exitCode = 1;
  }
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
