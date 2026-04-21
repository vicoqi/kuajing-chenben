import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { syncSourceRegistries } from "@/lib/rule-production/sync-source-registries";

export async function POST() {
  try {
    const result = await syncSourceRegistries({
      db: prisma,
    });

    return NextResponse.json(result);
  } catch {
    return NextResponse.json({ error: "Failed to sync source registries" }, { status: 500 });
  }
}
