-- Additive personalization preferences for cross-device sync (non-destructive).
ALTER TABLE "UserSettings" ADD COLUMN IF NOT EXISTS "themeMode" TEXT NOT NULL DEFAULT 'dark';
ALTER TABLE "UserSettings" ADD COLUMN IF NOT EXISTS "accentColor" TEXT NOT NULL DEFAULT 'purple';
ALTER TABLE "UserSettings" ADD COLUMN IF NOT EXISTS "glassLevel" TEXT NOT NULL DEFAULT 'balanced';
ALTER TABLE "UserSettings" ADD COLUMN IF NOT EXISTS "sidebarMode" TEXT NOT NULL DEFAULT 'expanded';
ALTER TABLE "UserSettings" ADD COLUMN IF NOT EXISTS "dashboardWidgets" TEXT NOT NULL DEFAULT 'kpis,chart,orders,products,insights,health,actions';
