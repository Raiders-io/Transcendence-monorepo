# Major Module: `@yosone/broker`, a Redis Streams event broker

This document justifies the custom **Major module** (2 points) of the Transcendence project. The module is the shared event broker `@yosone/broker` (version `1.1.9`), a TypeScript library written for this project that wraps Redis Streams consumer groups. It is used by six of our services to exchange domain events asynchronously, and it is the only way the services share state changes such as user deletion or lesson creation without calling each other directly.

The broker's own source and README live in the `Message-Broker` repository.

## 1. Why this module

Our architecture (see [ARCH.md](ARCH.md)) splits the platform into independent services, each with its own database. Some changes must propagate between them:

- when a user is deleted in the Auth service, the Lesson, User, Messaging and Object services must each clean up their own data;
- when a lesson is created, updated or deleted, other services must react;
- when a file is deleted in the Object service, the Lesson service must detach it.

Synchronous HTTP calls would couple every service to every other, and a single slow or unavailable service would block the caller. We needed a durable, asynchronous channel with at-least-once delivery, so that a message survives a crashed consumer and is processed later.

Redis was already in the stack (`ARCH.md` lists it as "Message Broker and Cache"). Using Redis Streams gives a durable log with consumer groups without adding a new infrastructure component. The raw `redis` client, however, offers only primitives (`XADD`, `XREADGROUP`, `XACK`, `XAUTOCLAIM`). Each service would have to re-implement batching, retries, reconnection, heartbeats, crash recovery and graceful shutdown. We chose to build that layer once, as a typed library, instead of repeating it in six services.

## 2. What the module does

| Capability | Implementation (in `Message-Broker/broker/`) |
| --- | --- |
| Three separate Redis connections (consumer, publisher, reclaim) so a slow write cannot block reads and a background scan cannot block either | `broker.ts` |
| Automatic reconnection with linear backoff, capped, with up to 30% jitter, so the three clients do not hit a recovering Redis at the same moment | `broker.ts` (`reconnectStrategy`, `reconnectDelay`) |
| Batched publishing: payloads are validated as JSON, queued in memory, and written in `MULTI`/`EXEC` batches of up to 100 | `publisher.ts` |
| Per-message retry with jittered backoff, plus a failure handler for events that finally fail | `publisher.ts` (`PublishOptions`) |
| At-least-once consumption: `XACK` only after every registered handler succeeds | `consumer.ts` |
| Heartbeat that re-claims an in-flight message every `minIdleTime / 2`, so a slow but healthy handler is not stolen | `consumer.ts` |
| Single background reclaim loop using `XAUTOCLAIM` to recover messages abandoned by crashed consumers | `consumer.ts` |
| Error semantics: `MsgMinorError` means "log and acknowledge"; any other error means "keep pending and retry" | `consumer.ts` |
| Coordinated shutdown: `stop()` drains the read and reclaim loops, `Broker.shutdown()` closes all three connections independently | `consumer.ts`, `broker.ts` |
| Typed event envelope `ApiEvent<T>` shared by publishers and consumers | `event.ts` |

The module is about 1,300 lines of TypeScript across five source files.

## 3. How it is used in the project

Each service calls `Broker.init()` once at boot, with its own consumer group and consumer name, then publishes with `publish()` and subscribes with `consume(stream).on(type, handler).start()`.

### Services and streams

| Service | Publishes | Consumes |
| --- | --- | --- |
| Auth (`Backend_Auth-Service`) | `auth.events`: `auth.user.created`, `auth.user.deleted` | none |
| User (`Backend-User-Service`) | `user.events`: `user.data.updated`, `user.username.updated` | `auth.events` (`auth.user.deleted`, `auth.user.created`), `lesson.events` (`lesson.started`), `exam.events` (`exam.paper.submitted`) |
| Lesson (`Backend-Lesson/Lesson-service`) | `lesson.events`: `lesson.started`, `lesson.lesson.created`, `lesson.lesson.updated`, `lesson.lesson.deleted` | `auth.events` (`auth.user.deleted`), `user.events` (`user.username.updated`), `object.events` (`object.file.deleted`) |
| Messaging (`Backend-Messaging-Service`) | none | `auth.events` (`auth.user.deleted`) |
| Object storage (`ObjectStorage/API-ObjectStorage`) | `object.events`: `object.started`, `object.file.created`, `object.file.updated`, `object.file.deleted`, `object.file.visibility.updated`, `object.user.data` | `auth.events` (`auth.user.deleted`), `lesson.events` (`lesson.file.attached`) |
| Exam (`exam/backend`) | `exam-created-stream`, `question-submitted-stream`, `question-deleted-stream`, `exam-paper-submitted-stream` | `examauthoring-stream`, `exam-paper-submitted-stream` (see known issues) |

### Example flow: deleting a user

1. The Auth service deletes the user and publishes `auth.user.deleted` on `auth.events`.
2. The Messaging service removes the user from its conversations. Its handler throws `MsgMinorError` if the `userId` is missing, so the message is acknowledged rather than retried forever.
3. The User service deletes the profile and its lesson data (`LessonService.deleteAllLessonData`, run inside the User service) through `Promise.allSettled`. If either part fails, it throws `MsgCriticalError`, so the broker keeps the message pending and retries it through the reclaim loop.
4. The Lesson service deletes all lessons by that author and publishes `lesson.lesson.deleted` with the list of removed lesson IDs.
5. The Object service receives the same `auth.user.deleted` and removes that user's files.

Steps 1–5 run in separate processes and databases. No service calls another service's database, and no service needs to know the others exist.

### Example flow: lesson lifecycle

When a lesson is created, `LessonOperations.storeLesson()` writes the lesson and its tags in a database transaction, then publishes `lesson.lesson.created`. The event is queued after the commit, so a failure to publish never rolls back the lesson. The publisher retries transient Redis failures (`retry: 3, retryTime: 1000`, with jitter), and gives up with a logged error if they persist.

## 4. Technical challenges addressed

- **Distributed delivery guarantees.** A message must not be lost if a consumer dies mid-handler, and must not be acknowledged before its effects are done. The heartbeat and `XAUTOCLAIM` loop handle this together. Consumers can be restarted or scaled without coordination.
- **Failure taxonomy.** Some failures should be dropped (a malformed user ID) and others should be retried (a database outage). `MsgMinorError` and `MsgCriticalError` make that choice explicit per handler.
- **Redis unavailability.** Services start before Redis is ready, and Redis restarts under the `restart: always` policy in `deployment/srcs/compose.yml`. Reconnection backoff prevents log spam and tight reconnect loops.
- **Throughput under bursts.** Lesson, object and exam operations can publish several events per request. Batching turns many small writes into one `MULTI`/`EXEC` round trip.
- **Shutdown correctness.** Each service's `shutdown()` hook must stop loops and close connections without leaking them. The library's `stop()` and `shutdown()` implement that for all three clients.
- **Cross-team contracts.** The services are developed by different people in separate repositories. A typed envelope `ApiEvent<T>` and documented event tables (`Backend-Lesson/docs/events.md`, `Backend_Auth-Service/events.md`) define the contract, so a change to a payload shows up as a type error at the consumer.

## 5. How it adds value

- **Six services get the same delivery semantics** from one library, so behaviour is consistent: the same retry rules, the same crash recovery, the same shutdown path.
- **Services stay decoupled.** A service can be deployed, restarted or replaced without the others being up, because events wait in the stream.
- **Less code per service.** Each service's `broker_provider.ts` is short (the Lesson one is about 95 lines, mostly handler registration and validation). The retry, reconnect and recovery code lives in one place.
- **Observable failures.** Log levels are configurable per service, and failed publishes can be routed to a handler.

## 6. Why it deserves Major status (2 points)

- **Not a wrapper.** The module implements its own concurrency model: three connections, a publish queue with batched transactions, a heartbeat, a single reclaim loop, and jittered backoff. These are the parts that are difficult to get right.
- **Not in the listed modules.** It is a custom library designed for this project and is not one of the subject's listed modules, which is what the "custom module" requirement asks for.
- **Substantial and used.** About 1,300 lines of source, used across six services, with an explicit contract for events.
- **Hard to test and easy to get wrong.** Correct behaviour depends on timing and on failure paths (a crash between `XREADGROUP` and `XACK`, a Redis restart mid-batch). These are exactly the cases a grader can check by stopping a service or Redis during a run.

## 7. Known limitations and issues

These are stated honestly so that they can be checked and, where possible, fixed.

- **Delivery is at-least-once.** A message can be processed twice (for example after a crash between the handler finishing and `XACK`). Handlers such as `deleteLessonsByAuthor` and `UserEventsConsumer.handleUserDeleted` are written to be safe when run twice.
- **No dead-letter queue.** A message that keeps failing with a non-`MsgMinorError` error is retried indefinitely. There is no built-in maximum attempt count.
- **Some consumers swallow errors.** The Lesson service's consumers catch every error and only log it. Those messages are acknowledged, so the broker's retry never runs for them. This is a choice made per handler, and it is not enforced by the library.
- **Exam stream mismatch.** The Exam backend publishes to `question-submitted-stream`, `question-deleted-stream`, `exam-created-stream` and `exam-paper-submitted-stream`, but consumes `examauthoring-stream`. The `exam.question.*` and `exam.created` events are therefore never received by the Exam service itself. The User service also consumes `exam.events`, which nothing publishes to.
- **Redis URL format.** The Lesson service builds `redisUrl` as `REDIS_HOST + ':' + REDIS_PORT`, without a `redis://` scheme. The Exam service's expression `process.env.REDIS_URL + ':' + process.env.REDIS_PORT || "redis://localhost:6379"` also has an operator-precedence problem: the fallback applies only if the concatenation is empty, which it never is. Both should be checked against the node-redis URL format.
- **Shutdown method naming.** The library exposes `Broker.shutdown()` and `Broker.disconnect()`. Some services call `shutdown()` and others call nothing. The library's own README still describes an older API and should be updated.
- **Tests.** The broker package's `npm test` only compiles the code. The behaviour described above has not yet been covered by automated tests.

## 8. Where to look

- Broker source and README: `Message-Broker` repository (`broker/`, `README.md`).
- Event contracts: `Backend-Lesson/docs/events.md`, `Backend_Auth-Service/events.md`, `exam/EVENTS.MD`.
- Service integrations: `providers/broker_provider.ts` in each service.
- Deployment: Redis service in `deployment/srcs/compose.yml`.
