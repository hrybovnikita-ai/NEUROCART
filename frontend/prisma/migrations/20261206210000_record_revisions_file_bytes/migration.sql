-- AlterTable
ALTER TABLE "FileAsset" ADD COLUMN IF NOT EXISTS "contentBytes" BYTEA;

-- CreateTable
CREATE TABLE IF NOT EXISTS "RecordRevision" (
    "id" TEXT NOT NULL,
    "ownerId" TEXT NOT NULL,
    "entityType" TEXT NOT NULL,
    "entityId" TEXT NOT NULL,
    "revision" INTEGER NOT NULL,
    "action" TEXT NOT NULL DEFAULT 'update',
    "snapshot" JSONB NOT NULL,
    "actorId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "RecordRevision_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "RecordRevision_ownerId_entityType_entityId_revision_key"
  ON "RecordRevision"("ownerId", "entityType", "entityId", "revision");

CREATE INDEX IF NOT EXISTS "RecordRevision_ownerId_entityType_entityId_createdAt_idx"
  ON "RecordRevision"("ownerId", "entityType", "entityId", "createdAt");

CREATE INDEX IF NOT EXISTS "RecordRevision_ownerId_createdAt_idx"
  ON "RecordRevision"("ownerId", "createdAt");

-- AddForeignKey
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'RecordRevision_ownerId_fkey'
  ) THEN
    ALTER TABLE "RecordRevision"
      ADD CONSTRAINT "RecordRevision_ownerId_fkey"
      FOREIGN KEY ("ownerId") REFERENCES "user"("id")
      ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;
