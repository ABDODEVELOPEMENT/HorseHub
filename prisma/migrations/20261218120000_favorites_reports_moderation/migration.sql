-- CreateEnum
CREATE TYPE "AdminActionType" AS ENUM ('ROLE_CHANGED', 'SUSPENDED', 'REACTIVATED', 'SELLER_VERIFIED', 'SELLER_UNVERIFIED', 'PASSWORD_RESET_SENT', 'REPORT_REVIEWING', 'REPORT_RESOLVED', 'REPORT_DISMISSED', 'REPORT_REOPENED');

-- AlterTable
ALTER TABLE "Report" ADD COLUMN     "equipmentId" TEXT;

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "suspendedAt" TIMESTAMP(3),
ADD COLUMN     "suspendedReason" TEXT;

-- CreateTable
CREATE TABLE "EquipmentFavorite" (
    "userId" TEXT NOT NULL,
    "equipmentId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "EquipmentFavorite_pkey" PRIMARY KEY ("userId","equipmentId")
);

-- CreateTable
CREATE TABLE "AdminAction" (
    "id" TEXT NOT NULL,
    "actorId" TEXT,
    "targetUserId" TEXT,
    "reportId" TEXT,
    "type" "AdminActionType" NOT NULL,
    "note" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AdminAction_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "EquipmentFavorite_equipmentId_idx" ON "EquipmentFavorite"("equipmentId");

-- CreateIndex
CREATE INDEX "EquipmentFavorite_userId_createdAt_idx" ON "EquipmentFavorite"("userId", "createdAt" DESC);

-- CreateIndex
CREATE INDEX "AdminAction_targetUserId_createdAt_idx" ON "AdminAction"("targetUserId", "createdAt" DESC);

-- CreateIndex
CREATE INDEX "AdminAction_reportId_createdAt_idx" ON "AdminAction"("reportId", "createdAt" DESC);

-- CreateIndex
CREATE INDEX "Favorite_userId_createdAt_idx" ON "Favorite"("userId", "createdAt" DESC);

-- CreateIndex
CREATE INDEX "Report_equipmentId_idx" ON "Report"("equipmentId");

-- CreateIndex
CREATE INDEX "Report_reportedUserId_status_idx" ON "Report"("reportedUserId", "status");

-- CreateIndex
CREATE INDEX "Report_reporterId_createdAt_idx" ON "Report"("reporterId", "createdAt");

-- AddForeignKey
ALTER TABLE "EquipmentFavorite" ADD CONSTRAINT "EquipmentFavorite_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EquipmentFavorite" ADD CONSTRAINT "EquipmentFavorite_equipmentId_fkey" FOREIGN KEY ("equipmentId") REFERENCES "Equipment"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Report" ADD CONSTRAINT "Report_equipmentId_fkey" FOREIGN KEY ("equipmentId") REFERENCES "Equipment"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AdminAction" ADD CONSTRAINT "AdminAction_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AdminAction" ADD CONSTRAINT "AdminAction_targetUserId_fkey" FOREIGN KEY ("targetUserId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AdminAction" ADD CONSTRAINT "AdminAction_reportId_fkey" FOREIGN KEY ("reportId") REFERENCES "Report"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Existing suspended accounts get a suspension date so the rule below holds.
UPDATE "User" SET "suspendedAt" = "updatedAt" WHERE "status" = 'SUSPENDED' AND "suspendedAt" IS NULL;

-- Integrity rules the application relies on
ALTER TABLE "User" ADD CONSTRAINT "User_suspension_consistent"
  CHECK (("status" = 'SUSPENDED') = ("suspendedAt" IS NOT NULL));
ALTER TABLE "Report" ADD CONSTRAINT "Report_has_target"
  CHECK ("horseId" IS NOT NULL OR "equipmentId" IS NOT NULL OR "reportedUserId" IS NOT NULL);
ALTER TABLE "Report" ADD CONSTRAINT "Report_single_listing"
  CHECK ("horseId" IS NULL OR "equipmentId" IS NULL);
ALTER TABLE "Report" ADD CONSTRAINT "Report_closed_has_resolution"
  CHECK ("status" IN ('OPEN', 'REVIEWING') OR ("resolvedAt" IS NOT NULL AND "resolution" IS NOT NULL AND length(trim("resolution")) >= 5));
