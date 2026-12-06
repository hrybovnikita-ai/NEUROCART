-- Additive advanced engineering suite (scheduler, events, schema history, files, AI lab, QA, resources).

CREATE TABLE IF NOT EXISTS "ScheduledTask" (
  "id" TEXT NOT NULL,
  "ownerId" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "cron" TEXT NOT NULL,
  "jobKind" TEXT NOT NULL,
  "payload" JSONB,
  "enabled" BOOLEAN NOT NULL DEFAULT true,
  "nextRunAt" TIMESTAMP(3),
  "lastRunAt" TIMESTAMP(3),
  "lastJobId" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "ScheduledTask_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "ScheduledTask_ownerId_enabled_nextRunAt_idx"
  ON "ScheduledTask"("ownerId", "enabled", "nextRunAt");
CREATE INDEX IF NOT EXISTS "ScheduledTask_enabled_nextRunAt_idx"
  ON "ScheduledTask"("enabled", "nextRunAt");

CREATE TABLE IF NOT EXISTS "SchemaSnapshot" (
  "id" TEXT NOT NULL,
  "ownerId" TEXT NOT NULL,
  "label" TEXT NOT NULL,
  "checksum" TEXT NOT NULL,
  "tableCount" INTEGER NOT NULL DEFAULT 0,
  "schemaJson" JSONB NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "SchemaSnapshot_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "SchemaSnapshot_ownerId_createdAt_idx"
  ON "SchemaSnapshot"("ownerId", "createdAt");
CREATE INDEX IF NOT EXISTS "SchemaSnapshot_checksum_idx"
  ON "SchemaSnapshot"("checksum");

CREATE TABLE IF NOT EXISTS "FileAsset" (
  "id" TEXT NOT NULL,
  "ownerId" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "mimeType" TEXT NOT NULL,
  "sizeBytes" INTEGER NOT NULL,
  "checksum" TEXT NOT NULL,
  "category" TEXT NOT NULL DEFAULT 'upload',
  "storagePath" TEXT NOT NULL,
  "metadata" JSONB,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "FileAsset_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "FileAsset_ownerId_category_createdAt_idx"
  ON "FileAsset"("ownerId", "category", "createdAt");
CREATE INDEX IF NOT EXISTS "FileAsset_ownerId_checksum_idx"
  ON "FileAsset"("ownerId", "checksum");

CREATE TABLE IF NOT EXISTS "BugReport" (
  "id" TEXT NOT NULL,
  "ownerId" TEXT,
  "source" TEXT NOT NULL DEFAULT 'client',
  "severity" TEXT NOT NULL DEFAULT 'medium',
  "title" TEXT NOT NULL,
  "message" TEXT NOT NULL,
  "stack" TEXT,
  "route" TEXT,
  "userAgent" TEXT,
  "metadata" JSONB,
  "status" TEXT NOT NULL DEFAULT 'open',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "BugReport_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "BugReport_ownerId_createdAt_idx"
  ON "BugReport"("ownerId", "createdAt");
CREATE INDEX IF NOT EXISTS "BugReport_status_severity_createdAt_idx"
  ON "BugReport"("status", "severity", "createdAt");

CREATE TABLE IF NOT EXISTS "ResourceQuota" (
  "id" TEXT NOT NULL,
  "ownerId" TEXT NOT NULL,
  "maxCpuPercent" INTEGER NOT NULL DEFAULT 70,
  "maxRamMb" INTEGER NOT NULL DEFAULT 2048,
  "maxTrainJobs" INTEGER NOT NULL DEFAULT 2,
  "maxFileBytes" INTEGER NOT NULL DEFAULT 52428800,
  "maxScheduled" INTEGER NOT NULL DEFAULT 25,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "ResourceQuota_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "ResourceQuota_ownerId_key" ON "ResourceQuota"("ownerId");

CREATE TABLE IF NOT EXISTS "DriftBaseline" (
  "id" TEXT NOT NULL,
  "ownerId" TEXT NOT NULL,
  "modelKey" TEXT NOT NULL,
  "version" TEXT NOT NULL,
  "metricName" TEXT NOT NULL,
  "baselineValue" DOUBLE PRECISION NOT NULL,
  "threshold" DOUBLE PRECISION NOT NULL DEFAULT 0.15,
  "sampleSize" INTEGER NOT NULL DEFAULT 0,
  "metadata" JSONB,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "DriftBaseline_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "DriftBaseline_ownerId_modelKey_version_metricName_key"
  ON "DriftBaseline"("ownerId", "modelKey", "version", "metricName");
CREATE INDEX IF NOT EXISTS "DriftBaseline_ownerId_modelKey_createdAt_idx"
  ON "DriftBaseline"("ownerId", "modelKey", "createdAt");

CREATE TABLE IF NOT EXISTS "EventOutbox" (
  "id" TEXT NOT NULL,
  "ownerId" TEXT NOT NULL,
  "eventType" TEXT NOT NULL,
  "payload" JSONB NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'pending',
  "attempts" INTEGER NOT NULL DEFAULT 0,
  "publishedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "EventOutbox_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "EventOutbox_ownerId_eventType_createdAt_idx"
  ON "EventOutbox"("ownerId", "eventType", "createdAt");
CREATE INDEX IF NOT EXISTS "EventOutbox_status_createdAt_idx"
  ON "EventOutbox"("status", "createdAt");

CREATE TABLE IF NOT EXISTS "NeuralGraph" (
  "id" TEXT NOT NULL,
  "ownerId" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "framework" TEXT NOT NULL DEFAULT 'pytorch',
  "layers" JSONB NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'draft',
  "metrics" JSONB,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "NeuralGraph_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "NeuralGraph_ownerId_createdAt_idx"
  ON "NeuralGraph"("ownerId", "createdAt");
CREATE INDEX IF NOT EXISTS "NeuralGraph_ownerId_status_idx"
  ON "NeuralGraph"("ownerId", "status");

DO $$ BEGIN
  ALTER TABLE "ScheduledTask" ADD CONSTRAINT "ScheduledTask_ownerId_fkey"
    FOREIGN KEY ("ownerId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "SchemaSnapshot" ADD CONSTRAINT "SchemaSnapshot_ownerId_fkey"
    FOREIGN KEY ("ownerId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "FileAsset" ADD CONSTRAINT "FileAsset_ownerId_fkey"
    FOREIGN KEY ("ownerId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "BugReport" ADD CONSTRAINT "BugReport_ownerId_fkey"
    FOREIGN KEY ("ownerId") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "ResourceQuota" ADD CONSTRAINT "ResourceQuota_ownerId_fkey"
    FOREIGN KEY ("ownerId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "DriftBaseline" ADD CONSTRAINT "DriftBaseline_ownerId_fkey"
    FOREIGN KEY ("ownerId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "EventOutbox" ADD CONSTRAINT "EventOutbox_ownerId_fkey"
    FOREIGN KEY ("ownerId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "NeuralGraph" ADD CONSTRAINT "NeuralGraph_ownerId_fkey"
    FOREIGN KEY ("ownerId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
