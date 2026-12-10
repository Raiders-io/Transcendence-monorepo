# Events and Broker Contract

The Lesson Service uses Redis Streams via `@yosone/broker`. It publishes its own lifecycle events on the `lesson.events` stream and consumes user and object lifecycle events from the `auth.events`, `user.events` and `object.events` streams.

## Stream configuration

| Setting               | Value                           | Source                                                                              |
| --------------------- | ------------------------------- | ----------------------------------------------------------------------------------- |
| Publish stream        | `lesson.events`                 | [`app/utils/types.ts:4`](../Lesson-service/app/utils/types.ts)                      |
| Consumer group        | `CONSUMER_GROUP` env var        | [`providers/broker_provider.ts:37`](../Lesson-service/providers/broker_provider.ts) |
| Consumer name         | `CONSUMER_NAME` env var         | [`providers/broker_provider.ts:38`](../Lesson-service/providers/broker_provider.ts) |
| Redis URL             | `REDIS_HOST:REDIS_PORT`         | [`providers/broker_provider.ts:39`](../Lesson-service/providers/broker_provider.ts) |
| Log level             | `LOGLEVEL.ERROR`                | [`providers/broker_provider.ts:40`](../Lesson-service/providers/broker_provider.ts) |
| Publish retry options | `{ retry: 3, retryTime: 1000 }` | [`app/utils/types.ts:7-10`](../Lesson-service/app/utils/types.ts)                   |

The broker is initialised in the provider's `ready()` hook
([`providers/broker_provider.ts:35-92`](../Lesson-service/providers/broker_provider.ts)).

## Published events (`lesson.events`)

Event type strings are prefixed with `lesson.`. Every event built by `EventGenerator` carries a UTC `date`. The `lesson.started` event is the exception: it has no `date`.

### `lesson.started`

Sent once when the broker provider boots, before any consumer starts.

**Payload:**

```json
{
  "status": "Ok"
}
```

**Type:** `lesson.started` (no `date` field)

Source: [`providers/broker_provider.ts:43-48`](../Lesson-service/providers/broker_provider.ts)

### `lesson.created`

Sent after a lesson is successfully stored.

**Payload:**

```json
{
  "lessonId": "<uuid>",
  "authorId": "<uuid>",
  "date": "2026-01-15T10:30:00.000Z"
}
```

**Type:** `lesson.lesson.created`

Source: [`app/service/lesson.ts:32-37`](../Lesson-service/app/service/lesson.ts),
[`app/service/event.ts:24-33`](../Lesson-service/app/service/event.ts)

### `lesson.updated`

Sent after a lesson is updated.

**Payload:**

```json
{
  "lessonId": "<uuid>",
  "authorId": "<uuid>",
  "date": "2026-01-15T10:30:00.000Z"
}
```

**Type:** `lesson.lesson.updated`

Source: [`app/service/lesson.ts:98-103`](../Lesson-service/app/service/lesson.ts),
[`app/service/event.ts:35-44`](../Lesson-service/app/service/event.ts)

### `lesson.deleted`

Sent after a lesson (or all lessons by an author) is deleted.

**Payload when one lesson is deleted:**

```json
{
  "lessonId": "<uuid>",
  "authorId": "<uuid>",
  "date": "2026-01-15T10:30:00.000Z"
}
```

**Payload when a user is deleted and all their lessons are removed:**

```json
{
  "lessonId": ["<uuid-1>", "<uuid-2>"],
  "authorId": "<uuid>",
  "date": "2026-01-15T10:30:00.000Z"
}
```

**Type:** `lesson.lesson.deleted`

Source:

- Single delete: [`app/service/lesson.ts:45-50`](../Lesson-service/app/service/lesson.ts)
- Bulk delete by author (triggered by `auth.user.deleted`): [`app/service/lesson.ts:62-67`](../Lesson-service/app/service/lesson.ts)
- Event builder: [`app/service/event.ts:13-22`](../Lesson-service/app/service/event.ts)

### `file.attached`

Sent after files are attached to a lesson.

**Payload:**

```json
{
  "filename": ["CV.pdf", "notes.md"],
  "lessonId": "<uuid>",
  "authorId": "<uuid>",
  "date": "2026-01-15T10:30:00.000Z"
}
```

**Type:** `lesson.file.attached`

Source: [`app/service/file.ts:22-27`](../Lesson-service/app/service/file.ts),
[`app/service/event.ts:46-56`](../Lesson-service/app/service/event.ts)

### `file.detached`

Sent after files are detached from a lesson.

**Payload:**

```json
{
  "filename": ["CV.pdf"],
  "lessonId": "<uuid>",
  "authorId": "<uuid>",
  "date": "2026-01-15T10:30:00.000Z"
}
```

**Type:** `lesson.file.detached`

Source: [`app/service/file.ts:37-42`](../Lesson-service/app/service/file.ts),
[`app/service/event.ts:58-72`](../Lesson-service/app/service/event.ts)

### `file.deleted`

Sent after `lesson_files` rows are deleted by filename. It is published from two places:

- `DELETE /lessons/files/:file` (`FilesController.destroyByFile`), for the caller's own lessons.
- The `object.file.deleted` consumer (see below).

**Payload:**

```json
{
  "filename": "CV.pdf",
  "lessonId": ["<uuid-1>", "<uuid-2>"],
  "authorId": "<uuid>",
  "date": "2026-01-15T10:30:00.000Z"
}
```

**Type:** `lesson.file.deleted`

Source: [`app/service/file.ts:45-65`](../Lesson-service/app/service/file.ts),
[`app/service/event.ts:74-84`](../Lesson-service/app/service/event.ts)

## Consumed events (`auth.events`)

The service registers one consumer on the `auth.events` stream.

### `auth.user.deleted`

When a user is deleted by the Auth Service, the Lesson Service deletes every lesson whose
`author_id` matches the deleted user's ID. The `lesson_headers.author_id` foreign key is defined
with `ON DELETE CASCADE` on `users`. The `lesson_tags` and `lesson_files` tables also cascade on
`lesson_id`, so their rows are removed along with the lessons. A `lesson.deleted` event is then
published (see above).

**Consumed payload shape:**

```json
{
  "payload": {
    "userId": "<uuid>"
  }
}
```

The payload is validated with VineJS
([`app/validators/event_validator.ts:19-21`](../Lesson-service/app/validators/event_validator.ts)).
Invalid payloads and handler errors are logged with `console.error` and the event is dropped.

Source: [`providers/broker_provider.ts:50`](../Lesson-service/providers/broker_provider.ts),
[`providers/broker_provider.ts:54-61`](../Lesson-service/providers/broker_provider.ts)

## Consumed events (`user.events`)

The service registers a second consumer on the `user.events` stream.

### `user.username.updated`

When a user changes their username, the User Service emits this event. The Lesson Service validates
the payload with VineJS and updates the matching row in the local `users` table. If the user does
not exist locally, a warning is logged and the event is ignored.

**Consumed payload shape:**

```json
{
  "payload": {
    "userId": "<uuid>",
    "username": "new-username"
  }
}
```

**Validation rules:**

| Field      | Rule        |
| ---------- | ----------- |
| `userId`   | UUID string |
| `username` | String      |

Source: [`providers/broker_provider.ts:51`](../Lesson-service/providers/broker_provider.ts),
[`providers/broker_provider.ts:63-78`](../Lesson-service/providers/broker_provider.ts),
[`app/validators/event_validator.ts:8-11`](../Lesson-service/app/validators/event_validator.ts)

## Consumed events (`object.events`)

The service registers a third consumer on the `object.events` stream. It is only started when
the broker provider is ready (`objectConsumer.start()`).

### `object.file.deleted`

Published by the Object Storage Service when a file is deleted by a user. The Lesson Service
validates the payload with VineJS and calls `file.delete(filename, userId)`, which removes every
`lesson_files` row for that filename belonging to lessons authored by `userId`. If no matching row
exists, nothing happens and no `lesson.file.deleted` event is published.

When rows are removed, the service republishes `lesson.file.deleted` on its own `lesson.events`
stream (see [`file.deleted`](#filedeleted)).

**Consumed payload shape:**

```json
{
  "payload": {
    "filename": "CV.pdf",
    "userId": "<uuid>"
  }
}
```

**Validation rules:**

| Field      | Rule        |
| ---------- | ----------- |
| `filename` | String      |
| `userId`   | UUID string |

Source: [`providers/broker_provider.ts:52`](../Lesson-service/providers/broker_provider.ts),
[`providers/broker_provider.ts:80-87`](../Lesson-service/providers/broker_provider.ts),
[`app/validators/event_validator.ts:28-31`](../Lesson-service/app/validators/event_validator.ts),
[`app/service/file.ts:45-65`](../Lesson-service/app/service/file.ts)

## TypeScript interfaces

The event interfaces live in [`app/utils/types.ts:38-93`](../Lesson-service/app/utils/types.ts).
Simplified:

```ts
interface LessonCreatedEvent {
  payload: { lessonId: string; authorId: string; date: Date };
  type: string;
}
interface LessonDeletedEvent {
  payload: { lessonId: string | string[]; authorId: string; date: Date };
  type: string;
}
interface LessonUpdatedEvent {
  payload: { lessonId: string; authorId: string; date: Date };
  type: string;
}
interface FileAttachedEvent {
  payload: {
    filename: string | string[];
    lessonId: string;
    authorId: string;
    date: Date;
  };
  type: string;
}
interface FileDetachedEvent {
  payload: {
    filename: string | string[];
    lessonId: string | string[];
    authorId: string;
    date: Date;
  };
  type: string;
}
interface FileDeletedEvent {
  payload: {
    filename: string;
    lessonId: string | string[];
    authorId: string;
    date: Date;
  };
  type: string;
}
```

`lesson.started` has no matching interface; it is published as an inline object.

## Failure handling

Publishing is wrapped in a `try/catch` that logs with `console.error`, but that only catches
synchronous errors, such as a payload that cannot be serialised. `publish()` in `@yosone/broker`
does not write to Redis synchronously. It queues the message, and a background loop retries failed
writes up to `retry` times (3 here). Publish calls pass no failure handler, so a message that
exhausts its retries is dropped silently.

The database write that triggered an event still commits, because `publish()` runs after the
transaction completes and does not roll it back.
