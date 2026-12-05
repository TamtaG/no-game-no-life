# No Game No Life

A gamified life planner: plan your week, tick off what you did, earn XP and level up.
Georgian-first, bilingual (ka / en).

## Layout

```
no-game-no-life/
├── api/                 NestJS + TypeScript + Prisma (PostgreSQL)
├── web/                 React + Vite + TypeScript
├── docker-compose.yml   PostgreSQL 16 for local development
└── CLAUDE.md            Rules for Claude Code (and for us)
```

## Requirements

- Node.js 22.12 or newer (developed on 26; see `.nvmrc`) and npm. Check with `node -v`.
  Older Node (for example 20.12) fails with `ERR_REQUIRE_ESM` errors from Prisma.
- Docker Desktop (for PostgreSQL)

## First-time setup

```bash
cp .env.example .env            # database credentials used by docker-compose
cp api/.env.example api/.env    # DATABASE_URL must match the values above
cp web/.env.example web/.env

docker compose up -d            # start PostgreSQL (data is kept in the ngnl_pgdata volume)

cd api && npm install           # also generates the Prisma client
cd ../web && npm install

cd ../api && npm run prisma:migrate && npm run db:seed   # create tables + demo data
```

## Running

Three terminals (or run the database in the background once):

```bash
docker compose up -d                 # database, port 5432
cd api && npm run start:dev          # API on http://localhost:3100  (GET /health checks the DB)
cd web && npm run dev                # web app on http://localhost:5173
```

## Useful commands

| Where | Command | What it does |
| --- | --- | --- |
| api | `npm test` | Unit tests (Vitest) |
| api | `npm run test:e2e` | End-to-end tests (needs the database running) |
| api | `npm run prisma:migrate` | Create and apply a migration after editing `prisma/schema.prisma`, then regenerate the client |
| api | `npm run db:seed` | Load categories, the default `builder` archetype and its XP rates, and the demo user (`demo@ngnl.local`); safe to rerun |
| api | `npm run db:reset` | **Wipe** the local database, re-apply all migrations and seed |
| api | `npm run prisma:generate` | Regenerate the Prisma client |
| api | `npm run prisma:studio` | Browse the database in the browser |
| api / web | `npm run lint` | Lint with oxlint |
| root | `docker compose down` | Stop the database (data is kept) |
| root | `docker compose down -v` | Stop **and delete** all local data |
