# Public demo operations

This public-safe guide covers local setup, verification, provider-assisted catalog entry, and maintenance of the curated mirror. Production credentials, provider project IDs, private contacts, incident notes, backup locations, and release overrides deliberately remain outside this repository.

## Environment

Use Node.js 22.23.1 from `.nvmrc` and begin with the checked-in environment examples. Never commit a real `.env` file.

Core backend variables:

| Variable | Purpose |
|---|---|
| `DATABASE_URL` | PostgreSQL connection |
| `JWT_SECRET`, `JWT_EXPIRES_IN` | Authentication signing and lifetime |
| `CORS_ORIGIN`, `APP_URL` | Local browser/API origins and generated links |
| `UPLOADS_DIR`, `PUBLIC_UPLOAD_BASE_URL` | Local file storage and public URL |
| `RESEND_API_KEY`, `EMAIL_FROM` | Optional verification and password-reset delivery |
| `TMDB_API_KEY` | Required only for TMDB extraction |
| `RATE_LIMIT_REDIS_URL` | Optional shared rate-limit store |
| `METRICS_TOKEN` | Protection for production-style metrics |
| `ERROR_REPORTING_WEBHOOK_URL` | Optional unhandled-error destination |

Frontend variables are `VITE_API_BASE_URL` and `VITE_LEGAL_CONTACT_EMAIL`.

The checked-in values are examples or disposable local credentials. A deployed instance must replace every placeholder with environment-specific secrets.

## Local setup

```bash
cd backend
npm ci
cp .env.example .env
docker compose up -d
npx prisma migrate deploy
npm run seed
npm run dev
```

In another terminal:

```bash
cd frontend
npm ci
cp .env.example .env
npm run dev
```

The default client is `http://localhost:5174` and the API is `http://localhost:4000`.

The synthetic seed is idempotent and stops immediately when `NODE_ENV=production`. It supplies fictional media, an editorial post, a collection article, community activity, a public list, a member, and an administrator. The disposable credentials are documented in the README.

Use `prisma migrate dev` only while authoring a new local migration. Clean environments and CI apply committed migrations with `prisma migrate deploy`.

## Verification

The CI quality gate performs:

- Prisma generation, backend typecheck and lint;
- application of every migration to clean PostgreSQL;
- migration-history comparison with the Prisma schema;
- synthetic seeding, integration tests, and coverage enforcement;
- frontend typecheck, lint, unit coverage, build, and Chromium smoke tests;
- production-dependency audits; and
- a tracked-file secret scan.

Run the workspace checks before pushing:

```bash
cd backend
npm run prisma:generate
npm run typecheck
npm run lint
npm run test:coverage
npm run build
```

```bash
cd frontend
npx tsc -b --noEmit
npm run lint
npm run test:coverage
npm run build
npm run test:e2e
```

At repository root:

```bash
node scripts/check-secrets.mjs
```

The lightweight scan is a CI guard, not a substitute for a host-level secret scanner or a review of files before publication.

### Isolated test database

Backend tests refuse to run unless `NODE_ENV=test` and the database name ends in `_test`.

Use the disposable Docker service:

```bash
cd backend
npm run test:db:up
DATABASE_URL="postgresql://lesola:lesola_test_only@localhost:5433/lesola_test" NODE_ENV=test npx prisma migrate deploy
DATABASE_URL="postgresql://lesola:lesola_test_only@localhost:5433/lesola_test" NODE_ENV=test npm run seed
DATABASE_URL="postgresql://lesola:lesola_test_only@localhost:5433/lesola_test" NODE_ENV=test npm run test:coverage
npm run test:db:down
```

Those credentials belong only to the temporary local service, whose database files live in a container tmpfs.

## Generic deployment expectations

This mirror includes a frontend serverless-routing example but is not wired to the private production projects.

A deployment derived from the snapshot should:

1. create new provider projects rather than attach to the live LESOLA resources;
2. provision a new PostgreSQL database and run committed migrations;
3. configure independent secrets and allowed origins;
4. use durable upload storage or disable uploads;
5. keep non-production hosts non-indexable;
6. require the exact commit's CI gate before promotion; and
7. define environment-owned backup, restore, retention, monitoring, and rollback procedures outside the public repository.

Useful API probes are `GET /health/live` for process liveness and `GET /health/ready` for database and upload readiness. `GET /metrics` is protected when production mode is enabled.

## Interactive catalog extraction

Member submission, item editing, and administrator entry share a normalized draft contract.

| Provider | Accepted identity | Credential |
|---|---|---|
| TMDB | Movie or TV detail URL | `TMDB_API_KEY` |
| MusicBrainz | Release URL | None |
| Open Library | Book or edition URL | None |
| Google Books | Volume detail URL, including supported Play Books links | None |

Search-result pages and unsupported paths are rejected rather than guessed. Requests use exact host/path validation, size and time limits, and provider-specific normalization. Extracted fields remain editable and must be reviewed before saving.

Normal browse and detail requests never call these providers; reviewed PostgreSQL data remains the serving source.

## Catalog and provenance rules

- Keep the exact provider name and record ID for every supported source.
- Resolve ambiguous title and year matches manually.
- Treat factual metadata, descriptive writing, artwork, and destination links as separate rights questions.
- Descriptions presented as original editorial writing must be written for the application, not copied or lightly paraphrased from provider blurbs.
- An image URL is not evidence of permission to download, alter, cache, or republish artwork.
- Never substitute search-result images, fan art, watermarked assets, AI-upscaled art, or unidentified reposts.
- Keep destination links title-specific and legal.
- Recheck current provider terms before public launch, monetization, or a materially different ingestion workflow.

The original historical catalog-batch corpus is not in this mirror. Do not restore it here unless every included record and asset reference has received a redistribution review.

## Maintaining the curated mirror

Create future snapshots from a known reviewed source commit using an inclusion allowlist. Do not merge the operational repository or copy its `.git` directory.

Before publishing an update:

1. include only source needed to understand and run the representative system;
2. preserve the full schema and ordered migrations;
3. keep the seed fictional and production-guarded;
4. review environment examples for real hosts, contacts, IDs, and credentials;
5. exclude catalog batches, data exports, database dumps, uploads, backups, logs, and generated build or coverage output;
6. exclude private deployment, recovery, incident, and operator material;
7. run typechecks, tests, builds, dependency audits, the repository scan, and an independent history-aware secret scan;
8. inspect the final tracked-file list and Git history; and
9. keep the license and content-boundary statement accurate.

The intended result is a small, single-purpose portfolio repository, not a delayed public replica of production operations.
