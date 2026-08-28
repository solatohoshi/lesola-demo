# LESOLA — Queer Media Tracker

[![Live product](https://img.shields.io/badge/live-sapphiclist.com-6d456f)](https://sapphiclist.com)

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
