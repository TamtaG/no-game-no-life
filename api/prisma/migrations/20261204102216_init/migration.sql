-- CreateEnum
CREATE TYPE "Locale" AS ENUM ('ka', 'en');

-- CreateEnum
CREATE TYPE "XpSourceType" AS ENUM ('BLOCK', 'QUEST', 'ATTEMPT');

-- CreateTable
CREATE TABLE "users" (
    "id" UUID NOT NULL,
    "email" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "locale" "Locale" NOT NULL DEFAULT 'ka',
    "totalXp" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "categories" (
    "id" UUID NOT NULL,
    "key" TEXT NOT NULL,
    "xpPerHour" INTEGER NOT NULL DEFAULT 0,
    "color" TEXT NOT NULL,

    CONSTRAINT "categories_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "routine_templates" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "name" TEXT NOT NULL,

    CONSTRAINT "routine_templates_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "template_blocks" (
    "id" UUID NOT NULL,
    "templateId" UUID NOT NULL,
    "weekday" INTEGER NOT NULL,
    "position" INTEGER NOT NULL,
    "timeLabel" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "note" TEXT,
    "categoryId" UUID NOT NULL,
    "hours" DECIMAL(4,2) NOT NULL,

    CONSTRAINT "template_blocks_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "weeks" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "startDate" DATE NOT NULL,

    CONSTRAINT "weeks_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "blocks" (
    "id" UUID NOT NULL,
    "weekId" UUID NOT NULL,
    "weekday" INTEGER NOT NULL,
    "position" INTEGER NOT NULL,
    "timeLabel" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "note" TEXT,
    "categoryId" UUID NOT NULL,
    "hours" DECIMAL(4,2) NOT NULL,
    "done" BOOLEAN NOT NULL DEFAULT false,
    "doneAt" TIMESTAMP(3),

    CONSTRAINT "blocks_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "quests" (
    "id" UUID NOT NULL,
    "weekId" UUID NOT NULL,
    "title" TEXT NOT NULL,
    "note" TEXT,
    "xpReward" INTEGER NOT NULL,
    "done" BOOLEAN NOT NULL DEFAULT false,
    "doneAt" TIMESTAMP(3),

    CONSTRAINT "quests_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "attempts" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "weekId" UUID NOT NULL,
    "note" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "attempts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "xp_events" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "sourceType" "XpSourceType" NOT NULL,
    "sourceId" UUID NOT NULL,
    "amount" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "xp_events_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE UNIQUE INDEX "categories_key_key" ON "categories"("key");

-- CreateIndex
CREATE UNIQUE INDEX "routine_templates_userId_key" ON "routine_templates"("userId");

-- CreateIndex
CREATE INDEX "template_blocks_templateId_weekday_position_idx" ON "template_blocks"("templateId", "weekday", "position");

-- CreateIndex
CREATE UNIQUE INDEX "weeks_userId_startDate_key" ON "weeks"("userId", "startDate");

-- CreateIndex
CREATE INDEX "blocks_weekId_weekday_position_idx" ON "blocks"("weekId", "weekday", "position");

-- CreateIndex
CREATE INDEX "quests_weekId_idx" ON "quests"("weekId");

-- CreateIndex
CREATE INDEX "attempts_weekId_idx" ON "attempts"("weekId");

-- CreateIndex
CREATE INDEX "xp_events_userId_createdAt_idx" ON "xp_events"("userId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "xp_events_userId_sourceType_sourceId_key" ON "xp_events"("userId", "sourceType", "sourceId");

-- AddForeignKey
ALTER TABLE "routine_templates" ADD CONSTRAINT "routine_templates_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "template_blocks" ADD CONSTRAINT "template_blocks_templateId_fkey" FOREIGN KEY ("templateId") REFERENCES "routine_templates"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "template_blocks" ADD CONSTRAINT "template_blocks_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "categories"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "weeks" ADD CONSTRAINT "weeks_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "blocks" ADD CONSTRAINT "blocks_weekId_fkey" FOREIGN KEY ("weekId") REFERENCES "weeks"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "blocks" ADD CONSTRAINT "blocks_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "categories"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "quests" ADD CONSTRAINT "quests_weekId_fkey" FOREIGN KEY ("weekId") REFERENCES "weeks"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "attempts" ADD CONSTRAINT "attempts_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "attempts" ADD CONSTRAINT "attempts_weekId_fkey" FOREIGN KEY ("weekId") REFERENCES "weeks"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "xp_events" ADD CONSTRAINT "xp_events_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- ---------------------------------------------------------------------------
-- Hand-written CHECK constraints (Prisma's schema language can't express these).
-- They are the last line of defence: the API validates input too, but the
-- database refuses bad data even if a bug slips through.
-- ---------------------------------------------------------------------------

-- Days are 0 = Monday ... 6 = Sunday; positions start at 0; a block lasts (0, 24] hours.
ALTER TABLE "template_blocks"
  ADD CONSTRAINT "template_blocks_weekday_check"  CHECK ("weekday" BETWEEN 0 AND 6),
  ADD CONSTRAINT "template_blocks_position_check" CHECK ("position" >= 0),
  ADD CONSTRAINT "template_blocks_hours_check"    CHECK ("hours" > 0 AND "hours" <= 24);

ALTER TABLE "blocks"
  ADD CONSTRAINT "blocks_weekday_check"  CHECK ("weekday" BETWEEN 0 AND 6),
  ADD CONSTRAINT "blocks_position_check" CHECK ("position" >= 0),
  ADD CONSTRAINT "blocks_hours_check"    CHECK ("hours" > 0 AND "hours" <= 24);

-- A week is identified by its Monday (ISO day of week 1).
ALTER TABLE "weeks"
  ADD CONSTRAINT "weeks_start_date_is_monday_check" CHECK (EXTRACT(ISODOW FROM "startDate") = 1);

-- Never punish: no negative rates, rewards or totals.
ALTER TABLE "categories" ADD CONSTRAINT "categories_xp_per_hour_check" CHECK ("xpPerHour" >= 0);
ALTER TABLE "quests"     ADD CONSTRAINT "quests_xp_reward_check"       CHECK ("xpReward" >= 0);
ALTER TABLE "users"      ADD CONSTRAINT "users_total_xp_check"         CHECK ("totalXp" >= 0);
-- A ledger row only exists when XP was actually earned (0-XP blocks add no row).
ALTER TABLE "xp_events"  ADD CONSTRAINT "xp_events_amount_check"       CHECK ("amount" > 0);
