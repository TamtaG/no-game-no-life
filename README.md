# No Game No Life

**A gamified life planner.** Plan your week, tick off what you actually did, earn XP and level up. The dopamine of a game, earned from progress in your own life.

Georgian-first and bilingual (ქართული / English).

![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178C6?logo=typescript&logoColor=white)
![NestJS](https://img.shields.io/badge/NestJS-12-E0234E?logo=nestjs&logoColor=white)
![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16-4169E1?logo=postgresql&logoColor=white)
![Prisma](https://img.shields.io/badge/Prisma-7-2D3748?logo=prisma&logoColor=white)
[![CI](https://github.com/TamtaG/no-game-no-life/actions/workflows/ci.yml/badge.svg)](https://github.com/TamtaG/no-game-no-life/actions/workflows/ci.yml)

![The week view on desktop](docs/screenshots/desktop-en.png)

> **Status:** in active development. The core loop, the web app, editing your week and invite-only accounts are done. Deployment and the AI planner are next (see [Roadmap](#roadmap)).

## How it works

1. **Plan:** your routine template (your normal week) is copied into each new week the first time you open it.
2. **Do and tick:** ticking a block pays XP, based on what *you* care about. Each user has an **archetype** (for example career-first or sport-first) that decides which categories pay and how much.
3. **Level up:** XP adds up to levels and titles (Novice → Apprentice → Builder → Engineer → …), with a full-screen celebration.
4. **Be brave:** weekly **quests** pay bonus XP, and every **brave attempt** (applied, asked, tried) pays +15 XP, whatever the outcome.

**Design principles:** reward effort, not outcome. Never punish (no lost XP, no red streaks). XP is always calculated by code, never by an AI.

<p>
  <img src="docs/screenshots/mobile-ka.png" alt="Phone view in Georgian: today first, with a day strip" width="300">
  &nbsp;
  <img src="docs/screenshots/level-up.png" alt="Level-up celebration" width="300">
</p>

## Engineering highlights

The interesting part is making XP **correct**: a reward must be paid exactly once, even with double-clicks, retries and racing requests.

- **An append-only XP ledger.** Every reward is one row in `xp_events`, unique on `(userId, sourceType, sourceId)`. One `LedgerService` is the only code that writes XP; blocks, quests and attempts all go through it.
- **Pay once, decided by the database.** Awarding is a single `INSERT … ON CONFLICT DO NOTHING`, and the user's total only changes if a row was actually inserted. Eight simultaneous ticks of the same block pay once. The tests fire concurrent requests to prove it.
- **Consistent totals.** `users.totalXp` is a cache updated in the **same transaction** as the ledger row. Every test checks the invariant `totalXp == SUM(xp_events.amount)`.
- **Row locks to serialize ticks and unticks.** Each tick or untick updates the block row first, so a racing tick and untick queue up instead of interleaving. A block can never be "done but unpaid".
- **Frozen amounts.** Unticking removes exactly what was paid, even if the user's rates changed since.
- **Exact XP math.** `0.29 h × 50` is `14.499…` in floating point. XP is computed in integer hundredths of an hour, so it rounds correctly to 15.
- **Levels are derived, never stored.** A closed-form curve (`level L starts at 75·(L−1)(L+2)` XP) is checked against a step-by-step count for every level up to 200.
- **Copy-on-create weeks.** Opening a week the first time copies the template in one transaction. Two tabs opening the same new week at once both get the same, complete week.
- **The database guards the rules too.** CHECK constraints enforce weekday 0–6, a week starts on a Monday, XP is always positive, and more. A data migration moved XP rates from categories to archetypes without losing data.
- **Instant UI that stays honest.** The tick and "+80 XP" appear immediately (optimistic UI with TanStack Query); the server's answer then replaces the guess. Failures roll back with a message.
- **Themeable design.** The "Aurora" look (dark glass, calm periwinkle and mint) is built entirely from CSS theme tokens, category colors included, so more themes are one token set each.
- **Accounts done carefully.** Invite-only sign-up, scrypt password hashes, server-side sessions in an httpOnly cookie (page scripts can't read it), CSRF protection, rate-limited sign-in, and a wrong email and a wrong password that answer identically (no probing which emails exist). The session store passes the auth library's own contract tests, races included.
- **Georgian-first i18n.** Every string goes through `ka`/`en` translation keys, with self-hosted Georgian fonts and our own month names (browsers don't reliably ship Georgian date data).

## Architecture

```mermaid
flowchart LR
  web["Web app<br/>React 19 + Vite<br/>TanStack Query"] -- "REST / JSON" --> api["API<br/>NestJS 12"]
  api -- "Prisma 7" --> db[("PostgreSQL 16<br/>Docker")]
  api --- xp["xp module<br/>pure XP + level maths<br/>LedgerService"]
```

```mermaid
erDiagram
  users ||--o| routine_templates : "has (1 each)"
  routine_templates ||--o{ template_blocks : contains
  users ||--o{ weeks : "one per Monday"
  weeks ||--o{ blocks : contains
  weeks ||--o{ quests : contains
  weeks ||--o{ attempts : contains
  users ||--o{ xp_events : "the ledger"
  archetypes ||--o{ archetype_category_xp : "pays per hour"
  users }o--o| archetypes : "has"
  categories ||--o{ archetype_category_xp : ""
  categories ||--o{ blocks : ""
```

## Tech stack

| Part | Technology |
| --- | --- |
| API | NestJS 12, TypeScript (strict, ESM), Zod validation |
| Database | PostgreSQL 16 in Docker, Prisma 7 ORM and migrations |
| Web | React 19, Vite, TanStack Query, canvas-confetti |
| Tests | Vitest + Supertest: 52 unit and 64 end-to-end tests against a real database, run by GitHub Actions on every push |
| Tooling | oxlint, Prettier |

## API

| Endpoint | What it does |
| --- | --- |
| `POST /auth/register`, `POST /auth/sign-in`, `POST /auth/sign-out` | Invite-only sign-up, sign-in, sign-out (session cookie). Every other route needs a signed-in user. |
| `GET /me` | Profile, total XP, level, title and progress to the next level |
| `GET /weeks/:monday` | The week with its blocks, quests and attempts; created from the template the first time |
| `POST` / `DELETE /blocks/:id/complete` | Tick / untick a block (pays or takes back its XP) |
| `POST /weeks/:monday/quests` | Add a weekly quest (1–500 XP) |
| `POST` / `DELETE /quests/:id/complete` | Complete / un-complete a quest |
| `POST /attempts`, `DELETE /attempts/:id` | Log or remove a brave attempt (+15 XP) |
| `POST /weeks/:monday/blocks`, `PATCH` / `DELETE /blocks/:id` | Add, edit, delete a block; a ticked block's XP is re-paid or removed with it |
| `GET` / `PUT /template`, `POST /weeks/:monday/save-as-template` | Read or replace the normal week, or make a week the normal week |

Every XP action returns `{ xpGained, totalXp, level, title, xpIntoLevel, xpForNextLevel, leveledUp }`.

## Getting started

**Requirements:** Node.js 22.12 or newer (see `.nvmrc`) and Docker Desktop.

```bash
cp .env.example .env            # database credentials used by docker-compose
cp api/.env.example api/.env    # DATABASE_URL must match the values above
cp web/.env.example web/.env

docker compose up -d            # start PostgreSQL

cd api && npm install           # also generates the Prisma client
cd ../web && npm install

cd ../api && npm run prisma:migrate && npm run db:seed   # create tables + demo data
```

The password in `.env.example` is a local development default for the Docker database only.

Then run the API and the web app in two terminals:

```bash
cd api && npm run start:dev          # API on http://localhost:3100  (GET /health checks the DB)
cd web && npm run dev                # web app on http://localhost:5173
```

Open http://localhost:5173 and create an account with the invite code you set as `SIGNUP_INVITE_CODE` in `api/.env` (empty = sign-up closed). The web app calls the API at `/api` on its own address and Vite forwards it, so cookies and CSRF protection work like in production.

Already used the app before sign-in existed? `npm run account:claim` (in `api/`) turns the seeded demo user into your account, keeping all its data; it asks for your password in the terminal.

### Useful commands

| Where | Command | What it does |
| --- | --- | --- |
| api | `npm test` | Unit tests (Vitest) |
| api | `npm run test:e2e` | End-to-end tests (needs the database running) |
| api | `npm run prisma:migrate` | Create and apply a migration after editing `prisma/schema.prisma`, then regenerate the client |
| api | `npm run db:seed` | Load categories, the default `builder` archetype and its XP rates, and the demo user (`demo@ngnl.local`); safe to rerun |
| api | `npm run db:reset` | **Wipe** the local database, re-apply all migrations and seed |
| api | `npm run prisma:studio` | Browse the database in the browser |
| web | `npm run dev:lan` | Serve the web app to phones on the same Wi-Fi (local http needs `SESSION_COOKIE_SECURE=false` in `api/.env`) |
| api | `npm run account:claim` | One-time: give an existing user (default: the demo user) your email, name and password |
| api / web | `npm run lint` | Lint with oxlint |
| root | `docker compose down` | Stop the database (data is kept) |

## Project structure

```
no-game-no-life/
├── api/
│   ├── prisma/          schema, migrations (with hand-written CHECK constraints), seed
│   ├── src/
│   │   ├── xp/          XP and level maths, rewards, LedgerService (the only writer of XP)
│   │   ├── auth/        sign-up, sign-in, sessions (PostgreSQL store)
│   │   ├── weeks/       GET /weeks/:monday, copy-on-create
│   │   ├── blocks/      tick / untick
│   │   ├── quests/      weekly quests
│   │   ├── attempts/    brave attempts
│   │   └── me/          profile and level
│   └── test/            end-to-end tests against PostgreSQL
├── web/src/
│   ├── api/             API client, types, TanStack Query hooks (optimistic XP actions)
│   ├── components/      header, week view, block cards, quests, attempts, level-up
│   └── i18n/            ka / en translations
├── docs/screenshots/
└── docker-compose.yml   PostgreSQL 16
```

## Roadmap

- [x] **M1: Core loop (API).** Weeks, blocks, ticking, the XP ledger, levels and titles, archetype-based XP rates.
- [x] **M2: Accounts, quests, attempts, template.** Invite-only accounts with session cookies, quests, brave attempts, editing blocks and the normal week.
- [x] **M3: Web app v1.** Week view, instant ticking with "+XP", level bar and level-up, quests, attempts, ka / en.
- [ ] **M4: Deploy.** Docker on a VPS, usable from a phone browser.
- [ ] **M5: Archetype test and focus seasons.** Each user gets their own XP rates and title ladder.
- [ ] **M6: AI planner.** Brain dump → proposed week → you approve. The AI proposes; only your yes changes anything.
- [ ] **M7: Agent coach.** Acts on your week through approved tools, with memory of past weeks.
- [ ] **M8: Evals.** A test set of brain dumps, LLM-as-judge, cost and latency, measured before every prompt change.
