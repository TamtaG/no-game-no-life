// Prisma CLI configuration (Prisma 7). Loads api/.env so DATABASE_URL is set.
import 'dotenv/config';
import { defineConfig } from 'prisma/config';

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
    // Runs on `npx prisma db seed` and after `npx prisma migrate reset`.
    seed: 'tsx prisma/seed.ts',
  },
  datasource: {
    url: process.env['DATABASE_URL'],
  },
});
