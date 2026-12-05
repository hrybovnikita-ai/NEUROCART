-- Additive platform extensions: webhooks, reports, training experiments, FTS indexes.

CREATE TABLE IF NOT EXISTS "WebhookEndpoint" (
  "id" TEXT NOT NULL,
  "ownerId" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "url" TEXT NOT NULL,
  "secret" TEXT NOT NULL,
  "events" TEXT[] NOT NULL,
  "isActive" BOOLEAN NOT NULL DEFAULT true,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "WebhookEndpoint_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "WebhookEndpoint_ownerId_isActive_idx" ON "WebhookEndpoint"("ownerId", "isActive");
CREATE INDEX IF NOT EXISTS "WebhookEndpoint_ownerId_createdAt_idx" ON "WebhookEndpoint"("ownerId", "createdAt");

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'WebhookEndpoint_ownerId_fkey') THEN
    ALTER TABLE "WebhookEndpoint"
      ADD CONSTRAINT "WebhookEndpoint_ownerId_fkey"
      FOREIGN KEY ("ownerId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS "WebhookDelivery" (
  "id" TEXT NOT NULL,
  "ownerId" TEXT NOT NULL,
  "endpointId" TEXT NOT NULL,
  "event" TEXT NOT NULL,
  "payload" JSONB NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'pending',
  "attempts" INTEGER NOT NULL DEFAULT 0,
  "responseCode" INTEGER,
  "responseBody" TEXT,
  "error" TEXT,
  "deliveredAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "WebhookDelivery_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "WebhookDelivery_ownerId_createdAt_idx" ON "WebhookDelivery"("ownerId", "createdAt");
CREATE INDEX IF NOT EXISTS "WebhookDelivery_endpointId_createdAt_idx" ON "WebhookDelivery"("endpointId", "createdAt");
CREATE INDEX IF NOT EXISTS "WebhookDelivery_ownerId_status_createdAt_idx" ON "WebhookDelivery"("ownerId", "status", "createdAt");

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'WebhookDelivery_ownerId_fkey') THEN
    ALTER TABLE "WebhookDelivery"
      ADD CONSTRAINT "WebhookDelivery_ownerId_fkey"
      FOREIGN KEY ("ownerId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'WebhookDelivery_endpointId_fkey') THEN
    ALTER TABLE "WebhookDelivery"
      ADD CONSTRAINT "WebhookDelivery_endpointId_fkey"
      FOREIGN KEY ("endpointId") REFERENCES "WebhookEndpoint"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS "ReportDefinition" (
  "id" TEXT NOT NULL,
  "ownerId" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "kind" TEXT NOT NULL,
  "format" TEXT NOT NULL DEFAULT 'json',
  "parameters" JSONB,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "ReportDefinition_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "ReportDefinition_ownerId_kind_createdAt_idx" ON "ReportDefinition"("ownerId", "kind", "createdAt");

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'ReportDefinition_ownerId_fkey') THEN
    ALTER TABLE "ReportDefinition"
      ADD CONSTRAINT "ReportDefinition_ownerId_fkey"
      FOREIGN KEY ("ownerId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS "ReportRun" (
  "id" TEXT NOT NULL,
  "ownerId" TEXT NOT NULL,
  "definitionId" TEXT,
  "kind" TEXT NOT NULL,
  "format" TEXT NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'succeeded',
  "rowCount" INTEGER NOT NULL DEFAULT 0,
  "byteSize" INTEGER,
  "checksum" TEXT,
  "fileName" TEXT,
  "summary" JSONB,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ReportRun_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "ReportRun_ownerId_createdAt_idx" ON "ReportRun"("ownerId", "createdAt");
CREATE INDEX IF NOT EXISTS "ReportRun_ownerId_kind_createdAt_idx" ON "ReportRun"("ownerId", "kind", "createdAt");

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'ReportRun_ownerId_fkey') THEN
    ALTER TABLE "ReportRun"
      ADD CONSTRAINT "ReportRun_ownerId_fkey"
      FOREIGN KEY ("ownerId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'ReportRun_definitionId_fkey') THEN
    ALTER TABLE "ReportRun"
      ADD CONSTRAINT "ReportRun_definitionId_fkey"
      FOREIGN KEY ("definitionId") REFERENCES "ReportDefinition"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS "TrainingExperiment" (
  "id" TEXT NOT NULL,
  "ownerId" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "modelKey" TEXT NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'queued',
  "hyperparams" JSONB,
  "metrics" JSONB,
  "datasetId" TEXT,
  "jobId" TEXT,
  "notes" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "TrainingExperiment_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "TrainingExperiment_ownerId_modelKey_createdAt_idx" ON "TrainingExperiment"("ownerId", "modelKey", "createdAt");
CREATE INDEX IF NOT EXISTS "TrainingExperiment_ownerId_status_createdAt_idx" ON "TrainingExperiment"("ownerId", "status", "createdAt");

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'TrainingExperiment_ownerId_fkey') THEN
    ALTER TABLE "TrainingExperiment"
      ADD CONSTRAINT "TrainingExperiment_ownerId_fkey"
      FOREIGN KEY ("ownerId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

-- Optional search extensions (safe no-ops when unavailable).
DO $$
BEGIN
  BEGIN
    CREATE EXTENSION IF NOT EXISTS pg_trgm;
  EXCEPTION WHEN OTHERS THEN
    RAISE NOTICE 'pg_trgm unavailable: %', SQLERRM;
  END;
END $$;

DO $$
BEGIN
  BEGIN
    EXECUTE $idx$
      CREATE INDEX IF NOT EXISTS "Product_fts_idx"
      ON "Product"
      USING GIN (
        to_tsvector(
          'english',
          coalesce(name, '') || ' ' ||
          coalesce(sku, '') || ' ' ||
          coalesce(category, '') || ' ' ||
          coalesce(description, '')
        )
      )
    $idx$;
  EXCEPTION WHEN OTHERS THEN
    RAISE NOTICE 'Product FTS index skipped: %', SQLERRM;
  END;

  BEGIN
    EXECUTE $idx$
      CREATE INDEX IF NOT EXISTS "Customer_fts_idx"
      ON "Customer"
      USING GIN (
        to_tsvector(
          'english',
          coalesce(name, '') || ' ' ||
          coalesce(email, '') || ' ' ||
          coalesce(company, '') || ' ' ||
          coalesce(phone, '')
        )
      )
    $idx$;
  EXCEPTION WHEN OTHERS THEN
    RAISE NOTICE 'Customer FTS index skipped: %', SQLERRM;
  END;

  BEGIN
    EXECUTE $idx$
      CREATE INDEX IF NOT EXISTS "Product_name_trgm_idx"
      ON "Product"
      USING GIN (name gin_trgm_ops)
    $idx$;
  EXCEPTION WHEN OTHERS THEN
    RAISE NOTICE 'Product trigram index skipped: %', SQLERRM;
  END;

  BEGIN
    EXECUTE $idx$
      CREATE INDEX IF NOT EXISTS "Customer_name_trgm_idx"
      ON "Customer"
      USING GIN (name gin_trgm_ops)
    $idx$;
  EXCEPTION WHEN OTHERS THEN
    RAISE NOTICE 'Customer trigram index skipped: %', SQLERRM;
  END;
END $$;
