import { appendRuleProductionLog } from "@/lib/rule-production/log-run-event";
import {
  getRuleProductionSourceManifests,
  type SourceManifest,
} from "@/lib/rule-production/source-manifests";

type SourceRegistrySyncDb = {
  sourceRegistry: {
    upsert(args: {
      where: { key: string };
      create: {
        key: string;
        name: string;
        sourceType: string;
        sourceUrl: string;
        collectorKind: string;
        fetchMode: string;
        parserKind: string;
        config?: string;
        isEnabled: boolean;
      };
      update: {
        name: string;
        sourceType: string;
        sourceUrl: string;
        collectorKind: string;
        fetchMode: string;
        parserKind: string;
        config?: string;
        isEnabled: boolean;
      };
    }): Promise<{ id: string; key: string }>;
    updateMany(args: {
      where: { key: { notIn: string[] } };
      data: { isEnabled: boolean };
    }): Promise<{ count: number }>;
  };
};

export type SyncSourceRegistriesResult = {
  total: number;
  keys: string[];
};

function toSourceRegistryPayload(manifest: SourceManifest) {
  return {
    key: manifest.key,
    name: manifest.name,
    sourceType: manifest.sourceType,
    sourceUrl: manifest.sourceUrl,
    collectorKind: manifest.collectorKind,
    fetchMode: manifest.fetchMode,
    parserKind: manifest.parserKind,
    config: manifest.config ? JSON.stringify(manifest.config) : undefined,
    isEnabled: manifest.isEnabled ?? true,
  };
}

export async function syncSourceRegistries(options: {
  db: SourceRegistrySyncDb;
  manifests?: SourceManifest[];
  now?: Date;
}): Promise<SyncSourceRegistriesResult> {
  const manifests = options.manifests ?? getRuleProductionSourceManifests();

  for (const manifest of manifests) {
    const payload = toSourceRegistryPayload(manifest);
    await options.db.sourceRegistry.upsert({
      where: { key: manifest.key },
      create: payload,
      update: {
        name: payload.name,
        sourceType: payload.sourceType,
        sourceUrl: payload.sourceUrl,
        collectorKind: payload.collectorKind,
        fetchMode: payload.fetchMode,
        parserKind: payload.parserKind,
        config: payload.config,
        isEnabled: payload.isEnabled,
      },
    });
  }

  const keys = manifests.map((manifest) => manifest.key);
  await options.db.sourceRegistry.updateMany({
    where: { key: { notIn: keys } },
    data: { isEnabled: false },
  });

  await appendRuleProductionLog({
    scope: "batch",
    event: "source_registry_synced",
    syncedAt: (options.now ?? new Date()).toISOString(),
    total: keys.length,
    keys,
  });

  return {
    total: keys.length,
    keys,
  };
}
