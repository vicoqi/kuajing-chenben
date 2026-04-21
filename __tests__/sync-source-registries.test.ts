import { syncSourceRegistries } from "../src/lib/rule-production/sync-source-registries";

describe("sync source registries", () => {
  it("upserts all manifests into source registry", async () => {
    const db = {
      sourceRegistry: {
        upsert: jest.fn().mockResolvedValue({ id: "source_1", key: "ecb_fallback_rates" }),
        updateMany: jest.fn().mockResolvedValue({ count: 0 }),
      },
    };

    const result = await syncSourceRegistries({
      db,
      manifests: [
        {
          key: "ecb_fallback_rates",
          name: "ECB Fallback Rates",
          sourceType: "fallback_rate_table",
          sourceUrl: "https://data-api.ecb.europa.eu/service/data/EXR",
          collectorKind: "fallback_rates",
          fetchMode: "json_api",
          parserKind: "ecb_exchange_rates_sdmx_json_v1",
          config: { method: "GET" },
          isEnabled: true,
        },
      ],
      now: new Date("2026-04-17T08:00:00.000Z"),
    });

    expect(result).toEqual({
      total: 1,
      keys: ["ecb_fallback_rates"],
    });
    expect(db.sourceRegistry.upsert).toHaveBeenNthCalledWith(1, {
      where: { key: "ecb_fallback_rates" },
      create: {
        key: "ecb_fallback_rates",
        name: "ECB Fallback Rates",
        sourceType: "fallback_rate_table",
        sourceUrl: "https://data-api.ecb.europa.eu/service/data/EXR",
        collectorKind: "fallback_rates",
        fetchMode: "json_api",
        parserKind: "ecb_exchange_rates_sdmx_json_v1",
        config: '{"method":"GET"}',
        isEnabled: true,
      },
      update: {
        name: "ECB Fallback Rates",
        sourceType: "fallback_rate_table",
        sourceUrl: "https://data-api.ecb.europa.eu/service/data/EXR",
        collectorKind: "fallback_rates",
        fetchMode: "json_api",
        parserKind: "ecb_exchange_rates_sdmx_json_v1",
        config: '{"method":"GET"}',
        isEnabled: true,
      },
    });
    expect(db.sourceRegistry.updateMany).toHaveBeenCalledWith({
      where: { key: { notIn: ["ecb_fallback_rates"] } },
      data: { isEnabled: false },
    });
    expect(db.sourceRegistry.upsert).toHaveBeenCalledTimes(1);
  });
});
