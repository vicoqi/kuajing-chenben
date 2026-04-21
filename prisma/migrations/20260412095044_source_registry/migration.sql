-- CreateTable
CREATE TABLE "SourceRegistry" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "key" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "sourceType" TEXT NOT NULL,
    "sourceUrl" TEXT NOT NULL,
    "collectorKind" TEXT NOT NULL,
    "fetchMode" TEXT NOT NULL DEFAULT 'json',
    "parserKind" TEXT NOT NULL,
    "config" TEXT,
    "isEnabled" BOOLEAN NOT NULL DEFAULT true,
    "lastFetchedAt" DATETIME,
    "lastRunStatus" TEXT,
    "lastError" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateIndex
CREATE UNIQUE INDEX "SourceRegistry_key_key" ON "SourceRegistry"("key");

-- CreateIndex
CREATE INDEX "SourceRegistry_isEnabled_key_idx" ON "SourceRegistry"("isEnabled", "key");
