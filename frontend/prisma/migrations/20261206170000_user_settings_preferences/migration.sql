-- Expand UserSettings for appearance, AI, and privacy preferences (additive, non-destructive).
ALTER TABLE "UserSettings" ADD COLUMN IF NOT EXISTS "themePreset" TEXT NOT NULL DEFAULT 'neurocart-dark';
ALTER TABLE "UserSettings" ADD COLUMN IF NOT EXISTS "uiDensity" TEXT NOT NULL DEFAULT 'comfortable';
ALTER TABLE "UserSettings" ADD COLUMN IF NOT EXISTS "reduceMotion" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "UserSettings" ADD COLUMN IF NOT EXISTS "preferredFramework" TEXT NOT NULL DEFAULT 'pytorch';
ALTER TABLE "UserSettings" ADD COLUMN IF NOT EXISTS "aiConfidenceFloor" DOUBLE PRECISION NOT NULL DEFAULT 0.5;
ALTER TABLE "UserSettings" ADD COLUMN IF NOT EXISTS "autoQueueTraining" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "UserSettings" ADD COLUMN IF NOT EXISTS "loginAlerts" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "UserSettings" ADD COLUMN IF NOT EXISTS "retainAiHistory" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "UserSettings" ADD COLUMN IF NOT EXISTS "shareUsageAnalytics" BOOLEAN NOT NULL DEFAULT false;
