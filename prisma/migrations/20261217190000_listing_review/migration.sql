-- CreateEnum
CREATE TYPE "ListingDecision" AS ENUM ('APPROVED', 'CHANGES_REQUESTED', 'UNPUBLISHED');

-- CreateTable
CREATE TABLE "ListingReview" (
    "id" TEXT NOT NULL,
    "horseId" TEXT NOT NULL,
    "reviewerId" TEXT,
    "decision" "ListingDecision" NOT NULL,
    "reason" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ListingReview_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ListingReview_horseId_createdAt_idx" ON "ListingReview"("horseId", "createdAt");

-- AddForeignKey
ALTER TABLE "ListingReview" ADD CONSTRAINT "ListingReview_horseId_fkey" FOREIGN KEY ("horseId") REFERENCES "Horse"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ListingReview" ADD CONSTRAINT "ListingReview_reviewerId_fkey" FOREIGN KEY ("reviewerId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;


-- A decision that sends a listing back to the seller must say why.
ALTER TABLE "ListingReview" ADD CONSTRAINT "ListingReview_reason_required"
  CHECK ("decision" = 'APPROVED' OR ("reason" IS NOT NULL AND length(trim("reason")) >= 10));
