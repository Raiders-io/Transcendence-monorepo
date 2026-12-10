# External Integrations

The User Service talks to four external systems: the **Auth Service** (token verification), the **Lesson
Service** (lesson existence checks), a **Redis broker** (events), and a **filesystem asset store**
(avatars and backgrounds). This page describes the contract with each one and how failures show up to
clients. Event payloads are documented in [`events.md`](events.md).

---

## Auth Service

Every `/me` request is verified against the Auth Service.

### Verification request

```
GET ${AUTH_SERVICE_URL}/api/v1/auth/verify
Authorization: Bearer <token>
```

Source: [`app/services/verify_token_service.ts:5-7`](../app/services/verify_token_service.ts).

`AUTH_SERVICE_URL` is declared in the env schema as a required URL ([`start/env.ts:36`](../start/env.ts)).

### Expected response

```json
{ "data": { "userId": "<uuid>" } }
```

The service reads `body.data.userId` ([`app/services/verify_token_service.ts:9-10`](../app/services/verify_token_service.ts)).
Any other shape causes a `TypeError`, which is caught and turned into `null`.

### Behaviour

`verifyToken` returns the `userId`, or `null` when:

- the response is not OK (any non-2xx status) ([`app/services/verify_token_service.ts:8`](../app/services/verify_token_service.ts)),
- the body cannot be parsed or lacks `data.userId`, or
- `fetch` throws, for example on a network error ([`app/services/verify_token_service.ts:11-13`](../app/services/verify_token_service.ts)).

The request has **no timeout**. A slow Auth Service holds the request open until the runtime gives up.

The middleware maps `null` to a `401` ([`app/middleware/verify_token_middleware.ts:12-26`](../app/middleware/verify_token_middleware.ts)):

| Case                                                     | Client response                        |
| -------------------------------------------------------- | -------------------------------------- |
| No `Authorization` header                                | `401` `{ "message": "Missing token" }` |
| Auth Service rejects the token                           | `401` `{ "message": "Invalid token" }` |
| Auth Service unreachable, timeout, or malformed response | `401` `{ "message": "Invalid token" }` |

Because the service never throws, the middleware's own `catch` branch (`"Auth verification failed"`) is
not reached. An Auth Service outage therefore looks to clients like an invalid token.

---

## Lesson Service

Used by the lesson subscribe and unsubscribe routes, to check that a lesson exists and the caller
may access it. It is also an **event producer** for this service: it publishes `lesson.lesson.deleted` on
`lesson.events`, which is consumed to purge local progress (see [`events.md`](events.md)).

### Verification request

```
GET ${LESSON_SERVICE_URL}/api/v1/lessons/byId/:lessonId
Accept: application/json
Authorization: <forwarded from the incoming request>
```

Source: [`app/middleware/verify_lesson_middleware.ts`](../app/middleware/verify_lesson_middleware.ts).

The `Authorization` header from the incoming request is forwarded as-is. The `lessonId` is URL-encoded.
The request is aborted after **5 seconds**.

On success the response body is stored on `ctx.lesson` and the request continues.
The `subscribe` handler reads `ctx.lesson.authorId` and rejects self-subscriptions with `403`
(`LessonsController.subscribe`).

Applied to `POST /me/lessons/:lessonId/subscribe` and `DELETE /me/lessons/:lessonId/unsubscribe`
([`start/routes.ts`](../start/routes.ts)).

### Status mapping

| Lesson Service result    | This service responds                                         |
| ------------------------ | ------------------------------------------------------------- |
| Network error or timeout | `503` `{ "message": "Lessons service unavailable" }`          |
| `404`                    | `404` `{ "message": "Lesson <id> not found" }`                |
| `401`                    | `401` `{ "message": "Not authorized to access this lesson" }` |
| `403`                    | `403` `{ "message": "Not authorized to access this lesson" }` |
| Any other non-2xx        | `502` `{ "message": "Unable to validate lesson" }`            |
| 2xx                      | Continues to the handler                                      |

### Configuration

`LESSON_SERVICE_URL` is declared in [`start/env.ts:37`](../start/env.ts) as a required URL, passed into
the `user-api` container in [`docker-compose.yml:21`](../docker-compose.yml), and written by `start.sh`
([`configuration.md`](configuration.md)). It is still omitted from `.env.example`.

---

## Redis broker

Redis is the transport for `@yosone/broker`. The service publishes to one stream and consumes from three.

| Setting         | Value                                                                                                       |
| --------------- | ----------------------------------------------------------------------------------------------------------- |
| URL             | `process.env.REDIS_URL`, default `redis://redis:6379`                                                       |
| Consumer group  | `user-api`                                                                                                  |
| Consumer name   | `user-consumer`                                                                                             |
| Log level       | `LOGLEVEL.INFO`                                                                                             |
| Publish stream  | `user.events` ([`app/constants/events.ts:5`](../app/constants/events.ts))                                   |
| Consume streams | `auth.events`, `lesson.events`, `exam.events`                                                               |
| Consumed types  | `auth.user.created`, `auth.user.deleted`, `lesson.started`, `lesson.lesson.deleted`, `exam.paper.submitted` |

Lifecycle: `Broker.init` in `start()`, consumers registered in `ready()`, `Broker.disconnect()` in
`shutdown()` ([`providers/broker_provider.ts`](../providers/broker_provider.ts)).

**Configuration drift:** `REDIS_URL` is read from `process.env` directly. It is not in `start/env.ts` and
not in `.env.example` or `docker-compose.yml`. The compose file does not start a Redis container, so the
default host `redis` depends on the broker being provided by the surrounding stack.

See [`events.md`](events.md) for payloads and per-event failure handling.

---

## Filesystem asset store (Drive)

Avatars and backgrounds are stored with `@adonisjs/drive` on the `fs` disk.

| Setting      | Value                                       | Source                                        |
| ------------ | ------------------------------------------- | --------------------------------------------- |
| Default disk | `env.get('DRIVE_DISK')`                     | [`config/drive.ts:5-6`](../config/drive.ts)   |
| Driver       | `fs`                                        | [`config/drive.ts:13`](../config/drive.ts)    |
| Location     | `<app>/storage`                             | [`config/drive.ts:14`](../config/drive.ts)    |
| Visibility   | `public`                                    | [`config/drive.ts:17`](../config/drive.ts)    |
| `serveFiles` | `true`, route base `api/v1/profile/assets/` | [`config/drive.ts:15-16`](../config/drive.ts) |

Keys follow the pattern `avatars/<userId>-<timestamp>.webp` and `backgrounds/<userId>-<timestamp>.webp`
(`UserService.uploadAvatar` / `uploadBackground`). Files are written with
`drive.use().put(key, buffer)`. Replaced files are deleted with `drive.use().delete(old)`, best-effort
(`UserService.update`).

The application's own routes `GET /:id/avatar` and `GET /:id/background` stream the images with cache headers
([`app/controllers/users_controller.ts`](../app/controllers/users_controller.ts)).

`serveFiles` is active: `GET /api/v1/profile/assets/*` is registered (`drive.fs.serve`) with
`visibility: 'public'`. Any storage key is therefore directly downloadable, bypassing the controller routes
and their `Cache-Control` headers.

Docker: the `user-storage` volume is mounted on `/app/storage`, and the image pre-creates `avatars` and
`backgrounds` there with `node:node` ownership. See [`configuration.md`](configuration.md#dockerfile).

---

## Failure behaviour summary

| Dependency down or failing                    | Effect on this service                                                                                                                                              | Client sees                                |
| --------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------ |
| Auth Service                                  | Token verification returns `null`                                                                                                                                   | `401` `Invalid token` on every `/me` route |
| Auth Service slow                             | No timeout; request waits                                                                                                                                           | Slow `/me` responses                       |
| Lesson Service unreachable or timed out (5 s) | Subscribe and unsubscribe fail                                                                                                                                      | `503`                                      |
| Lesson Service returns an unexpected status   | Subscribe and unsubscribe fail                                                                                                                                      | `502`                                      |
| Redis unavailable at boot                     | Startup error handling is not in this repository (`Broker.init` and `consume(...).start()` are not wrapped)                                                         | Not applicable to HTTP                     |
| Redis unavailable at publish                  | The event is queued in memory and retried up to 5 times (`@yosone/broker` defaults). After that it is dropped with no handler attached. `PATCH /me` still succeeds. | `PATCH /me` still succeeds                 |
| Drive write fails during upload               | Upload aborted                                                                                                                                                      | `500` `E_ASSET_UPLOAD_FAILED`              |
| Drive file missing for an existing key        | Asset route cannot stream                                                                                                                                           | `404` `E_USER_ASSET_NOT_FOUND`             |

---

## Drift and notes

- **Auth failures are reported as 401.** A network outage at the Auth Service is indistinguishable from an
  invalid token for clients.
- **No timeout on token verification,** unlike the lesson check's 5 s timeout.
- **`REDIS_URL` is undeclared.** It is read directly from `process.env` outside `start/env.ts`. See
  [`configuration.md`](configuration.md).
- **Public Drive route.** The Drive route is registered and public (see above).
