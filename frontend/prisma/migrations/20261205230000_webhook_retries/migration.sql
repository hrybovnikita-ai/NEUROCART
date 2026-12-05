-- Additive webhook retry scheduling support.

ALTER TABLE "WebhookDelivery"
  ADD COLUMN IF NOT EXISTS "nextRetryAt" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "maxAttempts" INTEGER NOT NULL DEFAULT 5;

CREATE INDEX IF NOT EXISTS "WebhookDelivery_status_nextRetryAt_idx"
  ON "WebhookDelivery"("status", "nextRetryAt");
