/**
 * Seed data for local development: the four categories, the default
 * archetype with its XP rates, and a demo user with a routine template
 * (their "normal week").
 *
 * Safe to run again and again (idempotent): categories, archetypes and the
 * user are upserted, and rate rows and template blocks are replaced, never
 * duplicated.
 * Weeks are never touched here; they are created from the template the
 * first time GET /weeks/:monday opens them.
 *
 * Run with: npx prisma db seed   (also runs after `prisma migrate reset`)
 */
import 'dotenv/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { Prisma, PrismaClient } from '../src/generated/prisma/client.js';

type CategoryKey = 'career' | 'sport' | 'work' | 'life';

const CATEGORIES: ReadonlyArray<{ key: CategoryKey; color: string }> = [
  { key: 'career', color: '#7C3AED' },
  { key: 'sport', color: '#10B981' },
  { key: 'work', color: '#3B82F6' },
  { key: 'life', color: '#F59E0B' },
];

/**
 * Archetypes and the categories they pay for (XP per hour).
 * A category missing from `rates` pays 0 for that archetype: non-priority
 * work earns nothing (v1 decision). The full archetype list comes with the
 * archetype test (M5); until then everyone is a builder.
 */
const ARCHETYPES: ReadonlyArray<{ key: string; rates: Partial<Record<CategoryKey, number>> }> = [
  { key: 'builder', rates: { career: 40 } },
];
const DEFAULT_ARCHETYPE = 'builder';

const DEMO_USER = {
  email: 'demo@ngnl.local',
  name: 'Demo Player',
  // No password yet: auth arrives in M2. "!" is not a valid hash, so nobody can log in as this user.
  passwordHash: '!',
} as const;

const MON = 0, TUE = 1, WED = 2, THU = 3, FRI = 4, SAT = 5, SUN = 6;

/** The demo user's normal week. position is assigned per day, in this order. */
const ROUTINE: ReadonlyArray<{
  weekday: number;
  timeLabel: string;
  title: string;
  category: CategoryKey;
  hours: string;
  note?: string;
}> = [
  ...[MON, WED, FRI].map((weekday) => ({ weekday, timeLabel: '07:00–08:00', title: 'Morning run', category: 'sport' as const, hours: '1' })),
  ...[MON, TUE, WED, THU, FRI].map((weekday) => ({ weekday, timeLabel: '09:00–17:00', title: 'Job', category: 'work' as const, hours: '8' })),
  ...[MON, TUE, WED, THU].map((weekday) => ({ weekday, timeLabel: '18:30–20:30', title: 'Study: NestJS', category: 'career' as const, hours: '2' })),
  { weekday: FRI, timeLabel: '18:30–20:00', title: 'Portfolio project', category: 'career', hours: '1.5' },
  { weekday: SAT, timeLabel: '10:00–13:00', title: 'Side project sprint', category: 'career', hours: '3' },
  { weekday: SAT, timeLabel: '16:00–19:00', title: 'Friends', category: 'life', hours: '3' },
  { weekday: SUN, timeLabel: '11:00–12:30', title: 'Long walk', category: 'sport', hours: '1.5' },
  { weekday: SUN, timeLabel: '18:00–18:30', title: 'Plan next week', category: 'career', hours: '0.5', note: 'Pick 1–3 quests' },
];

async function main(): Promise<void> {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) throw new Error('DATABASE_URL is not set (see api/.env.example).');
  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString }) });

  try {
    await prisma.$transaction(async (tx) => {
      // 1. Categories (upsert by their stable key).
      const categoryId = {} as Record<CategoryKey, string>;
      for (const c of CATEGORIES) {
        const row = await tx.category.upsert({
          where: { key: c.key },
          update: { color: c.color },
          create: c,
        });
        categoryId[c.key] = row.id;
      }

      // 2. Archetypes (upsert by key) and their rates (replaced on every run).
      const archetypeId: Record<string, string> = {};
      for (const a of ARCHETYPES) {
        const row = await tx.archetype.upsert({ where: { key: a.key }, update: {}, create: { key: a.key } });
        archetypeId[a.key] = row.id;
        await tx.archetypeCategoryXp.deleteMany({ where: { archetypeId: row.id } });
        await tx.archetypeCategoryXp.createMany({
          data: Object.entries(a.rates).map(([category, xpPerHour]) => ({
            archetypeId: row.id,
            categoryId: categoryId[category as CategoryKey],
            xpPerHour,
          })),
        });
      }

      // 3. Demo user (upsert by email). totalXp is left alone: it must always match the ledger.
      const user = await tx.user.upsert({
        where: { email: DEMO_USER.email },
        update: { name: DEMO_USER.name, archetypeId: archetypeId[DEFAULT_ARCHETYPE] },
        create: { ...DEMO_USER, locale: 'ka', archetypeId: archetypeId[DEFAULT_ARCHETYPE] },
      });

      // 4. Routine template: one per user; its blocks are replaced on every run.
      const template = await tx.routineTemplate.upsert({
        where: { userId: user.id },
        update: {},
        create: { userId: user.id, name: 'My normal week' },
      });
      await tx.templateBlock.deleteMany({ where: { templateId: template.id } });

      const nextPosition = new Map<number, number>();
      await tx.templateBlock.createMany({
        data: ROUTINE.map((b) => {
          const position = nextPosition.get(b.weekday) ?? 0;
          nextPosition.set(b.weekday, position + 1);
          return {
            templateId: template.id,
            weekday: b.weekday,
            position,
            timeLabel: b.timeLabel,
            title: b.title,
            note: b.note ?? null,
            categoryId: categoryId[b.category],
            hours: new Prisma.Decimal(b.hours),
          };
        }),
      });
    });

    const [categories, blocks] = await Promise.all([prisma.category.count(), prisma.templateBlock.count()]);
    console.log(`Seeded ${categories} categories and ${DEMO_USER.email} with ${blocks} template blocks.`);
  } finally {
    await prisma.$disconnect();
  }
}

await main();
