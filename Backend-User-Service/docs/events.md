# Events and Broker Contract

The User Service communicates asynchronously through a **Redis-backed broker** (`@yosone/broker`). It
publishes its own events to one stream and consumes events from three streams owned by other services.
Events are plain objects with a `type` and a `payload`.

Source for the broker setup: `BrokerProvider.start` in [`providers/broker_provider.ts`](../providers/broker_provider.ts).

Consumed event types: `auth.user.created`, `auth.user.deleted`, `lesson.started`,
`lesson.lesson.deleted` and `exam.paper.submitted`.

---

## Stream configuration

| Direction | Stream          | Consumer / publisher | Source                                                                                     |
| --------- | --------------- | -------------------- | ------------------------------------------------------------------------------------------ |
| Publish   | `user.events`   | `EventPublisher`     | [`app/constants/events.ts:4-5`](../app/constants/events.ts)                                |
| Consume   | `auth.events`   | Auth Service         | `BrokerProvider.ready` ([`providers/broker_provider.ts`](../providers/broker_provider.ts)) |
| Consume   | `lesson.events` | Lesson Service       | `BrokerProvider.ready`                                                                     |
| Consume   | `exam.events`   | Exam Service         | `BrokerProvider.ready`                                                                     |

Broker options, from `Broker.init` in `BrokerProvider.start`:

| Option     | Value                                                 |
| ---------- | ----------------------------------------------------- |
| `group`    | `user-api`                                            |
| `consumer` | `user-consumer`                                       |
| `redisUrl` | `process.env.REDIS_URL`, default `redis://redis:6379` |
| `logLevel` | `LOGLEVEL.INFO`                                       |

Broker lifecycle: `Broker.init` runs in `start()`, consumers are registered in `ready()`, and
`Broker.disconnect()` runs in `shutdown()`. The provider only loads in the `web` environment
([`adonisrc.ts`](../adonisrc.ts)).

---

## Envelope

Published events are built by `EventPublisher.publish` ([`app/constants/events.ts:12-21`](../app/constants/events.ts)):

```json
{
  "type": "user.<event>",
  "payload": { "...fields": "...", "date": "<ISO-8601 timestamp>" }
}
```

- `type` is `user.` followed by the event name.
- `payload` is the event's fields plus `date`, set to `new Date()` at publish time.

Consumed events are read as `ApiEvent` objects, and the handlers read fields from `event.payload`.

---

## Published events (`user.events`)

The publisher's type map is defined at [`app/constants/events.ts:7-10`](../app/constants/events.ts).

### `user.data.updated`

Sent after every successful `PATCH /me` and after processing a lesson-linked `exam.paper.submitted`.

**Payload:**

```ts
{
  user: PublicUser // same shape as GET /api/v1/profile/u/:username
  date: Date
}
```

Source: `UserService.update` and `UserService.publishUpdated` ([`app/services/user_service.ts`](../app/services/user_service.ts)),
`BrokerProvider.handleLessonCompleted`, [`app/constants/events.ts:8`](../app/constants/events.ts).

### `user.username.updated`

Sent after `PATCH /me` only when the payload contains a `username`.

**Payload:**

```ts
{
  userId: string // UUID
  username: string // new username, lower-cased
  date: Date
}
```

Source: `UserService.update`, [`app/constants/events.ts:9`](../app/constants/events.ts).

---

## Consumed events

Each consumer runs as a `consume(stream).on(type, handler).start()` chain registered in
`BrokerProvider.ready`. The producers of these events are other services. Only
`ExamPaperSubmittedEvent` and `LessonDeletedPayload` are typed in this repository
([`app/constants/events.ts`](../app/constants/events.ts)); for the other events, only the fields read by the
handlers are listed.

### `auth.user.created` (stream `auth.events`)

Creates the local `users` row with a temporary username.

| Field read       | Type          | Required                                        |
| ---------------- | ------------- | ----------------------------------------------- |
| `payload.userId` | string (UUID) | Yes. The handler does nothing if it is missing. |

Action: `UserService.create(userId)`. The operation is idempotent: if a row already
exists (for example because `GET /me` created it first), `create` returns the existing user without inserting.

### `auth.user.deleted` (stream `auth.events`)

Deletes the user's local profile and all lesson data.

| Field read       | Type          | Required                                         |
| ---------------- | ------------- | ------------------------------------------------ |
| `payload.userId` | string (UUID) | Yes. The handler returns early if it is missing. |

Action (`handleUserDeleted`): both of the following run in parallel with `Promise.allSettled`:

- `UserService.delete(userId)`.
- `LessonService.deleteAllLessonData(userId)`.

**Failure handling:** if either promise rejects, the handler throws
`MsgCriticalError("Failed to fully process user deletion for <userId>: <reasons>")`.
The `MsgCriticalError` class is imported from `@yosone/broker`.
Because both calls run regardless, a failure in one does not stop the other.

### `lesson.started` (stream `lesson.events`)

Starts an ongoing lesson for the user.

| Field read         | Type          | Required                                         |
| ------------------ | ------------- | ------------------------------------------------ |
| `payload.userId`   | string (UUID) | Yes. The handler returns early if it is missing. |
| `payload.lessonId` | string (UUID) | Yes. The handler returns early if it is missing. |

Action (`handleLessonStarted`): `LessonService.startLesson(userId, lessonId)`.

**Drift:** the Lesson Service's own documentation describes `lesson.started` as a one-time broker
boot message with payload `{ "status": "Ok" }` and no `userId` or `lessonId`
(`../Backend-Lesson/docs/events.md:23-35`). That payload does not match this consumer's expectations. With the
Lesson Service's payload, the handler returns early and no lesson is started. Check the producer before
relying on this path.

### `lesson.lesson.deleted` (stream `lesson.events`)

Removes all local progress for one or several deleted lessons.

| Field read         | Type                      | Required                                         |
| ------------------ | ------------------------- | ------------------------------------------------ |
| `payload.lessonId` | string (UUID) \| string[] | Yes. The handler returns early if it is missing. |

Typed as `LessonDeletedPayload` (`lessonId`, `authorId`, `date`) in [`app/constants/events.ts`](../app/constants/events.ts).

Action (`handleLessonDeleted`): normalises `lessonId` to an array, drops falsy values, then calls
`LessonService.deleteByLessonIds`, which deletes the matching `lesson_completeds` **and**
`lesson_ongoings` rows in a single transaction. An empty list is a no-op.

### `exam.paper.submitted` (stream `exam.events`)

Completes the linked lesson and updates the streak. Payload interface: `ExamPaperSubmittedEvent`
([`app/constants/events.ts`](../app/constants/events.ts)).

| Field read                     | Type                  | Required                                                          |
| ------------------------------ | --------------------- | ----------------------------------------------------------------- |
| `payload.studentId`            | string (UUID)         | Yes                                                               |
| `payload.exam.id`              | string (UUID)         | Yes (stored as `exam_id`)                                         |
| `payload.exam.lessonRelatedId` | string (UUID) \| null | Yes, otherwise the event is ignored                               |
| `payload.exam.authorId`        | string (UUID)         | Yes, compared to `studentId`                                      |
| `payload.scorePercent`         | number                | Yes (stored as `score_percent`)                                   |
| `payload.completedAt`          | string (ISO-8601)     | Optional. Defaults to current UTC time. Used for the streak only. |

Action (`handleLessonCompleted`):

1. Returns without effect if `studentId` or `exam` is missing, if the exam has **no
   `lessonRelatedId`** (no completion and no streak), or if `exam.authorId === studentId`
   (authors cannot complete their own lesson).
2. Ensures the local user row exists via `UserService.findEnsuredById(studentId)`.
3. Reads the lesson status **before** the transaction: `firstCompletion = status !== 'completed'`.
4. Runs a single database transaction:
   - `LessonService.completeLesson(studentId, lessonRelatedId, exam.id, scorePercent, trx)` deletes any
     matching `lesson_ongoings` row and upserts (`updateOrCreate`) the `lesson_completeds` row.
     `completed_at` is set to the current UTC time, not to `payload.completedAt`.
   - `StreakService.recordActivity(studentId, at, trx)` runs **only if `firstCompletion`**. Retaking an
     already completed lesson updates the score but does not count for the streak.
5. Publishes `user.data.updated` via `UserService.publishUpdated(studentId)`.

`StreakService.recordActivity` locks the user row (`FOR UPDATE`) and works on UTC days: same day or earlier
leaves the user unchanged, the next day gives `current_streak + 1`, a longer gap resets it to `1`.
`longest_streak` and `last_exam_date` follow.

---

## Failure handling

| Situation                                      | Behaviour                                                                                                                                                                                                                                                                                                                             | Source                                                                                                             |
| ---------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| Publish call                                   | `brokerPublish(...)` is called without `await`. The `@yosone/broker` publisher queues the event in memory, retries up to 5 times with about 1 s delay (defaults), and then drops it when no failure handler is given. A Redis outage does not make `publish` throw. Queued events are lost if the process exits before they are sent. | [`app/constants/events.ts:19`](../app/constants/events.ts), `node_modules/@yosone/broker/dist/broker/publisher.js` |
| `auth.user.deleted` partial failure            | Both operations run. Any rejection is aggregated and rethrown as `MsgCriticalError`.                                                                                                                                                                                                                                                  | `BrokerProvider.handleUserDeleted`                                                                                 |
| Missing required field                         | Handler returns without error. The event is consumed and nothing is written.                                                                                                                                                                                                                                                          | All handlers in `BrokerProvider`                                                                                   |
| Handler throws (other than `MsgCriticalError`) | Passed to the broker library. The library's retry and acknowledgement behaviour is not defined in this repository.                                                                                                                                                                                                                    | —                                                                                                                  |
| Redis unreachable at boot                      | Not handled in this repository. `Broker.init` and `consume(...).start()` are not wrapped.                                                                                                                                                                                                                                             | `BrokerProvider.start`, `BrokerProvider.ready`                                                                     |

---

## Drift and notes

- **`lesson.started` payload mismatch.** Described in the [`lesson.started` section](#lessonstarted-stream-lessonevents).
  The Lesson Service docs and this consumer disagree on the payload.
- **`EventPublisher.publish` returns before the broker confirms.** The return value is the event object, not a
  delivery receipt. Delivery is not confirmed, and a dropped event leaves no trace in this service.
- **Redis URL default.** The compose file does not set `REDIS_URL`. The default `redis://redis:6379` is used
  unless the variable is provided. See [`configuration.md`](configuration.md).
- **Status read outside the transaction.** In `handleLessonCompleted`, `LessonService.getStatus` runs before the
  transaction. Two simultaneous events can both see `firstCompletion = true`. This is harmless, because
  `recordActivity` ignores a second call on the same UTC day.
- **Two dates for one event.** `completed_at` uses the current UTC time, while the streak uses
  `payload.completedAt`.
- **No cleanup for deleted exams.** `lesson.lesson.deleted` purges lesson progress, but nothing consumes an
  exam deletion event, so `lesson_completeds.exam_id` can point to a deleted exam.
