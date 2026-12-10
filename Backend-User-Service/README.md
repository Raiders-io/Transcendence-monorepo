# User Service

## Context

_This project has been created as part of the 42 curriculum by vdurand._

## Introduction

_A microservice for the 42 ft_transcendence platform that owns user profiles, avatars and banners,
friendships, and per-user lesson progress._

The **User Service** is an [AdonisJS 7](https://adonisjs.com/) microservice (Node 24, TypeScript,
ESM) backed by PostgreSQL. It is the source of truth for public and private profile data. It does
**not** issue or store credentials: identity comes from the **Auth Service**, and the lesson catalog
comes from the **Lesson Service**.

Other services provide cross-cutting concerns:

- **Auth Service** verifies bearer tokens and publishes `auth.user.created` / `auth.user.deleted`.
- **Lesson Service** confirms that a lesson exists before a user subscribes to it, and publishes
  `lesson.lesson.deleted`, which purges the local progress for that lesson.
- **Exam Service** publishes `exam.paper.submitted`, which completes the linked lesson and, on first
  completion, updates the user's streak (ignored for exams without a linked lesson or authored by the student).
- **Redis** carries the broker streams in both directions.
- **Prometheus** scrapes this service's metrics endpoint.

## What this service does

- Serves the current user's profile (`GET /me`, `PATCH /me`), including avatar and background upload.
- Serves public profiles by username or UUID, and sortable user search by username prefix.
- Manages friendships: send, accept, decline, cancel, unfriend, and list.
- Tracks lesson progress and daily streaks per user: subscribe, unsubscribe, ongoing and completed lists.
- Publishes `user.data.updated` and `user.username.updated` events to the `user.events` stream.
- Consumes `auth.user.created`, `auth.user.deleted`, `lesson.started`, `lesson.lesson.deleted` and
  `exam.paper.submitted` to create, delete and update local data.
- Applies rate limiting to search and exposes Prometheus metrics.

## Documentation map

| Document                                    | What it covers                                                               |
| ------------------------------------------- | ---------------------------------------------------------------------------- |
| [`database.md`](docs/database.md)           | Mermaid ER diagram and field dictionary for every table.                     |
| [`api.md`](docs/api.md)                     | REST API reference: routes, request and response shapes, auth rules, errors. |
| [`events.md`](docs/events.md)               | Event catalog and Redis broker stream contract.                              |
| [`integrations.md`](docs/integrations.md)   | External service contracts (Auth, Lesson, Redis, filesystem assets).         |
| [`configuration.md`](docs/configuration.md) | Environment variables, Docker setup, Makefile, `start.sh`, runbook.          |

## Project structure

```
Backend-User-Service/
├── app/
│   ├── constants/            # Event names, friendship status, asset and user limits
│   ├── controllers/          # HTTP request handlers (users, friends, lessons)
│   ├── exceptions/           # Domain exceptions and the global error handler
│   ├── middleware/           # Bearer token and lesson verification
│   ├── models/               # Lucid ORM models
│   ├── services/             # Domain operations and external calls (incl. streaks)
│   └── validators/           # VineJS request validators
├── config/                   # Framework configuration (database, drive, limiter, prometheus, ...)
├── database/
│   ├── migrations/           # Schema source of truth
│   ├── schema.ts             # Auto-generated Lucid schema
│   └── schema_rules.ts
├── providers/
│   ├── api_provider.ts       # API setup
│   └── broker_provider.ts    # Redis broker lifecycle, consumers
├── start/
│   ├── env.ts                # Environment variable schema
│   ├── kernel.ts             # Middleware registration
│   ├── limiter.ts            # Rate limiter definitions
│   ├── routes.ts             # Route definitions
│   └── validator.ts
├── docs/                     # This documentation
├── Dockerfile                # Multi-stage image (dev, build, production)
├── docker-compose.yml        # user-api and postgres
├── entrypoint.mjs            # Runs migrations, then starts the server
├── Makefile                  # Stack lifecycle targets
└── start.sh                  # Writes .env and starts the stack
```

## Architecture

```
          Browser / Gateway
                 │  Bearer token
                 ▼
 ┌──────────────────────────────────────┐
 │           User Service               │
 │   /api/v1/profile  (AdonisJS 7)      │
 │                                      │
 │   controllers → services → Lucid     │
 └──┬─────────┬──────────┬──────────┬───┘
    │         │          │          │
    │ verify  │ exists   │ streams  │ files
    ▼         ▼          ▼          ▼
 Auth      Lesson     Redis      Local disk
 Service   Service    broker     (storage/)
                        ▲  │
          auth.events ──┘  │── user.events
          lesson.events ───┤
          exam.events ─────┘

 PostgreSQL 18 ◄── Lucid ── users, friendships,
                           lesson_completeds,
                           lesson_ongoings, rate_limits
```

The HTTP path reads from PostgreSQL and calls the Auth Service (every `/me` route) and the Lesson
Service (subscribe and unsubscribe). Asynchronous work goes through Redis: the service publishes to
`user.events` and consumes from three streams owned by other services. Avatars and backgrounds are
written to the local filesystem through `@adonisjs/drive`.

## Drift notes

The configuration in this repository does not match the code in several places. These are
documented in each reference page rather than fixed here. The most important:

- **`REDIS_URL` is not declared** in [`start/env.ts`](start/env.ts) and is not passed into the
  `user-api` container (it falls back to `redis://redis:6379`).
  See [`configuration.md`](docs/configuration.md#drift-and-notes).
- **`.env.example` is stale.** It omits `LESSON_SERVICE_URL`, `REDIS_URL` and `DB_CONNECTION`.
- **`lesson.started` payload mismatch.** The consumer expects `userId` and `lessonId`. The Lesson Service
  documents a different payload. See [`events.md`](docs/events.md#lessonstarted-stream-lessonevents).
- **Auth Service outages look like invalid tokens.** Clients receive `401`. See
  [`integrations.md`](docs/integrations.md#auth-service).
- **Public Drive route.** `GET /api/v1/profile/assets/*` serves stored files directly.
  See [`api.md`](docs/api.md#package-routes).

## Notes on authorship

These documents were drafted with AI assistance from the source code in this repository. An automated
check confirmed that every `file:line` citation points inside its file, that the documented variable
names and routes exist, and that links resolve. It did not confirm that each sentence is correct.
Treat the source as authoritative if the two ever disagree, and report the disagreement.
