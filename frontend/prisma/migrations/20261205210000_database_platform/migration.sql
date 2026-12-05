-- Additive database platform extensions (non-destructive).

CREATE TYPE "UserRole" AS ENUM ('USER', 'ADMIN');

ALTER TABLE "user"
  ADD COLUMN IF NOT EXISTS "role" "UserRole" NOT NULL DEFAULT 'USER';

CREATE INDEX IF NOT EXISTS "user_role_idx" ON "user"("role");

-- Prevent duplicate OAuth/credential provider bindings when safe.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'account_providerId_accountId_key'
  ) THEN
    IF NOT EXISTS (
      SELECT 1
      FROM "account"
      GROUP BY "providerId", "accountId"
      HAVING COUNT(*) > 1
    ) THEN
      ALTER TABLE "account"
        ADD CONSTRAINT "account_providerId_accountId_key" UNIQUE ("providerId", "accountId");
    END IF;
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS "Product_ownerId_name_idx" ON "Product"("ownerId", "name");
CREATE INDEX IF NOT EXISTS "OrderItem_ownerId_createdAt_idx" ON "OrderItem"("ownerId", "createdAt");
CREATE INDEX IF NOT EXISTS "Customer_ownerId_company_idx" ON "Customer"("ownerId", "company");

CREATE TABLE IF NOT EXISTS "AuditLog" (
  "id" TEXT NOT NULL,
  "ownerId" TEXT,
  "actorId" TEXT,
  "action" TEXT NOT NULL,
  "resource" TEXT NOT NULL,
  "resourceId" TEXT,
  "ipAddress" TEXT,
  "userAgent" TEXT,
  "metadata" JSONB,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "AuditLog_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "AuditLog_ownerId_createdAt_idx" ON "AuditLog"("ownerId", "createdAt");
CREATE INDEX IF NOT EXISTS "AuditLog_action_createdAt_idx" ON "AuditLog"("action", "createdAt");
CREATE INDEX IF NOT EXISTS "AuditLog_resource_createdAt_idx" ON "AuditLog"("resource", "createdAt");

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'AuditLog_ownerId_fkey'
  ) THEN
    ALTER TABLE "AuditLog"
      ADD CONSTRAINT "AuditLog_ownerId_fkey"
      FOREIGN KEY ("ownerId") REFERENCES "user"("id")
      ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS "BackupRecord" (
  "id" TEXT NOT NULL,
  "ownerId" TEXT,
  "target" TEXT NOT NULL,
  "kind" TEXT NOT NULL DEFAULT 'schema',
  "status" TEXT NOT NULL DEFAULT 'succeeded',
  "fileName" TEXT,
  "byteSize" INTEGER,
  "checksum" TEXT,
  "detail" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "BackupRecord_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "BackupRecord_target_createdAt_idx" ON "BackupRecord"("target", "createdAt");
CREATE INDEX IF NOT EXISTS "BackupRecord_ownerId_createdAt_idx" ON "BackupRecord"("ownerId", "createdAt");

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'BackupRecord_ownerId_fkey'
  ) THEN
    ALTER TABLE "BackupRecord"
      ADD CONSTRAINT "BackupRecord_ownerId_fkey"
      FOREIGN KEY ("ownerId") REFERENCES "user"("id")
      ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS "ProductEmbedding" (
  "id" TEXT NOT NULL,
  "ownerId" TEXT NOT NULL,
  "productId" TEXT NOT NULL,
  "model" TEXT NOT NULL DEFAULT 'local-hash-v1',
  "dimensions" INTEGER NOT NULL,
  "embedding" JSONB NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "ProductEmbedding_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "ProductEmbedding_ownerId_productId_model_key"
  ON "ProductEmbedding"("ownerId", "productId", "model");
CREATE INDEX IF NOT EXISTS "ProductEmbedding_ownerId_model_idx"
  ON "ProductEmbedding"("ownerId", "model");

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'ProductEmbedding_ownerId_fkey'
  ) THEN
    ALTER TABLE "ProductEmbedding"
      ADD CONSTRAINT "ProductEmbedding_ownerId_fkey"
      FOREIGN KEY ("ownerId") REFERENCES "user"("id")
      ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'ProductEmbedding_ownerId_productId_fkey'
  ) THEN
    ALTER TABLE "ProductEmbedding"
      ADD CONSTRAINT "ProductEmbedding_ownerId_productId_fkey"
      FOREIGN KEY ("ownerId", "productId") REFERENCES "Product"("ownerId", "id")
      ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

-- Optional pgvector support when the extension is available (local custom image / compatible hosts).
DO $$
BEGIN
  BEGIN
    CREATE EXTENSION IF NOT EXISTS vector;
  EXCEPTION
    WHEN OTHERS THEN
      RAISE NOTICE 'pgvector extension unavailable; JSON embeddings remain active';
  END;
END $$;
