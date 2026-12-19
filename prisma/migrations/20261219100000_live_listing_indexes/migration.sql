-- The marketplace only ever searches and counts live listings, so these indexes hold nothing else.
-- Prisma can't describe partial indexes and ignores them when it compares schema and database.

DROP INDEX "Horse_searchVector_idx";
CREATE INDEX "Horse_searchVector_idx" ON "Horse" USING GIN ("searchVector") WHERE status = 'ACTIVE';

DROP INDEX "Equipment_searchVector_idx";
CREATE INDEX "Equipment_searchVector_idx" ON "Equipment" USING GIN ("searchVector") WHERE status = 'ACTIVE';

-- Counting results needs the seller (suspended accounts are left out) and nothing else from the row.
CREATE INDEX "Horse_live_seller_idx" ON "Horse" ("sellerId") WHERE status = 'ACTIVE' AND "publishedAt" IS NOT NULL;
CREATE INDEX "Equipment_live_seller_idx" ON "Equipment" ("sellerId") WHERE status = 'ACTIVE' AND "publishedAt" IS NOT NULL;
