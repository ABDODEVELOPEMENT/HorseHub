-- Normalised EUR price for cross-currency filtering and sorting
ALTER TABLE "Horse" ADD COLUMN "priceEur" INTEGER;
DROP INDEX "Horse_status_priceAmount_idx";
CREATE INDEX "Horse_status_priceEur_idx" ON "Horse"("status", "priceEur");
ALTER TABLE "Horse" ADD CONSTRAINT "Horse_priceEur_nonnegative" CHECK ("priceEur" IS NULL OR "priceEur" >= 0);
