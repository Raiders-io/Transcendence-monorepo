# Configuration and Operations

This page covers environment variables, Docker, the Makefile and `start.sh`, metrics, package scripts and
a short runbook. Variable **names** are documented here. Secret values are never reproduced, and they
are not stored in this repository (see [`.env`](#env-file-and-secrets)).

---

## Environment variables

The validated schema is in [`start/env.ts:14-52`](../start/env.ts). Eighteen variables are used by the
service. Sixteen are declared in the schema. Two are read outside the schema and are flagged in the
drift section below.

### Declared in `start/env.ts`

| Variable             | Type                                    | Secret  | Used by                                                                   | Source                               |
| -------------------- | --------------------------------------- | ------- | ------------------------------------------------------------------------- | ------------------------------------ |
| `NODE_ENV`           | `development` \| `production` \| `test` | No      | AdonisJS runtime                                                          | [`start/env.ts:16`](../start/env.ts) |
| `PORT`               | number                                  | No      | HTTP server                                                               | [`start/env.ts:17`](../start/env.ts) |
| `HOST`               | host                                    | No      | HTTP server                                                               | [`start/env.ts:18`](../start/env.ts) |
| `LOG_LEVEL`          | string                                  | No      | Logger                                                                    | [`start/env.ts:19`](../start/env.ts) |
| `APP_KEY`            | secret                                  | **Yes** | Encryption and signing                                                    | [`start/env.ts:22`](../start/env.ts) |
| `APP_URL`            | URL                                     | No      | Application base URL                                                      | [`start/env.ts:23`](../start/env.ts) |
| `SESSION_DRIVER`     | `cookie` \| `memory` \| `database`      | No      | Session store                                                             | [`start/env.ts:26`](../start/env.ts) |
| `DB_HOST`            | string                                  | No      | Database connection                                                       | [`start/env.ts:29`](../start/env.ts) |
| `DB_PORT`            | number                                  | No      | Database connection                                                       | [`start/env.ts:30`](../start/env.ts) |
| `DB_USER`            | string                                  | No      | Database connection                                                       | [`start/env.ts:31`](../start/env.ts) |
| `DB_PASSWORD`        | secret                                  | **Yes** | Database connection                                                       | [`start/env.ts:32`](../start/env.ts) |
| `DB_DATABASE`        | string                                  | No      | Database connection                                                       | [`start/env.ts:33`](../start/env.ts) |
| `AUTH_SERVICE_URL`   | URL                                     | No      | Token verification ([`integrations.md`](integrations.md#auth-service))    | [`start/env.ts:36`](../start/env.ts) |
| `LESSON_SERVICE_URL` | URL                                     | No      | Lesson verification ([`integrations.md`](integrations.md#lesson-service)) | [`start/env.ts:37`](../start/env.ts) |
| `DRIVE_DISK`         | `fs`                                    | No      | Asset storage disk ([`config/drive.ts:6`](../config/drive.ts))            | [`start/env.ts:44`](../start/env.ts) |
| `LIMITER_STORE`      | `database` \| `memory`                  | No      | Rate-limit store ([`config/limiter.ts`](../config/limiter.ts))            | [`start/env.ts:51`](../start/env.ts) |

### Read outside the schema

These are read at runtime (or present in `.env`) but **not declared** in `start/env.ts`, so the schema does not validate them.

| Variable        | Read by                                                  | Default              | Source                                                            |
| --------------- | -------------------------------------------------------- | -------------------- | ----------------------------------------------------------------- |
| `DB_CONNECTION` | Not read. The connection is hard-coded to `pg`.          | —                    | [`config/database.ts:9`](../config/database.ts)                   |
| `REDIS_URL`     | Broker setup (`BrokerProvider.start`), via `process.env` | `redis://redis:6379` | [`providers/broker_provider.ts`](../providers/broker_provider.ts) |

### Present in `.env.example` and `start.sh` only

| Variable      | Where                          | Note                                               | Source                                                           |
| ------------- | ------------------------------ | -------------------------------------------------- | ---------------------------------------------------------------- |
| `TZ`          | `.env.example`, `start.sh`     | Not in the schema. Set by the process environment. | [`.env.example:2`](../.env.example), [`start.sh:4`](../start.sh) |
| `CORS_ORIGIN` | `.env.example` (commented out) | Not read anywhere in this repository.              | [`.env.example:28`](../.env.example)                             |

### `.env.example` and generated `.env`

[`.env.example`](../.env.example) lists the variables by group, with placeholder values. It is stale:
it does not include `LESSON_SERVICE_URL`, `REDIS_URL` or `DB_CONNECTION`.

`start.sh` writes the `.env` file the service actually uses ([`start.sh:34-55`](../start.sh)). It sets
`DB_CONNECTION=pg`, `LESSON_SERVICE_URL=http://lesson-api:3333`, `LIMITER_STORE=memory`,
`DRIVE_DISK=fs`, and `AUTH_SERVICE_URL=http://auth-api:3333`. It does not write `REDIS_URL`.

Variable names as they exist in `start.sh`'s generated file (values omitted):

```env
TZ=
PORT=
HOST=
NODE_ENV=
LOG_LEVEL=
APP_KEY=
APP_URL=
SESSION_DRIVER=
DB_CONNECTION=
DB_HOST=
DB_PORT=
DB_USER=
DB_PASSWORD=
DB_DATABASE=
LESSON_SERVICE_URL=
AUTH_SERVICE_URL=
LIMITER_STORE=
DRIVE_DISK=
```

### `.env` file and secrets

- `.env` is listed in [`.gitignore:12`](../.gitignore) and is **not tracked** by git. Git reports it as untracked
  (`git ls-files --error-unmatch .env` fails). Earlier planning notes said it was tracked. That was wrong.
- The local `.env` on disk holds live values for `APP_KEY` and `DB_PASSWORD`. Those values are not reproduced in
  these docs. Treat the file as a credential store and keep it out of version control.
- `APP_KEY` and `DB_PASSWORD` are declared with `Env.schema.secret()` ([`start/env.ts:22`](../start/env.ts),
  [`start/env.ts:32`](../start/env.ts)), so the schema does not print them.

---

## Docker

Compose file: [`docker-compose.yml`](../docker-compose.yml). Two services run on the stack.

### Services

| Service    | Image / build                                | Container  | Ports                         | Networks                                            | Volumes                                      | Source                                              |
| ---------- | -------------------------------------------- | ---------- | ----------------------------- | --------------------------------------------------- | -------------------------------------------- | --------------------------------------------------- |
| `user-api` | Built from `Dockerfile`, target `production` | `user-api` | `3333:3333`                   | `api-network`, `monitoring-network`, `user-backend` | `user-storage:/app/storage`                  | [`docker-compose.yml:2-36`](../docker-compose.yml)  |
| `postgres` | `postgres:18.4-alpine3.23`                   | `user-db`  | Not published (commented out) | `user-backend`                                      | `user-db-data:/var/lib/postgresql/18/docker` | [`docker-compose.yml:38-56`](../docker-compose.yml) |

`user-api` waits for `postgres` to pass its health check (`pg_isready`) before starting
([`docker-compose.yml:25-27`](../docker-compose.yml), [`docker-compose.yml:51-55`](../docker-compose.yml)).

### Networks

| Network              | Type                                                                        | Source                                              |
| -------------------- | --------------------------------------------------------------------------- | --------------------------------------------------- |
| `user-backend`       | Bridge, `internal: true` (no external access). Database traffic stays here. | [`docker-compose.yml:58-61`](../docker-compose.yml) |
| `api-network`        | External, must exist before `up`                                            | [`docker-compose.yml:62-63`](../docker-compose.yml) |
| `monitoring-network` | External, must exist before `up`                                            | [`docker-compose.yml:64-65`](../docker-compose.yml) |

### Volumes

| Volume         | Mounted at                               | Source                                                                                             |
| -------------- | ---------------------------------------- | -------------------------------------------------------------------------------------------------- |
| `user-db-data` | PostgreSQL data directory                | [`docker-compose.yml:50`](../docker-compose.yml), [`docker-compose.yml:68`](../docker-compose.yml) |
| `user-storage` | `/app/storage` (avatars and backgrounds) | [`docker-compose.yml:35`](../docker-compose.yml), [`docker-compose.yml:69`](../docker-compose.yml) |

### Environment passed into the `user-api` container

The container gets the variables listed explicitly in [`docker-compose.yml:9-23`](../docker-compose.yml). Values are
interpolated from the host's `.env` for Compose. The `.env` file itself is **not** passed in (there is no `env_file`),
so only the listed names reach the container. Required names use `${VAR:?}` and fail fast if missing.

Not passed: `REDIS_URL`, `DB_CONNECTION`, `TZ`. See [Drift and notes](#drift-and-notes).

### Dockerfile

Source: [`Dockerfile`](../Dockerfile).

| Stage        | Base                      | Purpose                                                |
| ------------ | ------------------------- | ------------------------------------------------------ |
| `base`       | `node:24.16.0-alpine3.24` | Common base                                            |
| `deps`       | `base`                    | Install dependencies                                   |
| `dev`        | `deps`                    | Development server, `CMD ["npm", "run", "dev"]`        |
| `build`      | `deps`                    | Creates the storage folders, runs the AdonisJS build   |
| `production` | `dhi.io/node:24-alpine`   | Runtime image, `ENTRYPOINT ["node", "entrypoint.mjs"]` |

The compose file selects the `production` target ([`docker-compose.yml:5`](../docker-compose.yml)).

**Storage permissions.** The `build` stage pre-creates `/app/storage/avatars` and
`/app/storage/backgrounds`, and the `production` stage copies `storage` with `--chown=node:node`. The
`user-storage` named volume is mounted on `/app/storage` and inherits this ownership **on first creation**, so
the non-root runtime user can create files (avatars and backgrounds) without a `mkdir` permission error.
A volume created before this fix keeps its old ownership: see the [runbook](#runbook).

### Entrypoint

[`entrypoint.mjs`](../entrypoint.mjs) runs on every container start:

1. Runs `ace migration:run --force` synchronously and inherits stdio ([`entrypoint.mjs:7-9`](../entrypoint.mjs)).
2. If migrations fail, exits with the same status and does **not** start the server ([`entrypoint.mjs:11-14`](../entrypoint.mjs)).
3. Spawns `bin/server.js` as a child process ([`entrypoint.mjs:20`](../entrypoint.mjs)).
4. Forwards `SIGINT` and `SIGTERM` to the server so it can shut down cleanly ([`entrypoint.mjs:32-34`](../entrypoint.mjs)).

---

## Makefile

Source: [`Makefile`](../Makefile). Variables: `COMPOSE_FILE=./docker-compose.yml`, `IMAGE=user-api:local`,
`SCRIPT=./start.sh` ([`Makefile:2-5`](../Makefile)).

| Target      | Depends on       | What it does                                                                          | Line                            |
| ----------- | ---------------- | ------------------------------------------------------------------------------------- | ------------------------------- |
| `all`       | `run`            | Default target                                                                        | [`Makefile:11`](../Makefile)    |
| `build`     | `env`            | `docker compose build`                                                                | [`Makefile:13-15`](../Makefile) |
| `network`   | —                | Creates `api-network` and `monitoring-network` with `--internal` if they do not exist | [`Makefile:17-20`](../Makefile) |
| `env`       | —                | `start.sh -i --env-only` (non-interactive `.env`, no regeneration if it exists)       | [`Makefile:22-24`](../Makefile) |
| `env-force` | —                | `start.sh -i -f --env-only` (overwrite `.env`)                                        | [`Makefile:26-28`](../Makefile) |
| `up`        | `network`, `env` | `docker compose up -d --remove-orphans`                                               | [`Makefile:30-32`](../Makefile) |
| `run`       | `up`             | Alias for `up`                                                                        | [`Makefile:34`](../Makefile)    |
| `down`      | —                | `docker compose down --remove-orphans`                                                | [`Makefile:36-38`](../Makefile) |
| `down-v`    | —                | `docker compose down -v --remove-orphans` (also removes volumes)                      | [`Makefile:40-42`](../Makefile) |
| `clean`     | `down`           | Removes the `user-api:local` image                                                    | [`Makefile:44-46`](../Makefile) |
| `clean-all` | `down-v`         | Removes volumes and the image                                                         | [`Makefile:48-50`](../Makefile) |
| `clean-i`   | —                | Removes the image only                                                                | [`Makefile:52-54`](../Makefile) |
| `list`      | —                | Shows project images and containers                                                   | [`Makefile:56-60`](../Makefile) |

`.PHONY` lists a `stop` target that does not exist ([`Makefile:62`](../Makefile)). Running `make stop` fails
with "No rule to make target".

---

## `start.sh`

Source: [`start.sh`](../start.sh). It writes `.env`, then starts the stack unless `--env-only` is set.

| Flag | Long form           | Effect                                            | Line                                                                                            |
| ---- | ------------------- | ------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| `-i` | `--non-interactive` | Use defaults, no prompts                          | [`start.sh:113`](../start.sh), [`start.sh:122`](../start.sh)                                    |
| `-f` | `--force`           | Regenerate `.env` even if it exists               | [`start.sh:114`](../start.sh), [`start.sh:123`](../start.sh)                                    |
| —    | `--env-only`        | Write `.env` and exit without `docker compose up` | [`start.sh:115`](../start.sh), [`start.sh:147-148`](../start.sh)                                |
| `-h` | `--help`            | Print usage and exit                              | [`start.sh:116`](../start.sh), [`start.sh:124`](../start.sh), [`start.sh:136-143`](../start.sh) |

Any other flag prints `Unknown flag` or `Unknown parameter passed` and exits with status 1
([`start.sh:125`](../start.sh), [`start.sh:129`](../start.sh)).

When `.env` already exists and `-i` is set, the script keeps it. Without `-i`, it asks whether to regenerate
([`start.sh:88-106`](../start.sh)).

When `--env-only` is not set, the script runs `docker compose up -d --build --remove-orphans`
([`start.sh:148`](../start.sh)). The Makefile's `up` target does not pass `--build`. Commit `d38704d` ("fix: remove --build on up")
removed it from the Makefile path. The `start.sh` path still builds.

---

## Prometheus metrics

Source: [`config/prometheus.ts`](../config/prometheus.ts).

| Setting       | Value                                                                                               | Source                                               |
| ------------- | --------------------------------------------------------------------------------------------------- | ---------------------------------------------------- |
| Endpoint      | `private/profile/metrics` (route name `prometheus.metrics`)                                         | [`config/prometheus.ts:11`](../config/prometheus.ts) |
| Metric prefix | `profileApi_`                                                                                       | [`config/prometheus.ts:17`](../config/prometheus.ts) |
| IP allow-list | Empty. Every client can reach the endpoint.                                                         | [`config/prometheus.ts:24`](../config/prometheus.ts) |
| Collectors    | `httpCollector`, `mailCollector`, `lucidCollector`, `systemCollector` (`@julr/adonisjs-prometheus`) | [`config/prometheus.ts`](../config/prometheus.ts)    |

The `monitoring-network` is attached to `user-api` so a scraper on that network can reach the endpoint.

---

## Package scripts

Source: [`package.json:11-22`](../package.json).

| Script            | Command                          | Purpose                            |
| ----------------- | -------------------------------- | ---------------------------------- |
| `start`           | `node bin/server.js`             | Start the built server             |
| `prod`            | `node bin/server.js`             | Same as `start`                    |
| `migration`       | `node ace migration:run`         | Run pending migrations             |
| `migration-force` | `node ace migration:run --force` | Run migrations in production mode  |
| `build`           | `node ace build`                 | Compile to `build/`                |
| `dev`             | `node ace serve --hmr`           | Development server with hot reload |
| `test`            | `node ace test`                  | Test runner                        |
| `lint`            | `eslint .`                       | Lint                               |
| `format`          | `prettier --write .`             | Format                             |
| `typecheck`       | `tsc --noEmit`                   | Type check                         |

---

## Quick start

```bash
# 1. Write .env with defaults (no prompts) and bring up user-api and postgres.
#    Creates api-network and monitoring-network if they do not exist.
make up

# 2. Check status and logs.
make list
docker compose -f docker-compose.yml logs -f user-api

# 3. Stop the stack, keeping data.
make down
```

`make up` runs `start.sh -i --env-only` first, then `docker compose up -d`. Use `./start.sh` (interactive) to
choose custom values.

---

## Runbook

| Symptom                                                                                   | Likely cause                                                                                                                                    | What to do                                                                                                                  |
| ----------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| `user-api` exits right after start                                                        | `ace migration:run --force` failed, so the server never started ([`entrypoint.mjs:11-14`](../entrypoint.mjs))                                   | Read the migration error in `docker compose logs user-api`. Check the `DB_*` values in `.env`.                              |
| Database connection refused or auth failure                                               | `DB_*` values in `.env` do not match the `postgres` container. PostgreSQL reads `POSTGRES_PASSWORD` only when the data volume is first created. | Run `make down-v` to discard the volume (this deletes data), then `make up`. Or restore the original password in `.env`.    |
| `postgres` never becomes healthy                                                          | Health check failing                                                                                                                            | `docker compose logs postgres`. Check `DB_USER` and `DB_DATABASE`.                                                          |
| Every `/me` request returns `401 Invalid token`                                           | Auth Service unreachable or returns an unexpected body ([`integrations.md`](integrations.md#auth-service))                                      | Check `AUTH_SERVICE_URL` and that the Auth Service is on a shared network.                                                  |
| Lesson subscribe or unsubscribe returns `503`                                             | `LESSON_SERVICE_URL` misconfigured or the Lesson Service is down ([`integrations.md`](integrations.md#lesson-service))                          | Check `LESSON_SERVICE_URL` in `.env` and confirm the Lesson Service is reachable on its network.                            |
| Events not arriving or not published                                                      | Redis unreachable. The publisher retries 5 times and then drops the event.                                                                      | Check `REDIS_URL` and the Redis container. See [`events.md`](events.md#failure-handling).                                   |
| Avatar or background upload fails (`E_ASSET_UPLOAD_FAILED`) or returns a permission error | A `user-storage` volume created before the ownership fix keeps its old owner                                                                    | Recreate the volume (`make down-v`, this deletes data) or `chown` it to the `node` user.                                    |
| Avatar or background returns `404` after an update                                        | Save failed after the old file was removed ([`api.md`](api.md#drift-and-notes))                                                                 | Re-upload the asset.                                                                                                        |
| Need to regenerate `.env`                                                                 | Values changed or the file is corrupted                                                                                                         | `make env-force` writes a new `.env`. Then run `make up`. Note that existing database volumes keep their original password. |

---

## Drift and notes

- **`DB_CONNECTION` is unused.** It appears in `.env`, `.env.example` and `start.sh`, but `config/database.ts:9`
  hard-codes `pg`. Not declared in `start/env.ts`.
- **`REDIS_URL` is not declared in `start/env.ts`.** The schema does not validate it.
- **`REDIS_URL` is not passed into the container.** `docker-compose.yml:9-23` lists the variables explicitly
  and has no `env_file`. Inside the container, `REDIS_URL` falls back to `redis://redis:6379`. The compose
  file does not define a `redis` service, so the broker only works if the surrounding stack provides one.
- **`.env.example` is stale.** It lacks `LESSON_SERVICE_URL`, `REDIS_URL` and `DB_CONNECTION`. It also includes `TZ` and a
  commented `CORS_ORIGIN`, which nothing in this repository reads. `start.sh` generates a different set of defaults
  ([`start.sh:34-55`](../start.sh)).
- **`start.sh` defaults differ from `.env.example`.** `start.sh` sets `LESSON_SERVICE_URL=http://lesson-api:3333`
  and `LIMITER_STORE=memory`. The example file does not set them.
- **`.env` is gitignored and not tracked** ([`.gitignore:12`](../.gitignore)). The local copy holds live secrets. Earlier
  planning notes said it was tracked. That was wrong.
- **Makefile `stop` target missing.** `.PHONY` lists it, but no rule exists ([`Makefile:62`](../Makefile)).
- **Makefile `network` vs compose.** The Makefile creates `api-network` and `monitoring-network` with `--internal`.
  Compose declares both as `external: true`, so they must exist before `up`.
- **Postgres port.** The host port is commented out with a `TODO` ([`docker-compose.yml:45-46`](../docker-compose.yml)).
  The database is reachable only on `user-backend`.
- **Dev target not wired.** The Dockerfile defines a `dev` stage, but the compose
  file builds only `production` ([`docker-compose.yml:5`](../docker-compose.yml)).
