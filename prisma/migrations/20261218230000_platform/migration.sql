-- Platform upgrade: full-text search, notifications, delivery receipts, audit log, jobs, shared rate limits.
-- Additive only: no existing column or row is removed.

-- CreateEnum
CREATE TYPE "NotificationType" AS ENUM ('LISTING_APPROVED', 'LISTING_CHANGES_REQUESTED', 'LISTING_UNPUBLISHED', 'SELLER_VERIFIED', 'SELLER_UNVERIFIED', 'REPORT_REVIEWED', 'SECURITY');

-- CreateEnum
CREATE TYPE "JobStatus" AS ENUM ('QUEUED', 'RUNNING', 'DONE', 'FAILED');

-- AlterTable
ALTER TABLE "User" ADD COLUMN "sessionVersion" INTEGER NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "Message" ADD COLUMN "clientId" TEXT,
ADD COLUMN "deliveredAt" TIMESTAMP(3);

-- A message that was read had also been delivered.
UPDATE "Message" SET "deliveredAt" = "readAt" WHERE "readAt" IS NOT NULL;

-- CreateTable
CREATE TABLE "Notification" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "type" "NotificationType" NOT NULL,
    "title" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "href" TEXT,
    "readAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Notification_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AuditEvent" (
    "id" TEXT NOT NULL,
    "actorId" TEXT,
    "action" TEXT NOT NULL,
    "targetType" TEXT,
    "targetId" TEXT,
    "metadata" JSONB,
    "ipHash" TEXT,
    "userAgent" TEXT,
    "requestId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AuditEvent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Job" (
    "id" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "payload" JSONB NOT NULL,
    "status" "JobStatus" NOT NULL DEFAULT 'QUEUED',
    "dedupeKey" TEXT,
    "runAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "maxAttempts" INTEGER NOT NULL DEFAULT 5,
    "lockedAt" TIMESTAMP(3),
    "lastError" TEXT,
    "finishedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Job_pkey" PRIMARY KEY ("id")
);

-- CreateTable. UNLOGGED: the counters may be lost in a crash, and skipping the write-ahead log keeps them cheap.
CREATE UNLOGGED TABLE "RateLimit" (
    "key" TEXT NOT NULL,
    "count" INTEGER NOT NULL,
    "resetAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "RateLimit_pkey" PRIMARY KEY ("key")
);

-- CreateIndex
CREATE INDEX "Notification_userId_createdAt_idx" ON "Notification"("userId", "createdAt" DESC);
CREATE INDEX "AuditEvent_createdAt_idx" ON "AuditEvent"("createdAt" DESC);
CREATE INDEX "AuditEvent_actorId_createdAt_idx" ON "AuditEvent"("actorId", "createdAt" DESC);
CREATE INDEX "AuditEvent_action_createdAt_idx" ON "AuditEvent"("action", "createdAt" DESC);
CREATE INDEX "AuditEvent_targetId_createdAt_idx" ON "AuditEvent"("targetId", "createdAt" DESC);
CREATE UNIQUE INDEX "Job_dedupeKey_key" ON "Job"("dedupeKey");
CREATE INDEX "Job_status_runAt_idx" ON "Job"("status", "runAt");
CREATE INDEX "RateLimit_resetAt_idx" ON "RateLimit"("resetAt");
CREATE UNIQUE INDEX "Message_senderId_clientId_key" ON "Message"("senderId", "clientId");
CREATE INDEX "Message_senderId_createdAt_idx" ON "Message"("senderId", "createdAt");
-- Unread counts run on every signed-in page. Only unread rows are indexed, so the index stays small.
CREATE INDEX "Message_unread_idx" ON "Message"("conversationId", "senderId") WHERE "readAt" IS NULL;

-- AddForeignKey
ALTER TABLE "Notification" ADD CONSTRAINT "Notification_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- ── Append-only audit log ──────────────────────────────────────────────────
-- Guards against application bugs and misuse of the app's queries. A database
-- superuser can still change the table; ship logs elsewhere if that matters.
CREATE FUNCTION horsehub_audit_append_only() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'DELETE' AND current_setting('horsehub.audit_maintenance', true) = 'on' THEN
    RETURN OLD;
  END IF;
  RAISE EXCEPTION 'AuditEvent is append-only';
END $$;

CREATE TRIGGER "AuditEvent_append_only" BEFORE UPDATE OR DELETE ON "AuditEvent"
  FOR EACH ROW EXECUTE FUNCTION horsehub_audit_append_only();
-- Row triggers don't see TRUNCATE.
CREATE TRIGGER "AuditEvent_no_truncate" BEFORE TRUNCATE ON "AuditEvent"
  FOR EACH STATEMENT EXECUTE FUNCTION horsehub_audit_append_only();

-- ── Full-text search ───────────────────────────────────────────────────────
-- Both extensions are "trusted": a normal database owner may create them.
CREATE EXTENSION IF NOT EXISTS unaccent;
CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- English stemming after removing accents, so "Cordoba" finds "Córdoba" and "mares" finds "mare".
CREATE TEXT SEARCH CONFIGURATION horsehub (COPY = english);
ALTER TEXT SEARCH CONFIGURATION horsehub ALTER MAPPING FOR hword, hword_part, word WITH unaccent, english_stem;

ALTER TABLE "Horse" ADD COLUMN "searchVector" tsvector;
ALTER TABLE "Equipment" ADD COLUMN "searchVector" tsvector;

-- Weights: A name, B breed/disciplines/headline, C place/pedigree/facts, D description.
CREATE FUNCTION horsehub_horse_vector(h "Horse") RETURNS tsvector LANGUAGE sql STABLE AS $$
  SELECT setweight(to_tsvector('horsehub', h.name), 'A')
      || setweight(to_tsvector('horsehub', concat_ws(' ', h.headline,
           (SELECT name FROM "Breed" WHERE id = h."breedId"),
           (SELECT string_agg(d.name, ' ') FROM "_DisciplineToHorse" x JOIN "Discipline" d ON d.id = x."A" WHERE x."B" = h.id))), 'B')
      || setweight(to_tsvector('horsehub', concat_ws(' ', h.city, (SELECT name FROM "Country" WHERE id = h."countryId"),
           h.sire, h.dam, h."damSire", h.studbook, h.color, lower(h.gender::text), lower(h."trainingLevel"::text))), 'C')
      || setweight(to_tsvector('horsehub', h.description), 'D')
$$;

CREATE FUNCTION horsehub_equipment_vector(e "Equipment") RETURNS tsvector LANGUAGE sql STABLE AS $$
  SELECT setweight(to_tsvector('horsehub', concat_ws(' ', e.title, e.brand)), 'A')
      || setweight(to_tsvector('horsehub', concat_ws(' ', replace(lower(e.category::text), '_', ' '),
           (SELECT string_agg(d.name, ' ') FROM "_DisciplineToEquipment" x JOIN "Discipline" d ON d.id = x."A" WHERE x."B" = e.id))), 'B')
      || setweight(to_tsvector('horsehub', concat_ws(' ', e.size, e.city, (SELECT name FROM "Country" WHERE id = e."countryId"))), 'C')
      || setweight(to_tsvector('horsehub', e.description), 'D')
$$;

CREATE FUNCTION horsehub_horse_search_trigger() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN NEW."searchVector" := horsehub_horse_vector(NEW); RETURN NEW; END $$;
CREATE FUNCTION horsehub_equipment_search_trigger() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN NEW."searchVector" := horsehub_equipment_vector(NEW); RETURN NEW; END $$;

-- Only text columns fire the triggers; counting a view or changing a status doesn't rebuild the vector.
CREATE TRIGGER "Horse_search" BEFORE INSERT OR UPDATE OF name, headline, description, "breedId", "countryId", city, gender, color, "trainingLevel", sire, dam, "damSire", studbook, "searchVector"
  ON "Horse" FOR EACH ROW EXECUTE FUNCTION horsehub_horse_search_trigger();
CREATE TRIGGER "Equipment_search" BEFORE INSERT OR UPDATE OF title, description, category, brand, size, "countryId", city, "searchVector"
  ON "Equipment" FOR EACH ROW EXECUTE FUNCTION horsehub_equipment_search_trigger();

-- Disciplines are linked after the listing row is written, so changes to the links rebuild it too.
-- Setting the column to NULL fires the trigger above, which computes the real value.
CREATE FUNCTION horsehub_horse_discipline_trigger() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  UPDATE "Horse" SET "searchVector" = NULL WHERE id = CASE WHEN TG_OP = 'DELETE' THEN OLD."B" ELSE NEW."B" END;
  RETURN NULL;
END $$;
CREATE FUNCTION horsehub_equipment_discipline_trigger() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  UPDATE "Equipment" SET "searchVector" = NULL WHERE id = CASE WHEN TG_OP = 'DELETE' THEN OLD."B" ELSE NEW."B" END;
  RETURN NULL;
END $$;
CREATE TRIGGER "DisciplineToHorse_search" AFTER INSERT OR DELETE ON "_DisciplineToHorse"
  FOR EACH ROW EXECUTE FUNCTION horsehub_horse_discipline_trigger();
CREATE TRIGGER "DisciplineToEquipment_search" AFTER INSERT OR DELETE ON "_DisciplineToEquipment"
  FOR EACH ROW EXECUTE FUNCTION horsehub_equipment_discipline_trigger();

-- Fill the column for the listings that already exist.
UPDATE "Horse" SET "searchVector" = NULL;
UPDATE "Equipment" SET "searchVector" = NULL;

CREATE INDEX "Horse_searchVector_idx" ON "Horse" USING GIN ("searchVector");
CREATE INDEX "Equipment_searchVector_idx" ON "Equipment" USING GIN ("searchVector");
-- "Did you mean": nearest names by spelling when a search finds nothing.
CREATE INDEX "Horse_name_trgm_idx" ON "Horse" USING GIN (name gin_trgm_ops);
CREATE INDEX "Equipment_title_trgm_idx" ON "Equipment" USING GIN (title gin_trgm_ops);
