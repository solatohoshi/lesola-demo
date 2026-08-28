# LESOLA — curated portfolio mirror

[![CI](https://github.com/solatohoshi/lesola-demo/actions/workflows/ci.yml/badge.svg)](https://github.com/solatohoshi/lesola-demo/actions/workflows/ci.yml)
[![Live product](https://img.shields.io/badge/live-sapphiclist.com-6d456f)](https://sapphiclist.com)
[![License: MIT](https://img.shields.io/badge/license-MIT-355c4d)](LICENSE)

LESOLA is a full-stack sapphic media discovery and community application. It brings books, manga, manhwa, anime, games, music, movies, and television into one catalog with reviews, progress tracking, lists, editorial content, and interest-based discussion.

This repository is a clean portfolio snapshot of the application. It is intentionally separate from operational history and production data, but the included frontend, API, database schema, migrations, tests, and synthetic seed form a runnable representative system.

## What it demonstrates

- A responsive React 19 and TypeScript client with stable catalog, editorial, community, profile, list, account, and administration routes.
- An Express API with PostgreSQL/Prisma persistence, Zod validation, role capabilities, rate limits, audit history, and an outbox worker.
- Provider-assisted draft extraction from TMDB, MusicBrainz, Open Library, and Google Books links.
- Review-first community editing: members propose field-level corrections and administrators approve or reject them before publication.
- Collections that work as both media carousels and long-form articles, with clickable item links and the first item's cover in the latest-article carousel.
- Public HTML rendering, canonical metadata, structured data, a database-backed sitemap, and non-public route indexing controls.
- An isolated test database, migration-drift checks, coverage gates, browser smoke tests, dependency audits, and tracked-file secret scanning.

## Curated snapshot boundary

| Included | Deliberately excluded |
|---|---|
| Representative backend and frontend source | Production databases, exports, backups, and uploads |
| Complete Prisma schema and migration history | Real environment files, credentials, tokens, and deployment IDs |
| Fictional users, catalog records, reviews, lists, article, and collection seed | Historical catalog-batch corpus and its source records |
| Local environment examples and disposable PostgreSQL services | Bulk collection, enrichment, backup, restore, and retention tooling |
| CI, unit/integration tests, browser smoke tests, and secret scan | Private runbooks, incident notes, operator contacts, and original Git history |
| README, architecture guide, and public-safe operations guide | Third-party catalog descriptions, artwork, and production user content |

The three SVG covers under `frontend/public/demo-covers` are original synthetic fixtures labelled as demo material. No production catalog record is required to run the walkthrough.

## Architecture at a glance

| Layer | Technology |
|---|---|
| Web client | React 19, TypeScript, React Router, Vite |
| Public rendering | Serverless functions wrapping the Vite application |
| API | Express, TypeScript, Zod |
| Data | PostgreSQL 16, Prisma migrations |
| Authentication | JWT bearer tokens with database-backed role, verification, and session-version checks |
| Background work | Durable database outbox for article-notification fan-out |

Normal catalog reads are served from PostgreSQL. Third-party providers are contacted only during an explicit extraction action, so browse and detail pages do not depend on provider availability.

Read [Architecture](docs/architecture.md) for system boundaries, the source map, authorization, and important design decisions.

## Run locally

Requirements:

- Node.js 22.23.1, matching `.nvmrc`
- npm
- Docker with Compose, or a PostgreSQL 16-compatible database

Set up and seed the API:

```bash
cd backend
npm ci
cp .env.example .env
docker compose up -d
npx prisma migrate deploy
npm run seed
npm run dev
```

In a second terminal, start the client:

```bash
cd frontend
npm ci
cp .env.example .env
npm run dev
```

Open `http://localhost:5174`. The API defaults to `http://localhost:4000`.

The seed is idempotent, contains only fictional records, and refuses to run when `NODE_ENV=production`. Local walkthrough credentials are:

| Role | Email | Password |
|---|---|---|
| Member | `demo@lesola.local` | `password123` |
| Administrator | `admin@lesola.local` | `admin12345` |

Override them with the `SEED_*` variables in `backend/.env` if the local database is shared with anyone else.

## Short walkthrough

1. Browse the home catalog and switch between Books, ACG, Music, Movies, and TV to see route-owned filters and cards.
2. Open Discover. The latest-article carousel mixes the fictional editorial post with the “After the Rain” collection and uses the collection's first cover.
3. Open “After the Rain.” Swipe its carousel, read the item notes as consecutive article paragraphs, and follow any title or cover to the media detail route.
4. Sign in as the demo member. Mark an item, rate or review it, and open the seeded public list from the profile area.
5. From a media detail page, choose “Edit item,” change a field, and submit the prefilled form. The published record remains unchanged while the proposal is pending.
6. Sign in as the demo administrator to review corrections, manage editorial content, and try link extraction. Open Library and Google Books work without a key; TMDB extraction requires `TMDB_API_KEY`.

## Verification

Backend:

```bash
cd backend
npm run prisma:generate
npm run typecheck
npm run lint
npm run test:coverage
npm run build
```

Frontend:

```bash
cd frontend
npx tsc -b --noEmit
npm run lint
npm run test:coverage
npm run build
npm run test:e2e
```

The GitHub Actions workflow additionally applies every migration to a clean PostgreSQL service, compares migration history with the Prisma schema, seeds fictional data, audits production dependencies, and scans tracked files for common secret formats.

See [Operations](docs/operations.md) for environment details, the isolated test database, provider boundaries, and safe mirror maintenance.

## Source map

```text
.
├── backend/
│   ├── prisma/              schema, migrations, synthetic seed
│   ├── scripts/             isolated test-database helper only
│   └── src/                 API, middleware, domain modules, workers
├── frontend/
│   ├── api/                 public renderer, sitemap, robots
│   ├── e2e/                 mocked browser journeys
│   ├── public/demo-covers/  original synthetic SVG fixtures
│   └── src/                 React application and unit tests
├── docs/                    architecture and public-safe operations guides
├── scripts/                 repository secret scan
└── .github/workflows/       CI quality gate
```

## License and content boundary

The code and original synthetic demo assets in this mirror are available under the [MIT License](LICENSE), copyright © 2026 Huiting Huang.

LESOLA names, logos, and product branding are not licensed for third-party use. The live product's catalog content, user content, uploads, and third-party metadata or artwork are not part of this mirror and receive no rights through the code license.
