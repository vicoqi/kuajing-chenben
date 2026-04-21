-- CreateTable
CREATE TABLE "SourceSnapshot" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "sourceType" TEXT NOT NULL,
    "sourceKey" TEXT NOT NULL,
    "sourceUrl" TEXT,
    "fetchedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "status" TEXT NOT NULL DEFAULT 'fetched',
    "rawContent" TEXT NOT NULL,
    "parsedContent" TEXT,
    "parseError" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "RuleDraft" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "version" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'draft',
    "content" TEXT NOT NULL,
    "validationSummary" TEXT,
    "diffSummary" TEXT,
    "generatedFromSnapshotIds" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "RulePublishLog" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "draftId" TEXT NOT NULL,
    "publishedVersion" TEXT NOT NULL,
    "operator" TEXT,
    "notes" TEXT,
    "publishedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "RulePublishLog_draftId_fkey" FOREIGN KEY ("draftId") REFERENCES "RuleDraft" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE INDEX "SourceSnapshot_sourceType_sourceKey_fetchedAt_idx" ON "SourceSnapshot"("sourceType", "sourceKey", "fetchedAt");

-- CreateIndex
CREATE INDEX "RuleDraft_status_createdAt_idx" ON "RuleDraft"("status", "createdAt");

-- CreateIndex
CREATE INDEX "RuleDraft_version_idx" ON "RuleDraft"("version");

-- CreateIndex
CREATE INDEX "RulePublishLog_draftId_publishedAt_idx" ON "RulePublishLog"("draftId", "publishedAt");

-- CreateIndex
CREATE INDEX "RulePublishLog_publishedVersion_idx" ON "RulePublishLog"("publishedVersion");
