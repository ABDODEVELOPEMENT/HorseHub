-- CreateEnum
CREATE TYPE "EquipmentCategory" AS ENUM ('SADDLES', 'BRIDLES', 'BOOTS_PADS', 'RUGS', 'RIDER_WEAR', 'GROOMING_STABLE', 'TRANSPORT', 'OTHER');

-- CreateEnum
CREATE TYPE "ItemCondition" AS ENUM ('NEW', 'LIKE_NEW', 'GOOD', 'FAIR');

-- AlterTable
ALTER TABLE "Conversation" ADD COLUMN     "equipmentId" TEXT;

-- AlterTable
ALTER TABLE "ListingReview" ADD COLUMN     "equipmentId" TEXT,
ALTER COLUMN "horseId" DROP NOT NULL;

-- CreateTable
CREATE TABLE "Equipment" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "category" "EquipmentCategory" NOT NULL,
    "condition" "ItemCondition" NOT NULL,
    "brand" TEXT,
    "size" TEXT,
    "sellerId" TEXT NOT NULL,
    "countryId" TEXT NOT NULL,
    "city" TEXT,
    "priceAmount" INTEGER NOT NULL,
    "currency" "Currency" NOT NULL DEFAULT 'EUR',
    "priceEur" INTEGER NOT NULL,
    "status" "ListingStatus" NOT NULL DEFAULT 'DRAFT',
    "rejectionReason" TEXT,
    "publishedAt" TIMESTAMP(3),
    "soldAt" TIMESTAMP(3),
    "viewCount" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Equipment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EquipmentMedia" (
    "id" TEXT NOT NULL,
    "equipmentId" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "publicId" TEXT,
    "width" INTEGER,
    "height" INTEGER,
    "alt" TEXT,
    "credit" TEXT,
    "creditUrl" TEXT,
    "position" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "EquipmentMedia_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "_DisciplineToEquipment" (
    "A" TEXT NOT NULL,
    "B" TEXT NOT NULL,

    CONSTRAINT "_DisciplineToEquipment_AB_pkey" PRIMARY KEY ("A","B")
);

-- CreateIndex
CREATE UNIQUE INDEX "Equipment_slug_key" ON "Equipment"("slug");

-- CreateIndex
CREATE INDEX "Equipment_status_publishedAt_idx" ON "Equipment"("status", "publishedAt" DESC);

-- CreateIndex
CREATE INDEX "Equipment_status_category_idx" ON "Equipment"("status", "category");

-- CreateIndex
CREATE INDEX "Equipment_status_priceEur_idx" ON "Equipment"("status", "priceEur");

-- CreateIndex
CREATE INDEX "Equipment_sellerId_status_idx" ON "Equipment"("sellerId", "status");

-- CreateIndex
CREATE INDEX "Equipment_countryId_status_idx" ON "Equipment"("countryId", "status");

-- CreateIndex
CREATE INDEX "EquipmentMedia_equipmentId_position_idx" ON "EquipmentMedia"("equipmentId", "position");

-- CreateIndex
CREATE INDEX "_DisciplineToEquipment_B_index" ON "_DisciplineToEquipment"("B");

-- CreateIndex
CREATE UNIQUE INDEX "Conversation_equipmentId_buyerId_sellerId_key" ON "Conversation"("equipmentId", "buyerId", "sellerId");

-- CreateIndex
CREATE INDEX "ListingReview_equipmentId_createdAt_idx" ON "ListingReview"("equipmentId", "createdAt");

-- AddForeignKey
ALTER TABLE "Conversation" ADD CONSTRAINT "Conversation_equipmentId_fkey" FOREIGN KEY ("equipmentId") REFERENCES "Equipment"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ListingReview" ADD CONSTRAINT "ListingReview_equipmentId_fkey" FOREIGN KEY ("equipmentId") REFERENCES "Equipment"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Equipment" ADD CONSTRAINT "Equipment_sellerId_fkey" FOREIGN KEY ("sellerId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Equipment" ADD CONSTRAINT "Equipment_countryId_fkey" FOREIGN KEY ("countryId") REFERENCES "Country"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EquipmentMedia" ADD CONSTRAINT "EquipmentMedia_equipmentId_fkey" FOREIGN KEY ("equipmentId") REFERENCES "Equipment"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_DisciplineToEquipment" ADD CONSTRAINT "_DisciplineToEquipment_A_fkey" FOREIGN KEY ("A") REFERENCES "Discipline"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_DisciplineToEquipment" ADD CONSTRAINT "_DisciplineToEquipment_B_fkey" FOREIGN KEY ("B") REFERENCES "Equipment"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Integrity rules (Prisma cannot express these)
ALTER TABLE "Equipment" ADD CONSTRAINT "Equipment_price_positive" CHECK ("priceAmount" > 0 AND "priceEur" >= 0);
ALTER TABLE "Equipment" ADD CONSTRAINT "Equipment_viewCount_nonnegative" CHECK ("viewCount" >= 0);
ALTER TABLE "ListingReview" ADD CONSTRAINT "ListingReview_one_target"
  CHECK (("horseId" IS NOT NULL)::int + ("equipmentId" IS NOT NULL)::int = 1);
ALTER TABLE "Conversation" ADD CONSTRAINT "Conversation_single_subject"
  CHECK ("horseId" IS NULL OR "equipmentId" IS NULL);
