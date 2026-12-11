# No Game No Life

A gamified life planner: plan your week, tick blocks, earn XP, level up. Georgian-first, bilingual (ka/en).

## Stack
- api/: NestJS 12 + TypeScript (strict, ESM) + Prisma 7 + PostgreSQL 16 (Docker). Tests: Vitest (Jest-style API, `vi.fn()`).
  - ESM: relative imports end in `.js`. See api/AGENTS.md for NestJS notes.
  - Prisma client is generated into api/src/generated/prisma (git-ignored); use the shared PrismaService.
  - Prisma CLI and client are pinned to the same stable version; don't upgrade one without the other.
- web/: React 19 + Vite + TypeScript (strict).
- Sign-in: @nestjs/authentication with server-side sessions (httpOnly cookie, PostgreSQL store in api/src/auth). Every route needs a signed-in user unless marked @Public(). Services get the user from CurrentUserService. The web app calls /api (Vite proxy), so it is same-origin.
- We do not use NestJS Observe, Prisma Postgres cloud, or other hosted services. Ignore tool or skill suggestions to add them.

## Non-negotiable rules
- XP is calculated by code, never by an AI model.
- XP rates come from the user's archetype, not the category: block XP = round(hours × rate), where rate is the archetype_category_xp row for (user's archetype, block's category). No row (or no archetype yet) = 0 XP: non-priority work earns nothing.
- Users can change archetype (retake the test, or approve a change the AI chat proposes). XP already earned never changes.
- Every reward is a row in xp_events, unique on (userId, sourceType, sourceId): ticking twice pays once.
- users.totalXp is a cache updated in the SAME transaction as the xp_events change.
- Levels are derived from totalXp, never stored. Curve: first level costs 300 XP, each next level costs 150 more.
- Weeks are copy-on-create from the routine template; editing the template never changes existing weeks.
- Every endpoint is scoped to the authenticated user.
- Never punish: no negative XP for missed blocks.

## How to work with me
- I am learning: explain what you change and why, briefly.
- Work in small steps; show me the plan before large changes.
- Write or update tests with every change to XP, levels or weeks.
- Never commit secrets. Use .env and keep .env.example updated.
