-- Accelerate owner catalog queries filtered by active status and recency.
CREATE INDEX "Product_ownerId_isActive_createdAt_idx" ON "Product"("ownerId", "isActive", "createdAt" DESC);

-- Support verification token cleanup and lookups by expiry.
CREATE INDEX "verification_expiresAt_idx" ON "verification"("expiresAt");