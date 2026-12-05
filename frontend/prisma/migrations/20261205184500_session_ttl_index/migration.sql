-- Expire stale sessions efficiently during housekeeping queries.
CREATE INDEX "session_expiresAt_idx" ON "session"("expiresAt");