import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { runAllSourceRegistries } from "@/lib/rule-production/run-all-source-registries";
import { assertSchedulerAuthorized, SourceSchedulerAuthError } from "@/lib/rule-production/scheduler-auth";
import { syncSourceRegistries } from "@/lib/rule-production/sync-source-registries";

async function handleRunScheduled(request: Request) {
  try {
    assertSchedulerAuthorized(request.headers);

    const sync = await syncSourceRegistries({
      db: prisma,
    });
    const result = await runAllSourceRegistries({
      db: prisma,
      respectMinInterval: true,
    });

    return NextResponse.json({
      sync,
      ...result,
    });
  } catch (error) {
    if (error instanceof SourceSchedulerAuthError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }

    return NextResponse.json({ error: "Failed to run scheduled source registries" }, { status: 500 });
  }
}

export async function GET(request: Request) {
  return handleRunScheduled(request);
}

export async function POST(request: Request) {
  return handleRunScheduled(request);
}
