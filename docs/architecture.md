# Architecture

This document explains the stable design of LESOLA and where representative responsibilities live in the curated portfolio mirror. Source code and the Prisma schema remain authoritative.

## System overview

```mermaid
flowchart LR
  Browser[React client] --> Renderer[Public renderer]
  Browser --> API[Express API]
  Renderer --> API
  API --> DB[(PostgreSQL)]
  API --> Uploads[(Configured upload storage)]
  Curator[Explicit extraction] --> Providers[Metadata providers]
  Providers --> Curator
  Curator --> API
```

The browser uses the same API for public and authenticated behavior. Serverless functions render substantive HTML for public routes and the Vite client hydrates the interface. The API owns validation, authorization, visibility, and transactions; hiding a frontend control is never considered security.

Provider calls are kept outside normal catalog reads. Explicit extraction produces an editable draft, while public pages read only reviewed PostgreSQL records.

## Repository map

```text
lesola-demo/
├── backend/
│   ├── prisma/              schema, migrations, synthetic seed
│   ├── scripts/             disposable test-database helper
│   └── src/
│       ├── config/          environment, database, rate limits
│       ├── middleware/      authentication, audit, errors, observability
│       ├── modules/         domain routes and services
│       └── workers/         durable outbox processing
├── frontend/
│   ├── api/                 public rendering, sitemap, robots
│   ├── e2e/                 browser journeys with deterministic API fixtures
│   ├── public/              code-owned static and synthetic demo assets
│   └── src/
│       ├── api/             typed browser API client
│       ├── components/      reusable controls and media display
│       ├── features/        domain pages and application behavior
│       ├── styles/          responsive overrides
│       ├── types/           client domain shapes
│       └── utils/           routing, media, analytics, rich content
├── docs/                    architecture and public-safe operations guides
├── scripts/                 repository-wide checks
└── .github/workflows/       CI quality gate
```

The mirror uses an allowlisted snapshot rather than copied repository history. Production data, uploads, environment files, catalog batches, bulk ingestion tooling, and private deployment material are outside this boundary.

## Frontend boundaries

| Path | Responsibility |
|---|---|
| `frontend/src/App.tsx` | Thin entry into the application feature |
| `features/application/Application.tsx` | Shared session/catalog state and route composition |
| `features/application/navigation.ts` | Route parsing, paths, and one-time-token helpers |
| `features/application/seo.ts` | Canonical URLs, route metadata, and structured-data helpers |
| `features/browse/BrowsePage.tsx` | Catalog landing page, filters, and pagination |
| `features/discover/*` | Discover landing, editorial articles, collection index, and collection articles |
| `features/community/*` | Groups, discussions, reports, and forum rows |
| `features/profile/*` | Member profile, public profiles/lists, and profile data hooks |
| `features/auth/*` / `features/settings/*` | Authentication flows and account settings |
| `features/admin/*` | Catalog, editorial, community, review, and people managers |
| `features/media/MediaDetail.tsx` | Details, ratings, reviews, lists, and correction controls |
| `features/media/MediaSubmissionPanel.tsx` | Member submission and provider-link extraction |
| `features/media/MediaItemEditor.tsx` | Prefilled, reviewed community item edits |
| `features/media/ImageCropDialog.tsx` | Reusable image-crop interface |
| `features/notifications/NotificationsPage.tsx` | Notification list and navigation behavior |
| `components/media-display.tsx` | Catalog cards, galleries, and type-specific display |
| `components/ui.tsx` | Shared fields, dialogs, and primitives |

`Application.tsx` is limited to cross-route orchestration. Page rendering and domain behavior belong under `features/<domain>`; long page-specific data flows should use a colocated hook or service.

## Backend boundaries

`backend/src/routes/index.ts` mounts API families and `backend/src/modules` separates their domain behavior.

| Module | Responsibility |
|---|---|
| `auth` | Registration, login, verification, password reset, session security |
| `media` | Public catalog/details, recommendations, submissions, and edit proposals |
| `catalog` | Shared draft validation, normalization, and field-level diffs |
| `admin` | Catalog, proposal review, editorial, users, and moderation |
| `bookmarks` | Progress and marked media |
| `ratings` | Ratings, reviews, and likes |
| `lists` | User-created media lists |
| `discover` / `news` | Discovery aggregation, collection articles, editorial content |
| `forum` | Groups, follows, threads, replies, and moderation |
| `notifications` | Notification reads, preferences, and outbox delivery |
| `people` | Creator, cast, and crew records |
| `reports` | Moderation and catalog-correction reports |
| `users` | Profiles, interests, export, and deletion |
| `seo` | Database-backed public sitemap |
| `analytics` | Privacy-limited aggregate product events |

## Catalog data flows

### Provider-assisted creation

1. A signed-in member or administrator submits a supported provider URL.
2. The backend validates the exact host, path, and identifier and applies request limits and timeouts.
3. Provider metadata is normalized into the shared catalog-draft contract.
4. The client displays an editable draft for human review.
5. Member-created items are stored as pending; an administrator decides whether to publish them.

Supported interactive sources are TMDB movie/TV, MusicBrainz release, Open Library book/edition, and Google Books volume URLs.

### Existing-item editing

1. A signed-in member opens a prefilled editor from a media detail page.
2. The API validates and normalizes the editable top-level fields.
3. Only values different from the current item are stored in `MediaEditProposal.proposedData`.
4. A repeat submission from the same member for the same item updates the pending proposal instead of adding queue noise.
5. An administrator approves or rejects the proposal; approval applies the validated diff in a transaction.

Nested credits, chapters, tracks, galleries, seasons, episodes, and duplicate reports remain in contextual issue-report or administrator workflows.

### Collection-as-article

A published collection carries ordered `CollectionItem` rows. Each row connects a media item with a curator note.

- The collection route renders the media items as a horizontal carousel.
- The same ordered rows render as article sections, where the curator note becomes the paragraph following its item.
- Item covers and titles link to stable media detail routes.
- Discover combines published news and collections in the latest-article carousel; a collection uses its first item's cover.

The API returns this shape once, so carousel and article modes cannot silently drift apart.

### Visibility boundary

`MediaItem.pending` is the catalog publication flag. Public catalog, detail, Discover, people, collections, lists, and SEO queries must exclude pending records. Provider fields, old batch labels, or client-side visibility do not replace that invariant.

## Authorization

The backend defines named capabilities in `backend/src/auth/capabilities.ts` and rechecks the current database role and verification state. Successful privileged mutations are recorded in the append-only audit log without copying request bodies, credentials, or rich content.

| Action | Guest | Member | Moderator | Admin |
|---|---:|---:|---:|---:|
| Read approved catalog, editorial, and community content | Yes | Yes | Yes | Yes |
| Manage own progress, ratings, reviews, lists, and profile | No | Yes | Yes | Yes |
| Submit media and reviewed edits; write community content | No | Yes | Yes | Yes |
| Review reports and manage people | No | No | Yes | Yes |
| Manage catalog and edit proposals | No | No | No | Yes |
| Manage editorial, groups, users, roles, and audit history | No | No | No | Yes |

Every new protected route should include a positive integration test and at least one rejected role or ownership case.

## Reliability and consistency

- Multi-row catalog edits, rating/review writes, reply/notification writes, and enrichment entries use database transactions.
- Article publication writes a durable outbox event; retryable notification fan-out uses atomic claims and deduplication.
- Supported provider records use stable source-provider/source-ID identities to reduce duplicate imports.
- High-growth reads use cursor pagination and targeted indexes; media summaries and facets stay in PostgreSQL.
- The API exposes liveness, database-and-storage readiness, Prometheus metrics, structured request logs, and graceful shutdown.

## Public rendering and SEO

`frontend/api/render.mjs` supplies crawlable HTML, canonical/social metadata, structured data, internal links, and real `404`/`503` responses for public routes. The React client then hydrates the page.

`/sitemap.xml` proxies the database-backed API sitemap. It includes approved media, published articles, public lists, and static catalog routes. Account, administration, legal, community, and profile routes receive response-level `noindex` controls. Preview hosts disallow crawling.

## Design tradeoffs

- Vite plus a small renderer avoids a framework migration while organic-search needs remain modest.
- Review-before-publish protects a community catalog from accidental or malicious direct writes.
- PostgreSQL is the canonical store; imported metadata is never treated as a backup or unquestioned truth.
- Persistent local uploads suit one API instance. Object storage and shared rate limiting are prerequisites for horizontal scaling.
- JWT session versions provide simple revocation, while HTTP-only refresh sessions would offer stronger browser-token isolation.
- The portfolio mirror favors a reviewable snapshot over operational completeness: bulk ingestion and private recovery systems are intentionally represented by documentation boundaries, not published artifacts.
