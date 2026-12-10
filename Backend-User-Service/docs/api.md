# REST API Reference

HTTP API of the User Service. All routes are mounted under `/api/v1/profile`
([`start/routes.ts:14-85`](../start/routes.ts)). The paths in the headings below are relative to that
base, so `GET /me` is `GET /api/v1/profile/me`. Two routes registered by packages sit outside this
base or are not in `routes.ts`: see [Package routes](#package-routes).

- **Base URL (local):** `http://localhost:3333/api/v1/profile` (port from `docker-compose.yml`, see
  [`configuration.md`](configuration.md)).
- **Content type:** JSON for requests and responses. `PATCH /me` also accepts `multipart/form-data`
  for the `avatar` and `background` file fields.
- **Authentication:** routes under `/me` require a `Bearer` token from the Auth Service. The token is
  verified by `GET ${AUTH_SERVICE_URL}/api/v1/auth/verify` ([`integrations.md`](integrations.md)).
  Public routes do not require a token.

---

## Route overview

| Method   | Path                                     | Auth                  | Rate limit | Purpose                                           |
| -------- | ---------------------------------------- | --------------------- | ---------- | ------------------------------------------------- |
| `GET`    | `/me`                                    | Bearer                | —          | Current user profile                              |
| `PATCH`  | `/me`                                    | Bearer                | —          | Update current user profile and assets            |
| `GET`    | `/me/lessons/completed`                  | Bearer                | —          | Paginated completed lessons                       |
| `GET`    | `/me/lessons/ongoing`                    | Bearer                | —          | Paginated ongoing lessons                         |
| `GET`    | `/me/lessons/:lessonId`                  | Bearer                | —          | Lesson status for current user                    |
| `POST`   | `/me/lessons/:lessonId/subscribe`        | Bearer + lesson check | —          | Start a lesson                                    |
| `DELETE` | `/me/lessons/:lessonId/unsubscribe`      | Bearer + lesson check | —          | Stop following a lesson                           |
| `GET`    | `/me/friends`                            | Bearer                | —          | List accepted friends                             |
| `GET`    | `/me/friends/requests`                   | Bearer                | —          | Pending requests received                         |
| `GET`    | `/me/friends/requests/sent`              | Bearer                | —          | Pending requests sent                             |
| `POST`   | `/me/friends/requests/:friendId`         | Bearer                | —          | Send a friend request                             |
| `DELETE` | `/me/friends/requests/:friendId`         | Bearer                | —          | Cancel a sent request                             |
| `GET`    | `/me/friends/:friendId`                  | Bearer                | —          | Relationship status with a user                   |
| `DELETE` | `/me/friends/:friendId`                  | Bearer                | —          | Remove an accepted friend                         |
| `PATCH`  | `/me/friends/requests/:askingId/accept`  | Bearer                | —          | Accept a received request                         |
| `PATCH`  | `/me/friends/requests/:askingId/decline` | Bearer                | —          | Decline a received request                        |
| `GET`    | `/search`                                | Public                | 100 / min  | Search/list users by username prefix with sorting |
| `GET`    | `/u/:username`                           | Public                | —          | Public profile by username                        |
| `GET`    | `/:id`                                   | Public                | —          | Public profile by UUID                            |
| `GET`    | `/:id/avatar`                            | Public                | —          | Avatar image (WebP)                               |
| `GET`    | `/:id/background`                        | Public                | —          | Background image (WebP)                           |
| `GET`    | `/username/available`                    | Public                | 100 / min  | Check whether a username is free                  |

Source: [`start/routes.ts:14-85`](../start/routes.ts). The `/me` group is wrapped with
`middleware.auth()`. The `searchThrottle` limiter is attached to `/search` and `/username/available`.

The `:id`, `:friendId`, `:askingId` and `:lessonId` parameters are constrained to UUIDs in the router
(`.where(..., uuid)`).

A commented-out route, `GET /:id/friends`, exists in `start/routes.ts` and is not active.

### Package routes

These routes appear in the generated route registry (`.adonisjs/client/registry`) but are not declared in
`start/routes.ts`. They are registered by the Drive and Prometheus packages.

| Method        | Path                       | Auth                       | Name                 | Purpose                                                                                         |
| ------------- | -------------------------- | -------------------------- | -------------------- | ----------------------------------------------------------------------------------------------- |
| `GET`, `HEAD` | `/api/v1/profile/assets/*` | Public                     | `drive.fs.serve`     | Serves files from the `fs` disk (`serveFiles: true` in [`config/drive.ts`](../config/drive.ts)) |
| `GET`, `HEAD` | `/private/profile/metrics` | None (empty IP allow-list) | `prometheus.metrics` | Prometheus metrics ([`config/prometheus.ts`](../config/prometheus.ts))                          |

The Drive route serves any storage key (for example `avatars/<userId>-<timestamp>.webp`) directly, without
the cache headers set by `GET /:id/avatar`.

---

## Authentication

Routes under `/me` run `verify_token_middleware`
([`app/middleware/verify_token_middleware.ts:12-26`](../app/middleware/verify_token_middleware.ts)):

| Condition                          | Response                                          |
| ---------------------------------- | ------------------------------------------------- |
| No `Authorization` header          | `401` `{ "message": "Missing token" }`            |
| Auth Service rejects the token     | `401` `{ "message": "Invalid token" }`            |
| Auth Service unreachable or throws | `401` `{ "message": "Auth verification failed" }` |

On success the middleware sets `ctx.userId` to the Auth Service user ID. Controllers read it through
`getUserId`, which throws `E_USER_ID_NOT_FOUND` (401) if it is missing
([`app/services/utils_service.ts:8-14`](../app/services/utils_service.ts),
[`app/exceptions/user_id_not_found_exception.ts:3-6`](../app/exceptions/user_id_not_found_exception.ts)).

---

## Me

### `GET /me`

Returns the profile of the authenticated user. If no local row exists yet, one is created with a
temporary username (see [`database.md`](database.md)).

**Response (`200 OK`):** `Me` object.

```json
{
  "id": "2f6c1f2e-7a0b-4c4e-9a7e-1b2c3d4e5f60",
  "username": "user_2f6c1f2e7a0b4c4e",
  "firstname": null,
  "lastname": null,
  "bio": null,
  "currentStreak": 0,
  "longestStreak": 0,
  "lessonsCompletedCount": 0,
  "friendsCount": 0,
  "avatarUpdatedAt": null,
  "backgroundUpdatedAt": null,
  "lastExamDate": null,
  "streakDoneToday": false
}
```

The shape is `PublicUser` plus `lastExamDate` and `streakDoneToday` ([`app/constants/user_constants.ts`](../app/constants/user_constants.ts)).
`currentStreak` is computed dynamically by `StreakService.getCurrentStreak` (returns `0` if more than
one UTC day has passed since `lastExamDate`), and `streakDoneToday` is `true` when a streak-counting
completion happened on the current UTC day (`StreakService.isDoneToday`).

The streak only advances on the **first completion** of a lesson-linked exam by a user who is not the
lesson's author. Retaking a completed lesson, exams without a linked lesson, and an author's own exams do
not change it (see [`events.md`](events.md), `exam.paper.submitted`).

Handler: `UsersController.showMe` in [`app/controllers/users_controller.ts`](../app/controllers/users_controller.ts) →
`UserService.getMe` in [`app/services/user_service.ts`](../app/services/user_service.ts).

Example:

```bash
curl -H "Authorization: Bearer $TOKEN" http://localhost:3333/api/v1/profile/me
```

The repository's Bruno stub is [`UserServiceAPI/GetMe.bru`](../UserServiceAPI/GetMe.bru).

### `PATCH /me`

Updates the authenticated user's profile. Every field is optional. Send `multipart/form-data` when
uploading `avatar` or `background`.

| Field        | Type           | Rules                                                                                             |
| ------------ | -------------- | ------------------------------------------------------------------------------------------------- |
| `username`   | string         | Trimmed, lower-cased, alphanumeric plus `_`, max 20 chars, not reserved, unique among other users |
| `firstname`  | string \| null | Trimmed, max 30 chars                                                                             |
| `lastname`   | string \| null | Trimmed, max 30 chars                                                                             |
| `bio`        | string \| null | Trimmed, max 5000 chars                                                                           |
| `avatar`     | file           | JPG, JPEG, PNG or WebP, max 2 MB                                                                  |
| `background` | file           | JPG, JPEG, PNG or WebP, max 2 MB                                                                  |

Validation: [`app/validators/user.ts`](../app/validators/user.ts),
[`app/validators/shared_fields.ts`](../app/validators/shared_fields.ts).
Limits: [`app/constants/user_constants.ts`](../app/constants/user_constants.ts),
[`app/constants/assets_constants.ts`](../app/constants/assets_constants.ts).

Reserved usernames (rejected by the validator): `me`, `search`, `u`, `admin`, `api`, `avatar`,
`background`, `friends`, `lessons` ([`app/constants/user_constants.ts`](../app/constants/user_constants.ts)).

**Response (`200 OK`):** updated `Me` object.

**Side effects:**

- Avatars are resized to 512×512 `cover` and stored as WebP (quality 80). Backgrounds are resized to
  1200×400 `cover` and stored as WebP (`UserService.uploadAvatar` / `uploadBackground`,
  [`app/constants/assets_constants.ts`](../app/constants/assets_constants.ts)). The previous file is deleted
  from storage on a best-effort basis.
- Publishes `user.data.updated` on every successful update, and `user.username.updated` when `username`
  is in the payload (`UserService.update`). See [`events.md`](events.md).

**Asset errors (`422`):** see [Errors](#errors).

---

## Lessons

These routes use the local `lesson_completeds` and `lesson_ongoings` tables
([`database.md`](database.md)). Pagination query parameters are `page` (default 1) and `limit`
(default 20, max 50, min 1) (`getPaginationParams` in [`app/services/utils_service.ts`](../app/services/utils_service.ts),
[`app/constants/global_constants.ts:12-16`](../app/constants/global_constants.ts)).

### `GET /me/lessons/completed`

Paginated list of the user's completed lessons, newest first (`completed_at` descending).

**Query:** `page`, `limit`.
**Response (`200 OK`):** Lucid paginator output (`meta` + `data` array of `LessonCompleted` rows, including `examId` and `scorePercent`).

Source: `LessonsController.completed`, `LessonService.lessonsCompleted`.

### `GET /me/lessons/ongoing`

Paginated list of lessons the user has started, newest first (`started_at` descending).

**Query:** `page`, `limit`.
**Response (`200 OK`):** Lucid paginator output (`meta` + `data` array of `LessonOngoing` rows).

Source: `LessonsController.ongoing`, `LessonService.lessonsOngoing`.

### `GET /me/lessons/:lessonId`

Returns the user's status for one lesson. Completed takes precedence over ongoing.

**Response (`200 OK`):** a JSON string: `"none"`, `"ongoing"` or `"completed"`.

Source: `LessonsController.status`, `LessonService.getStatus`.

### `POST /me/lessons/:lessonId/subscribe`

Starts a lesson for the user. Runs the `verifyLesson` middleware first, which checks the lesson with the
Lesson Service ([`integrations.md`](integrations.md#lesson-service)).

**Response (`200 OK`):** the `LessonOngoing` row. Existing rows are returned unchanged
(`firstOrCreate`).

**Errors:** `403` `{ "message": "Can't subscribe to your own lesson" }` if `lesson.authorId` matches the
authenticated user.

Source: [`start/routes.ts`](../start/routes.ts), `LessonsController.subscribe`, `LessonService.startLesson`.

### `DELETE /me/lessons/:lessonId/unsubscribe`

Removes the ongoing record for the lesson. Runs the `verifyLesson` middleware first.

**Response (`204 No Content`)**, no body.

Source: [`start/routes.ts`](../start/routes.ts), `LessonsController.unsubscribe`, `LessonService.deleteOngoingLesson`.

**Lesson-check errors** (from `verify_lesson_middleware.ts`):

| Lesson Service response      | This service responds                                                |
| ---------------------------- | -------------------------------------------------------------------- |
| `404`                        | `404` `{ "message": "Lesson <id> not found" }`                       |
| `401` or `403`               | Same status, `{ "message": "Not authorized to access this lesson" }` |
| Other non-2xx                | `502` `{ "message": "Unable to validate lesson" }`                   |
| Network error or 5 s timeout | `503` `{ "message": "Lessons service unavailable" }`                 |
| Missing `lessonId`           | `400` `{ "message": "Lesson id is required" }`                       |

Source: [`app/middleware/verify_lesson_middleware.ts`](../app/middleware/verify_lesson_middleware.ts).

---

## Friends

Friendships are stored as one row per pair with a direction (`user_id` is the initiator, `friend_id`
the target) and a `status` of `pending` or `accepted` ([`database.md`](database.md)). The status
values come from [`app/constants/friendship_status.ts:1-4`](../app/constants/friendship_status.ts).

### `GET /me/friends`

Lists the accepted friends of the current user (in either direction). Each item is the other user's
row.

**Response (`200 OK`):** array of `User` rows.

Source: `FriendsController.index`, `FriendshipService.getFriends`.

### `GET /me/friends/requests`

Pending requests the current user has **received**.

**Response (`200 OK`):** array of `Friendship` rows with `user` preloaded.

Source: `FriendsController.pendingRequests`, `FriendshipService.getReceivedRequests`.

### `GET /me/friends/requests/sent`

Pending requests the current user has **sent**.

**Response (`200 OK`):** array of `Friendship` rows with `friend` preloaded.

Source: `FriendsController.sentRequests`, `FriendshipService.getSentRequests`.

### `POST /me/friends/requests/:friendId`

Sends a friend request to `friendId`. If the other user already has a **pending request to the current
user**, this call accepts it instead of creating a second row.

**Response (`200 OK`):** the `Friendship` row (new or accepted).

**Errors:** `400 E_CANNOT_FRIEND_SELF`, `409 E_ALREADY_FRIENDS`, `409 E_FRIEND_REQUEST_ALREADY_PENDING`.

Source: `FriendsController.sendRequest`, `FriendshipService.sendRequest`.

### `DELETE /me/friends/requests/:friendId`

Cancels a request the current user **sent** to `friendId` while it is still pending.

**Response (`200 OK`):** no body is returned by the handler.

**Errors:** `404 E_FRIENDSHIP_NOT_FOUND` if there is no pending request from the current user to `friendId`.

Source: `FriendsController.cancelRequest`, `FriendshipService.cancelRequest`, `FriendshipService.findPending`.

### `GET /me/friends/:friendId`

Returns the relationship between the current user and `friendId`.

**Response (`200 OK`):** a JSON string, one of:

| Value              | Meaning                                 |
| ------------------ | --------------------------------------- |
| `self`             | `friendId` is the current user          |
| `none`             | No relationship                         |
| `friends`          | Accepted                                |
| `pending_sent`     | Current user sent a pending request     |
| `pending_received` | Current user received a pending request |

Source: `FriendsController.getStatus`, `FriendshipService.getStatus`,
[`app/constants/friendship_status.ts:6`](../app/constants/friendship_status.ts).

### `DELETE /me/friends/:friendId`

Removes an accepted friendship with `friendId`.

**Response (`200 OK`):** no body is returned by the handler.

**Errors:** `404 E_FRIENDSHIP_NOT_FOUND` if no accepted friendship exists.

Source: `FriendsController.destroy`, `FriendshipService.unfriend`.

### `PATCH /me/friends/requests/:askingId/accept`

Accepts a pending request that `askingId` sent to the current user.

**Response (`200 OK`):** the updated `Friendship` row.

**Errors:** `404 E_FRIENDSHIP_NOT_FOUND` if no pending request from `askingId` exists.

Source: `FriendsController.acceptRequest`, `FriendshipService.acceptRequest`.

### `PATCH /me/friends/requests/:askingId/decline`

Declines a pending request from `askingId`. The row is deleted.

**Response (`200 OK`):** no body is returned by the handler.

**Errors:** `404 E_FRIENDSHIP_NOT_FOUND` if no pending request from `askingId` exists.

Source: `FriendsController.declineRequest`, `FriendshipService.declineRequest`.

---

## Public profiles

Public responses use `PublicUser`, which omits `avatarUrl`, `backgroundUrl`, `lastExamDate`,
`streakDoneToday` and the timestamps other than the two asset-update times
([`app/constants/user_constants.ts`](../app/constants/user_constants.ts), `UserService.toPublic`).
`currentStreak` is dynamically computed by `StreakService.getCurrentStreak` so expired streaks
return `0`.

### `GET /search`

Searches users whose username starts with `query` (case-insensitive, with `_` escaped as a literal),
with configurable sorting and pagination. Empty-string query parameters are stripped before validation.

**Query:**

| Parameter   | Type    | Rules                                                                                                                                          |
| ----------- | ------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| `query`     | string  | Optional. Alphanumeric plus `_`, trimmed and lower-cased. If omitted, returns all users.                                                       |
| `page`      | integer | Optional, min 1 (default 1)                                                                                                                    |
| `limit`     | integer | Optional, 1–50 (default 20)                                                                                                                    |
| `sortBy`    | enum    | Optional: `title` (`users.username`), `created_at` (`users.created_at`), `updated_at` (currently maps to `users.created_at`). Default `title`. |
| `direction` | enum    | Optional: `asc` \| `desc` (default `asc`). Ties are broken by `users.id` ascending.                                                            |

**Response (`200 OK`):**

```json
{
  "meta": { "total": 1, "perPage": 20, "currentPage": 1, "lastPage": 1, "firstPage": 1 },
  "data": [
    {
      "id": "2f6c1f2e-7a0b-4c4e-9a7e-1b2c3d4e5f60",
      "username": "alice",
      "firstname": "Alice",
      "lastname": null,
      "bio": null,
      "currentStreak": 0,
      "longestStreak": 0,
      "lessonsCompletedCount": 3,
      "friendsCount": 1,
      "avatarUpdatedAt": null,
      "backgroundUpdatedAt": null
    }
  ]
}
```

The `meta` keys follow Lucid's paginator output. Rate-limited to 100 requests per minute by the
`search` limiter ([`start/limiter.ts:14-16`](../start/limiter.ts)).

Source: `UsersController.search`, `UserService.searchByUsername`,
[`app/validators/user.ts`](../app/validators/user.ts),
[`app/constants/global_constants.ts:1-10`](../app/constants/global_constants.ts),
`USER_SORT_COLUMNS` in [`app/constants/user_constants.ts`](../app/constants/user_constants.ts).

### `GET /u/:username`

Public profile by username.

**Response (`200 OK`):** `PublicUser`.
**Errors:** `404 E_USER_NOT_FOUND`.

Source: `UsersController.showByUsername`, `UserService.findByUsername`.

### `GET /:id`

Public profile by UUID.

**Response (`200 OK`):** `PublicUser`.
**Errors:** `404 E_USER_NOT_FOUND`.

Source: `UsersController.show`, `UserService.findById`.

### `GET /:id/avatar`

Streams the user's avatar.

**Response (`200 OK`):** `image/webp` body. `Cache-Control: public, max-age=300, stale-while-revalidate=86400`.
**Errors:** `404 E_USER_NOT_FOUND` if the user does not exist. `404 E_USER_ASSET_NOT_FOUND` if the user has no avatar
or the file is missing from storage.

Source: `UsersController.getAvatar`.

### `GET /:id/background`

Streams the user's background image. Same headers and error codes as the avatar.

Source: `UsersController.getBackground`.

### `GET /username/available`

Checks whether a username can be used.

**Query:** `username` (string).

**Response (`200 OK`):**

```json
{ "available": true }
```

or

```json
{ "available": false, "reason": "reserved" }
```

or

```json
{ "available": false, "reason": "Invalid or already taken" }
```

A reserved name returns `reason: "reserved"`. Any other validation failure returns the second form. The
endpoint always returns `200`. It is rate-limited to 100 requests per minute.

Source: `UsersController.usernameAvailable`, `checkUsernameValidator` in [`app/validators/user.ts`](../app/validators/user.ts).

---

## Errors

Error classes are defined in `app/exceptions/`. The HTTP status and code are taken from each class.
The response envelope is produced by the framework's exception handler
([`app/exceptions/handler.ts:4-27`](../app/exceptions/handler.ts)).

### Errors used by routes

| Status | Code                               | Default message                                                  | Thrown by                                                      | Source                                                                                                  |
| ------ | ---------------------------------- | ---------------------------------------------------------------- | -------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| 400    | `E_CANNOT_FRIEND_SELF`             | You cannot send a friend request to yourself                     | `sendRequest`                                                  | [`app/exceptions/friendships_exception.ts:3-7`](../app/exceptions/friendships_exception.ts)             |
| 401    | `E_USER_ID_NOT_FOUND`              | User ID not found in context                                     | `getUserId`                                                    | [`app/exceptions/user_id_not_found_exception.ts:3-6`](../app/exceptions/user_id_not_found_exception.ts) |
| 404    | `E_USER_NOT_FOUND`                 | User not found                                                   | `show`, `showByUsername`, `getAvatar`, `getBackground`         | [`app/exceptions/user_not_found_exception.ts:3-7`](../app/exceptions/user_not_found_exception.ts)       |
| 404    | `E_USER_ASSET_NOT_FOUND`           | User Asset not found                                             | `getAvatar`, `getBackground`                                   | [`app/exceptions/assets_exception.ts:38-42`](../app/exceptions/assets_exception.ts)                     |
| 404    | `E_FRIENDSHIP_NOT_FOUND`           | This friendship does not exist                                   | `cancelRequest`, `unfriend`, `acceptRequest`, `declineRequest` | [`app/exceptions/friendships_exception.ts:21-25`](../app/exceptions/friendships_exception.ts)           |
| 409    | `E_FRIEND_REQUEST_ALREADY_PENDING` | A friend request is already pending                              | `sendRequest`                                                  | [`app/exceptions/friendships_exception.ts:9-13`](../app/exceptions/friendships_exception.ts)            |
| 409    | `E_ALREADY_FRIENDS`                | You are already friends with this user                           | `sendRequest`                                                  | [`app/exceptions/friendships_exception.ts:15-19`](../app/exceptions/friendships_exception.ts)           |
| 422    | `E_AVATAR_METADATA_UNREADABLE`     | Unable to read image dimensions                                  | `uploadAvatar`                                                 | [`app/exceptions/assets_exception.ts:8-12`](../app/exceptions/assets_exception.ts)                      |
| 422    | `E_AVATAR_RESOLUTION_TOO_LOW`      | Image resolution is too low (minimum 200x200px)                  | `uploadAvatar`                                                 | [`app/exceptions/assets_exception.ts:14-21`](../app/exceptions/assets_exception.ts)                     |
| 422    | `E_AVATAR_RESOLUTION_TOO_HIGH`     | Image resolution is too high (maximum 5000x5000px)               | `uploadAvatar`                                                 | [`app/exceptions/assets_exception.ts:23-30`](../app/exceptions/assets_exception.ts)                     |
| 422    | `E_BACKGROUND_METADATA_UNREADABLE` | Unable to read background image dimensions                       | `uploadBackground`                                             | [`app/exceptions/assets_exception.ts:49-53`](../app/exceptions/assets_exception.ts)                     |
| 422    | `E_BACKGROUND_RESOLUTION_TOO_LOW`  | Background resolution is too low (minimum width/height of 600px) | `uploadBackground`                                             | [`app/exceptions/assets_exception.ts:55-62`](../app/exceptions/assets_exception.ts)                     |
| 422    | `E_BACKGROUND_RESOLUTION_TOO_HIGH` | Background resolution is too high (maximum 5000px)               | `uploadBackground`                                             | [`app/exceptions/assets_exception.ts:64-71`](../app/exceptions/assets_exception.ts)                     |
| 500    | `E_ASSET_UPLOAD_FAILED`            | Failed to upload an asset                                        | `uploadAvatar`, `uploadBackground`                             | [`app/exceptions/assets_exception.ts:32-36`](../app/exceptions/assets_exception.ts)                     |

Avatar and background dimension checks use the constants in
[`app/constants/assets_constants.ts:1-19`](../app/constants/assets_constants.ts). The minimum for the
background is 600 wide and 200 high, so the "too low" message uses the width value only.

### Validation errors

Input that fails the VineJS rules in [`app/validators/`](../app/validators/) is rejected before the
handler runs. The framework's validation error is used, with status `422`. Username collisions and
reserved names are reported this way on `PATCH /me` ([`app/validators/user.ts`](../app/validators/user.ts)).

### Auth and lesson-check errors

See [Authentication](#authentication) and [Lessons](#lessons) above.

---

## Drift and notes

- **Unused exception classes.** `FriendRequestNotFoundException` (`E_FRIEND_REQUEST_NOT_FOUND`,
  [`app/exceptions/friendships_exception.ts:27-31`](../app/exceptions/friendships_exception.ts)) is defined but never thrown.
  `UserBackgroundNotFoundException` ([`app/exceptions/user_background_not_found_exception.ts:3-5`](../app/exceptions/user_background_not_found_exception.ts))
  has no code and no message, and is not used. The `AvatarException` and `BackgroundException` base classes are
  only extended, never thrown directly.
- **Debug output.** `searchByUsername` calls `.debug(true)` on the Lucid query (`UserService.searchByUsername`).
- **`sortBy=updated_at` sorts by `users.created_at`.** In `USER_SORT_COLUMNS` ([`app/constants/user_constants.ts`](../app/constants/user_constants.ts)), `SortType.LAST_UPDATED` maps to `users.created_at`.
- **Handlers with no body.** `cancelRequest`, `declineRequest` and `unfriend` return `undefined`, so the response
  body depends on the framework default. Only `unsubscribe` sets an explicit status (`204`).
- **`PATCH /me` replaces files before saving the row.** The new file is uploaded, and the old file is deleted from
  storage, before `user.save()` runs (`UserService.update`). If the
  save then fails, the database still points at the deleted key and the user's asset returns `404 E_USER_ASSET_NOT_FOUND`.
  The writes are not in a single transaction.
- **Public asset route.** `GET /api/v1/profile/assets/*` serves any storage key directly, bypassing
  `GET /:id/avatar` and its cache headers (see [Package routes](#package-routes)).
- **Bruno collection.** Only `GetMe.bru` exists ([`UserServiceAPI/GetMe.bru`](../UserServiceAPI/GetMe.bru)). The
  other routes have no request files.
