# Database Schema

The User Service uses **PostgreSQL** via the AdonisJS Lucid ORM. The schema is defined by migrations
in `database/migrations/`; `database/schema.ts` is auto-generated from those migrations and is the
source of truth for model property types.

The field dictionary below uses the actual database column names (`snake_case`). Lucid exposes the
same columns as camelCase properties in `database/schema.ts` (e.g. `created_at` → `createdAt`,
`user_id` → `userId`, `avatar_url` → `avatarUrl`).

## ER diagram

```mermaid
erDiagram
    users ||--o{ friendships : "initiates (user_id)"
    users ||--o{ friendships : "receives (friend_id)"
    users ||--o{ lesson_completeds : "completes"
    users ||--o{ lesson_ongoings : "follows"

    users {
        uuid id PK "unique"
        string username UK "unique"
        string firstname "nullable"
        string lastname "nullable"
        text bio "nullable"
        timestamp created_at "nullable"
        timestamp updated_at "nullable"
        string avatar_url "nullable"
        string background_url "nullable"
        timestamp avatar_updated_at "nullable"
        timestamp background_updated_at "nullable"
        integer current_streak "default 0"
        integer longest_streak "default 0"
        date last_exam_date "nullable"
    }

    friendships {
        integer id PK "auto-increment"
        uuid user_id FK "users.id, CASCADE"
        uuid friend_id FK "users.id, CASCADE"
        enum status "pending | accepted, default pending"
        timestamp created_at "nullable"
    }

    lesson_completeds {
        integer id PK "auto-increment"
        uuid user_id FK "users.id, CASCADE"
        uuid lesson_id "no FK, owned by Lesson Service"
        uuid exam_id "no FK, owned by Exam Service"
        float score_percent
        timestamp completed_at
    }

    lesson_ongoings {
        integer id PK "auto-increment"
        uuid user_id FK "users.id, CASCADE"
        uuid lesson_id "no FK, owned by Lesson Service"
        timestamp started_at "nullable"
    }

    rate_limits {
        string key PK "max 255 chars"
        integer points "default 0"
        bigint expire "unsigned, nullable"
    }
```

## Field dictionary

### `users`

Local profile record, one row per authenticated user. The row is created either when the Auth
Service emits `auth.user.created` (see [`events.md`](events.md)) or lazily on the first profile read
or write, via `UserService.findEnsuredById` ([`app/services/user_service.ts`](../app/services/user_service.ts)).

| Column                  | Type        | Nullable | Default | Notes                                                                                                                                                                                                                                                            |
| ----------------------- | ----------- | -------- | ------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `id`                    | `uuid`      | No       | —       | Primary key; matches the Auth Service user ID.                                                                                                                                                                                                                   |
| `username`              | `string`    | No       | —       | Unique. Generated as `user_<uuid-without-dashes>` on creation (`generateUniqueTemporaryUsername` in [`app/services/utils_service.ts`](../app/services/utils_service.ts)), truncated to 20 characters.                                                            |
| `firstname`             | `string`    | Yes      | —       | Trimmed, max 30 characters at the validator level.                                                                                                                                                                                                               |
| `lastname`              | `string`    | Yes      | —       | Trimmed, max 30 characters at the validator level.                                                                                                                                                                                                               |
| `bio`                   | `text`      | Yes      | —       | Trimmed, max 5000 characters at the validator level.                                                                                                                                                                                                             |
| `created_at`            | `timestamp` | Yes      | —       | Set on insert (`autoCreate`).                                                                                                                                                                                                                                    |
| `updated_at`            | `timestamp` | Yes      | —       | Set on insert and every update (`autoCreate`, `autoUpdate`).                                                                                                                                                                                                     |
| `avatar_url`            | `string`    | Yes      | —       | Storage key (e.g. `avatars/<id>-<timestamp>.webp`). Not returned in public responses; the image is served through `GET /:id/avatar`.                                                                                                                             |
| `background_url`        | `string`    | Yes      | —       | Storage key (e.g. `backgrounds/<id>-<timestamp>.webp`). Served through `GET /:id/background`.                                                                                                                                                                    |
| `avatar_updated_at`     | `timestamp` | Yes      | —       | Set when an avatar is uploaded. Returned as `avatarUpdatedAt`.                                                                                                                                                                                                   |
| `background_updated_at` | `timestamp` | Yes      | —       | Set when a background is uploaded. Returned as `backgroundUpdatedAt`.                                                                                                                                                                                            |
| `current_streak`        | `integer`   | No       | `0`     | Updated by `StreakService.recordActivity` on the **first completion** of a lesson-linked exam by a non-author (see [`events.md`](events.md)). Returned as `currentStreak`, dynamically computed as `0` if more than 1 UTC day has passed since `last_exam_date`. |
| `longest_streak`        | `integer`   | No       | `0`     | Highest `current_streak` reached; updated by `StreakService.recordActivity`. Returned as `longestStreak`.                                                                                                                                                        |
| `last_exam_date`        | `date`      | Yes      | —       | UTC date of the user's most recent **first lesson completion**; updated by `StreakService.recordActivity`. Returned as `lastExamDate` on `GET /me` and `PATCH /me` only.                                                                                         |

Migration: [`database/migrations/1782318841743_create_users_table.ts:7-23`](../database/migrations/1782318841743_create_users_table.ts)

Model: [`app/models/user.ts:8`](../app/models/user.ts)

### `friendships`

One row per friend request or accepted friendship. The direction is stored: `user_id` is the
initiator, `friend_id` is the target.

| Column       | Type                         | Nullable | Default        | Notes                                                                                                               |
| ------------ | ---------------------------- | -------- | -------------- | ------------------------------------------------------------------------------------------------------------------- |
| `id`         | `integer`                    | No       | auto-increment | Primary key.                                                                                                        |
| `user_id`    | `uuid`                       | No       | —              | FK → `users.id`, `ON DELETE CASCADE`. Initiator.                                                                    |
| `friend_id`  | `uuid`                       | No       | —              | FK → `users.id`, `ON DELETE CASCADE`. Target.                                                                       |
| `status`     | `enum('pending','accepted')` | No       | `pending`      | Values from `FriendshipStatus` ([`app/constants/friendship_status.ts:1-4`](../app/constants/friendship_status.ts)). |
| `created_at` | `timestamp`                  | Yes      | —              | Set on insert (`autoCreate`). The table has no `updated_at`.                                                        |

Indexes and constraints:

- Index on `(user_id, friend_id)` and a second index on `(friend_id, user_id)`.
- Check constraint `friendships_no_self`: `user_id <> friend_id`.
- **No unique constraint on the pair.** Duplicate-relationship prevention is done in application code
  by `FriendshipService.findRelation` ([`app/services/friendship_service.ts`](../app/services/friendship_service.ts)).

Migration: [`database/migrations/1782319630438_create_friendships_table.ts:8-24`](../database/migrations/1782319630438_create_friendships_table.ts)

Model: [`app/models/friendship.ts:8-20`](../app/models/friendship.ts)

### `lesson_completeds`

Records that a user completed a lesson. The table name is `lesson_completeds` (plural of the
migration's `lesson_completed`), which is what Lucid infers for the `LessonCompleted` model.

| Column          | Type        | Nullable | Default        | Notes                                                                                                                                                                          |
| --------------- | ----------- | -------- | -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `id`            | `integer`   | No       | auto-increment | Primary key.                                                                                                                                                                   |
| `user_id`       | `uuid`      | No       | —              | FK → `users.id`, `ON DELETE CASCADE`.                                                                                                                                          |
| `lesson_id`     | `uuid`      | No       | —              | **No foreign key.** The lesson is owned by the Lesson Service.                                                                                                                 |
| `exam_id`       | `uuid`      | No       | —              | **No foreign key.** The exam that completed the lesson (owned by the Exam Service).                                                                                            |
| `score_percent` | `float`     | No       | —              | Percentage score achieved on the exam.                                                                                                                                         |
| `completed_at`  | `timestamp` | No       | —              | Set on insert by the model's `autoCreate` decorator ([`app/models/lesson_completion.ts:11-12`](../app/models/lesson_completion.ts)) and refreshed to UTC now on re-completion. |

No unique constraint exists on `(user_id, lesson_id)`. `LessonService.completeLesson` uses
`updateOrCreate` inside a transaction to avoid duplicates and update `exam_id`, `score_percent`,
and `completed_at` on subsequent completions
([`app/services/lesson_service.ts`](../app/services/lesson_service.ts)).

Migration: [`database/migrations/1782319976531_create_lesson_completed_table.ts:7-15`](../database/migrations/1782319976531_create_lesson_completed_table.ts)

Model: [`app/models/lesson_completion.ts:7-13`](../app/models/lesson_completion.ts)

### `lesson_ongoings`

Records that a user has started (subscribed to) a lesson but not yet completed it.

| Column       | Type        | Nullable | Default        | Notes                                                          |
| ------------ | ----------- | -------- | -------------- | -------------------------------------------------------------- |
| `id`         | `integer`   | No       | auto-increment | Primary key.                                                   |
| `user_id`    | `uuid`      | No       | —              | FK → `users.id`, `ON DELETE CASCADE`.                          |
| `lesson_id`  | `uuid`      | No       | —              | **No foreign key.** The lesson is owned by the Lesson Service. |
| `started_at` | `timestamp` | Yes      | —              | Set on insert (`autoCreate`). Returned as `startedAt`.         |

Migration: [`database/migrations/1782323255490_create_lesson_ongoings_table.ts:7-13`](../database/migrations/1782323255490_create_lesson_ongoings_table.ts)

Model: [`app/models/lesson_ongoing.ts:7-13`](../app/models/lesson_ongoing.ts)

### `rate_limits`

Backing table for the rate limiter, used only when `LIMITER_STORE=database`. When
`LIMITER_STORE=memory`, this table is created by the migration but never written.

| Column   | Type                | Nullable | Default | Notes                                  |
| -------- | ------------------- | -------- | ------- | -------------------------------------- |
| `key`    | `string(255)`       | No       | —       | Primary key. The limiter's bucket key. |
| `points` | `integer(9)`        | No       | `0`     | Points consumed in the current window. |
| `expire` | `bigint` (unsigned) | Yes      | —       | Window expiry timestamp.               |

Migration: [`database/migrations/1786899348804_create_rate_limits_table.ts:7-11`](../database/migrations/1786899348804_create_rate_limits_table.ts)

Limiter configuration: [`config/limiter.ts:11-14`](../config/limiter.ts)

## Relations (Lucid models)

- `User` `hasMany` `LessonCompleted` as `lesson_completions` ([`app/models/user.ts:9-10`](../app/models/user.ts)).
- `User` `hasMany` `LessonOngoing` as `lesson_ongoing` ([`app/models/user.ts:12-13`](../app/models/user.ts)).
- `Friendship` `belongsTo` `User` twice: as `user` (default foreign key `userId`, i.e. `user_id`), and as `friend` with `foreignKey: 'friendId'` ([`app/models/friendship.ts:9-13`](../app/models/friendship.ts)).
- `LessonCompleted` and `LessonOngoing` each `belongsTo` `User` as `user`
  ([`app/models/lesson_completion.ts:8-9`](../app/models/lesson_completion.ts),
  [`app/models/lesson_ongoing.ts:8-9`](../app/models/lesson_ongoing.ts)).

`User` also exposes two computed values that are not stored columns: `lessonsCompletedCount` (a
`withCount` on `lesson_completions`) and `friendsCount` (a sub-query counting `accepted` friendships in
either direction) (`UserService.query` in [`app/services/user_service.ts`](../app/services/user_service.ts),
getters at [`app/models/user.ts:16-22`](../app/models/user.ts)).

## Deletion behaviour

Deleting a `users` row cascades to `friendships`, `lesson_completeds`, and `lesson_ongoings`. The
`auth.user.deleted` consumer calls `UserService.delete` and `LessonService.deleteAllLessonData`
explicitly as well (`BrokerProvider.handleUserDeleted` in [`providers/broker_provider.ts`](../providers/broker_provider.ts)).

Deleting a lesson in the Lesson Service (`lesson.lesson.deleted`) removes the matching rows from
`lesson_completeds` and `lesson_ongoings` through `LessonService.deleteByLessonIds`, in a single
transaction.

## Drift and notes

- The `schema.ts` file is generated. Re-run `node ace migration:run` after any migration change
  rather than editing it by hand.
- `lesson_completeds` and `lesson_ongoings` store `lesson_id` (and `exam_id` in `lesson_completeds`)
  without foreign keys. Cleanup for **deleted lessons** is handled by the `lesson.lesson.deleted`
  consumer. Cleanup when an **exam** (`exam_id`) is deleted in the Exam Service is not implemented.
