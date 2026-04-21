import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { runAllSourceRegistries } from "@/lib/rule-production/run-all-source-registries";
import { syncSourceRegistries } from "@/lib/rule-production/sync-source-registries";

export async function POST() {
  try {
    const sync = await syncSourceRegistries({
      db: prisma,
    });
    const result = await runAllSourceRegistries({
      db: prisma,
      dryRun: true,
    });

    return NextResponse.json({
      sync,
      ...result,
    });
  } catch {
    return NextResponse.json({ error: "Failed to probe all source registries" }, { status: 500 });
  }
}
