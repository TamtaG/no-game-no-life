-- XP rates move from categories to archetypes.
-- Before: categories.xpPerHour, the same rate for every user.
-- After:  archetype_category_xp, a rate per (archetype, category); users.archetypeId
--         picks the user's archetype. A category with no row pays 0.

-- 1. New tables -------------------------------------------------------------
CREATE TABLE "archetypes" (
    "id" UUID NOT NULL,
    "key" TEXT NOT NULL,

    CONSTRAINT "archetypes_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "archetypes_key_key" ON "archetypes"("key");

CREATE TABLE "archetype_category_xp" (
    "archetypeId" UUID NOT NULL,
    "categoryId" UUID NOT NULL,
    "xpPerHour" INTEGER NOT NULL,

    CONSTRAINT "archetype_category_xp_pkey" PRIMARY KEY ("archetypeId","categoryId")
);
ALTER TABLE "archetype_category_xp" ADD CONSTRAINT "archetype_category_xp_archetypeId_fkey" FOREIGN KEY ("archetypeId") REFERENCES "archetypes"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "archetype_category_xp" ADD CONSTRAINT "archetype_category_xp_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "categories"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Hand-written: a row only exists for a category that pays. "Pays nothing" = no row,
-- so there is one way to say it (never a row with 0).
ALTER TABLE "archetype_category_xp" ADD CONSTRAINT "archetype_category_xp_xp_per_hour_check" CHECK ("xpPerHour" > 0);

-- 2. Users get an archetype ---------------------------------------------------
ALTER TABLE "users" ADD COLUMN "archetypeId" UUID;
ALTER TABLE "users" ADD CONSTRAINT "users_archetypeId_fkey" FOREIGN KEY ("archetypeId") REFERENCES "archetypes"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- 3. Move existing data (hand-written) ---------------------------------------
-- Keep today's behaviour for existing databases: a default "builder" archetype
-- pays whatever the categories paid before, and existing users get it.
INSERT INTO "archetypes" ("id", "key") VALUES (gen_random_uuid(), 'builder');

INSERT INTO "archetype_category_xp" ("archetypeId", "categoryId", "xpPerHour")
SELECT a."id", c."id", c."xpPerHour"
FROM "categories" c
CROSS JOIN "archetypes" a
WHERE a."key" = 'builder' AND c."xpPerHour" > 0;

UPDATE "users" SET "archetypeId" = (SELECT "id" FROM "archetypes" WHERE "key" = 'builder');

-- 4. The old global rate goes last, after its data has moved -------------------
-- (Postgres drops categories_xp_per_hour_check together with the column.)
ALTER TABLE "categories" DROP COLUMN "xpPerHour";
