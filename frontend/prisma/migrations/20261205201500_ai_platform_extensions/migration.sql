-- Additive AI platform extensions: model metadata, training datasets,
-- execution history, background jobs, and richer prediction telemetry.

ALTER TABLE "AiPrediction" ADD COLUMN IF NOT EXISTS "confidence" DOUBLE PRECISION;
ALTER TABLE "AiPrediction" ADD COLUMN IF NOT EXISTS "latencyMs" INTEGER;
ALTER TABLE "AiPrediction" ADD COLUMN IF NOT EXISTS "metrics" JSONB;

DO $$ BEGIN
    CREATE TYPE "BackgroundJobStatus" AS ENUM ('QUEUED', 'RUNNING', 'SUCCEEDED', 'FAILED', 'CANCELLED');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

CREATE TABLE "AiModelMetadata" (
    "id" TEXT NOT NULL,
    "ownerId" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "framework" TEXT NOT NULL,
    "version" TEXT NOT NULL DEFAULT '1.0.0',
    "status" TEXT NOT NULL DEFAULT 'ready',
    "metrics" JSONB,
    "artifactPath" TEXT,
    "trainedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AiModelMetadata_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "AiTrainingDataset" (
    "id" TEXT NOT NULL,
    "ownerId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "purpose" TEXT NOT NULL,
    "source" TEXT NOT NULL DEFAULT 'synthetic',
    "rowCount" INTEGER NOT NULL DEFAULT 0,
    "featureSchema" JSONB,
    "sample" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AiTrainingDataset_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "AiExecutionHistory" (
    "id" TEXT NOT NULL,
    "ownerId" TEXT NOT NULL,
    "route" TEXT NOT NULL,
    "modelKey" TEXT,
    "ok" BOOLEAN NOT NULL DEFAULT true,
    "latencyMs" DOUBLE PRECISION NOT NULL,
    "detail" TEXT,
    "metrics" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AiExecutionHistory_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "BackgroundJob" (
    "id" TEXT NOT NULL,
    "ownerId" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "status" "BackgroundJobStatus" NOT NULL DEFAULT 'QUEUED',
    "payload" JSONB,
    "result" JSONB,
    "error" TEXT,
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "startedAt" TIMESTAMP(3),
    "finishedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "BackgroundJob_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "AiModelMetadata_ownerId_key_key" ON "AiModelMetadata"("ownerId", "key");
CREATE INDEX "AiModelMetadata_ownerId_status_updatedAt_idx" ON "AiModelMetadata"("ownerId", "status", "updatedAt");
CREATE INDEX "AiTrainingDataset_ownerId_purpose_createdAt_idx" ON "AiTrainingDataset"("ownerId", "purpose", "createdAt");
CREATE INDEX "AiExecutionHistory_ownerId_createdAt_idx" ON "AiExecutionHistory"("ownerId", "createdAt");
CREATE INDEX "AiExecutionHistory_ownerId_route_createdAt_idx" ON "AiExecutionHistory"("ownerId", "route", "createdAt");
CREATE INDEX "BackgroundJob_ownerId_status_createdAt_idx" ON "BackgroundJob"("ownerId", "status", "createdAt");
CREATE INDEX "BackgroundJob_ownerId_kind_createdAt_idx" ON "BackgroundJob"("ownerId", "kind", "createdAt");
CREATE INDEX "Dataset_ownerId_source_createdAt_idx" ON "Dataset"("ownerId", "source", "createdAt");

ALTER TABLE "AiModelMetadata" ADD CONSTRAINT "AiModelMetadata_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "AiTrainingDataset" ADD CONSTRAINT "AiTrainingDataset_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "AiExecutionHistory" ADD CONSTRAINT "AiExecutionHistory_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "BackgroundJob" ADD CONSTRAINT "BackgroundJob_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;
