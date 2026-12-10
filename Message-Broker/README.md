# Redis Streams Event Broker

A lightweight TypeScript toolkit for publishing and consuming typed events over [Redis Streams](https://redis.io/docs/latest/develop/data-types/streams/), built on the official [`redis`](https://www.npmjs.com/package/redis) Node.js client. It wraps Redis's consumer-group primitives (`XADD`, `XREADGROUP`, `XACK`, `XAUTOCLAIM`) in a small, typed API so services can publish domain events and react to them without hand-rolling connection management, retries, or stale-message recovery.

## Major Module: Redis Streams Event Broker

This whole project is submitted as the Major module.

**Why this module.** Event-driven communication between services is a core part of backend architecture, and Redis Streams gives it a durable log with consumer groups. Using the raw `redis` client for this means every service re-implements the same hard parts: batching, retries, at-least-once acknowledgement, crash recovery and graceful shutdown. This project packages those parts as one reusable, typed broker instead of a thin wrapper around a few commands.

**Technical challenges addressed.**

- **Connection lifecycle over three clients.** Publishing, consuming and reclaiming each use their own lazily opened Redis connection, so a slow write cannot block reads and a background scan cannot block either. Each client has a `reconnectStrategy` with linear backoff capped at a maximum and jittered by up to 30%, so the three clients do not hit a recovering Redis at the same instant (`broker/broker.ts`).
- **Batched, retried publishing.** `publish()` validates payloads by round-tripping them through JSON, queues them in memory, and drains the queue in `MULTI`/`EXEC` batches of up to 100. Failed writes are retried with jittered backoff, and a caller-supplied handler receives events that finally fail (`broker/publisher.ts`).
- **At-least-once consumption.** Messages are acknowledged with `XACK` only after every handler succeeds. While a slow handler runs, a heartbeat re-claims the message every `minIdleTime / 2` so it is not stolen. A single background reclaim loop uses `XAUTOCLAIM` to recover messages abandoned by crashed consumers (`broker/consumer.ts`).
- **Error semantics.** `MsgMinorError` means "log and acknowledge"; any other error means "leave pending and retry later". This lets handlers choose between dropping and redelivering without touching Redis directly.
- **Coordinated shutdown.** `stop()` drains the read loop and the reclaim loop, and `Broker.disconnect()` closes all three connections independently, so one failing connection does not leak the others.
- **Typed event contract.** An `ApiEvent<T>` envelope and per-event payload types give compile-time checking of both event type and payload across publisher and consumer.

**How it adds value.** Services get at-least-once delivery, crash recovery and reconnection without writing that machinery themselves. The typed API catches mismatched event shapes at compile time, and the logging and error classes make failures visible and controllable.

**Why it deserves Major status.** The module is about 1,300 lines of TypeScript across five files in `broker/`. It combines concurrency, failure recovery, distributed-systems semantics (consumer groups, pending entries, idle-time reclaiming) and public API design in one package. It is not a configuration wrapper: the publish queue, the heartbeat and reclaim loops, and the backoff logic each have to be correct under failure, and that is where most of the complexity lies.

## Contents

- [What's in this package](#whats-in-this-package)
- [Key Concepts](#key-concepts)
- [Requirements](#requirements)
- [Installation](#installation)
- [Quick Start](#quick-start)
- [Usage Guide](#usage-guide)
  - [Configure the broker](#configure-the-broker)
  - [Define your events](#define-your-events)
  - [Publish events](#publish-events)
  - [Consume events](#consume-events)
  - [Handling errors: MsgMinorError vs. other errors](#handling-errors-msgminorerror-vs-other-errors)
  - [Acknowledgement, heartbeats, and reclaiming](#acknowledgement-heartbeats-and-reclaiming)
  - [Logging](#logging)
  - [Graceful shutdown](#graceful-shutdown)
- [API Reference](#api-reference)
- [Known Limitations and Things to Watch For](#known-limitations-and-things-to-watch-for)

## What's in this package

| File           | Responsibility                                                                                                                                 |
| -------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| `config.ts`    | Shared `LOGLEVEL` enum used to control log verbosity everywhere else in the package.                                                           |
| `broker.ts`    | The `Broker` singleton — owns the three underlying Redis connections and the shared group/consumer identity.                                   |
| `event.ts`     | The `ApiEvent<T>` envelope type, plus an example event catalog (`LessonCreatedEvent`, etc.) showing the pattern to follow for your own events. |
| `publisher.ts` | `publish()` — queues, batches, and retries outgoing events.                                                                                    |
| `consumer.ts`  | `consume(stream)` — reads a stream, routes events to your handlers, acknowledges them, and reclaims ones that were never finished.             |

## Key Concepts

Before diving into usage, it helps to understand five ideas this package is built around.

### 1. One `Broker`, three connections

`broker.ts` exports a single, ready-made instance (`export default new Broker()`) rather than the `Broker` class itself — you can't construct your own. Every part of your app that imports `Broker` shares the same object, the same Redis credentials, and the same consumer-group identity (`group` + `consumer` name). Internally it lazily opens **three** separate Redis connections the first time they're needed:

- a **consumer** connection, for reading new messages (`XREADGROUP`)
- a **publisher** connection, for writing messages (`XADD`)
- a **reclaim** connection, dedicated to scanning for and recovering abandoned messages (`XAUTOCLAIM`)

Separate connections mean a slow publish can't block message consumption, and the background reclaim scan can't block either.

### 2. Streams & consumer groups, in a nutshell

A Redis **stream** is an append-only log identified by a key (e.g. `"lessons-stream"`). A **consumer group** is a named cursor over that log shared by one or more **consumers** (identified by name), so a set of worker processes can divide the work: each message is delivered to exactly one consumer in the group, and stays in that consumer's **pending entries list (PEL)** until it's acknowledged (`XACK`). This package's `group` and `consumer` config values map directly onto these two Redis concepts.

### 3. Typed events

Every message on a stream is an `ApiEvent<T>`:

```ts
export interface ApiEvent<T> {
  type: string;
  payload: T;
}
```

`event.ts` shows the intended pattern: extend `ApiEvent<...>` with a concrete payload shape and a literal `type`, e.g. `LessonCreatedEvent`. Define one interface per event your app emits, union them together (`LessonEvent`), and both publishers and consumers get compile-time checking on the `payload` shape.

### 4. Publishing is batched, queued, and retried

Calling `publish()` doesn't write to Redis synchronously — it validates the payload is JSON-safe and pushes the message onto an in-memory queue. A background loop drains that queue in batches of up to 100, writing each batch as a single Redis `MULTI`/`EXEC` (one round trip for up to 100 messages). Any message whose write fails is retried with jittered backoff, up to a configurable number of times, before giving up.

### 5. Consuming is at-least-once, with automatic recovery

Reading a message doesn't remove it from the stream — it only marks it _pending_ for your consumer. `consume()` only calls `XACK` once your handlers finish successfully. If your process crashes (or a handler throws) before that happens, the message stays pending, and a background reclaim loop automatically picks it back up later via `XAUTOCLAIM` and retries it — no message is silently lost because a worker died mid-processing. See [Acknowledgement, heartbeats, and reclaiming](#acknowledgement-heartbeats-and-reclaiming) below for the full mechanics.

## Requirements

- **Node.js 18+**
- **Redis 6.2+** (the reclaim loop relies on `XAUTOCLAIM`, added in Redis 6.2)
- The [`redis`](https://www.npmjs.com/package/redis) npm package — the examples in this document were type-checked against `redis@^6.2`, the current release at time of writing
- A TypeScript setup that resolves `.js`-suffixed relative imports to `.ts` files — i.e. `"module"` and `"moduleResolution"` set to `NodeNext` (or `Node16`) in `tsconfig.json`, with `"type": "module"` in `package.json`. The source files import each other as `./broker.js`, `./config.js`, etc. even though the files are `.ts` — that's the standard Node ESM convention, not a typo.

> [!NOTE]
> `LOGLEVEL` is declared as a `const enum`. If your build pipeline uses `isolatedModules` (common with esbuild, SWC, Babel, and most bundler-based toolchains), make sure it's configured to support `const enum`, or switch this one export to a regular `enum` in your own copy.

## Installation

Install the one runtime dependency:

```bash
npm install redis
```

Then add `broker.ts`, `config.ts`, `consumer.ts`, `event.ts`, and `publisher.ts` to your project — as plain local source files, or as an internal/workspace package, depending on how your repo is organized.

## Quick Start

```ts
import Broker from "./broker.js";
import { consume } from "./consumer.js";
import { publish } from "./publisher.js";
import { LOGLEVEL } from "./config.js";
import type { LessonCreatedEvent } from "./event.js";

// 1. Configure the broker once, at startup, before publishing or consuming.
Broker.init({
  redisUrl: process.env.REDIS_URL ?? "redis://localhost:6379",
  group: "lessons-service", // consumer group name
  consumer: `worker-${process.pid}`, // this process's identity within the group
  logLevel: LOGLEVEL.INFO,
});

// 2. Start consuming a stream.
const lessonsConsumer = consume("lessons-stream")
  .on("lesson.created", async (event) => {
    console.log("new lesson:", event.payload);
  })
  .on("lesson.deleted", async (event) => {
    console.log("lesson removed:", event.payload.lessonId);
  });

lessonsConsumer.start(); // runs in the background; don't await it here

// 3. Publish an event from anywhere in your app.
const event: LessonCreatedEvent = {
  type: "lesson.created",
  payload: {
    lessonId: "abc123",
    authorId: "user-42",
    title: "Intro to Redis Streams",
  },
};
publish("lessons-stream", event);

// 4. Shut down cleanly.
process.on("SIGTERM", async () => {
  lessonsConsumer.stop();
  await Broker.disconnect();
  process.exit(0);
});
```

## Usage Guide

### Configure the broker

`Broker.init()` accepts a partial config and merges it onto the shared singleton — call it once, before your first `publish()` or `consume(...).start()`:

```ts
Broker.init({
  redisUrl: "redis://localhost:6379",
  redisUsername: "default", // optional
  redisPassword: "secret", // optional
  group: "lessons-service",
  consumer: "worker-1",
  logLevel: LOGLEVEL.INFO,
  reconnectTime: 1000 //ms      optional Waiting time before retrying connection to redis (increment each retry)
  reconnectMaxTime: 10000 //ms  optional Max waiting time
});
```

`redisUrl`, `group`, and `consumer` are required — `connect()` throws if any is missing. Because the broker is a singleton, **one process has one group and one consumer identity**. If you need to consume multiple streams from the same process, that's fine — call `consume()` once per stream; they'll all share the same group/consumer name, which is normal, since Redis tracks consumer-group state per-stream anyway.

### Define your events

Follow the pattern in `event.ts`:

```ts
export interface LessonCreatedEvent extends ApiEvent<{
  lessonId: string;
  authorId: string;
  title?: string;
  description?: string;
}> {
  type: "lesson.created";
}
```

Add one interface per event type, then union them (`type LessonEvent = LessonCreatedEvent | ...`) so you have a single type to reach for whenever you want to accept "any event this service knows about."

### Publish events

```ts
publish(stream, event, options?);
```

- **`stream`** — the Redis stream key to write to.
- **`event`** — an `ApiEvent<T>`; typing it as a specific event (like `LessonCreatedEvent`) gets you checking on both `type` and `payload` together.
- **`options.retry`** — number of retry attempts per message if the write fails (default `5`).
- **`options.retryTime`** — base delay in ms between retries; each retry adds up to 30% random jitter on top, to avoid a thundering herd (default `1000`).
- **`options.handler`** — called with `(event, error)` if a message ultimately fails after all retries are exhausted.

```ts
publish("lessons-stream", event, {
  retry: 3,
  retryTime: 2000,
  handler: (evt, err) => {
    // send to your own dead-letter store, alert, etc.
    console.error(`giving up on ${evt.type}`, err);
  },
});
```

> [!WARNING]
> If a publish exhausts its retries and you **don't** pass a `handler`, the failure is silent — nothing is logged. Always pass a `handler` in production if you need visibility into permanently failed publishes.

The payload is round-tripped through `JSON.parse(JSON.stringify(payload))` before queuing, both to guarantee it's storable as a Redis Stream field and to catch problems early. Circular references or `BigInt` values will trigger `options.handler` (or a logged error, if you didn't pass one); values like `undefined` or functions are silently dropped by `JSON.stringify` rather than raising an error, so keep payloads to plain, serializable data.

### Consume events

```ts
const c = consume("lessons-stream")
  .on("lesson.created", async (event) => {
    /* ... */
  })
  .on("lesson.updated", async (event) => {
    /* ... */
  })
  .reclaim(60_000, 5_000); // optional: minIdleTime, sleepTime — see below

c.start();
c.stop();
```

- **`.on(eventType, handler)`** registers an async handler for one event type. Call it multiple times for the same type to register several handlers (they all run concurrently), or for different types. Chainable. Publishing an event type with no registered handler isn't an error — it's logged at `WARN` and the message is still acknowledged normally.
- **`.reclaim(minIdleTime, sleepTime)`** tunes the background recovery loop (defaults: `60000`ms idle before a message is considered abandoned, `5000`ms sleep between full scan passes). Chainable.
- **`.start()`** begins reading (creating the consumer group first, with `MKSTREAM`, if it doesn't exist yet). It returns a promise that only resolves once `.stop()` has fully taken effect — call it without `await` to run in the background, and hold on to the returned promise if you need to know later when shutdown has completed.
- **`.stop()`** requests a graceful shutdown. Because the read loop blocks for up to 5 seconds waiting on new messages, actual shutdown can take a few seconds.

Inside a handler, the event arrives typed as `ApiEvent<any>` — cast it to your specific event type to get payload typing:

```ts
.on("lesson.created", async (event) => {
  const { lessonId, title } = (event as LessonCreatedEvent).payload;
  // ...
})
```

Messages whose payload fails to `JSON.parse` are logged and acknowledged immediately — there's no point retrying a message that will never parse.

### Handling errors: MsgMinorError vs. other errors

Every handler registered for an event type runs, even if one of them throws — but _what_ a handler throws changes what happens to the message:

| Thrown                                    | Effect                                                                                                                                 |
| ----------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| `MsgMinorError`                           | Logged, then ignored. The message is still acknowledged, as long as no other handler for the same event throws something more serious. |
| Anything else (including a plain `Error`) | The whole dispatch is treated as a failure. The message is **not** acknowledged, and will be retried later by the reclaim loop.        |

Use `MsgMinorError` for failures you've already handled or logged and don't want retried; let anything else propagate for failures you want Redis to redeliver.

```ts
.on("lesson.created", async (event) => {
  try {
    await sendWelcomeEmail(event.payload.authorId);
  } catch (err) {
    // Not worth blocking/retrying the whole message over a notification email.
    throw new MsgMinorError(`welcome email failed: ${err}`);
  }

  await db.lessons.insert(event.payload); // an uncaught error here IS retried
})
```

> [!WARNING]
> There's no built-in maximum redelivery count or dead-letter queue on the consume side. A message that keeps causing a non-`MsgMinorError` failure will be retried **indefinitely** by the reclaim loop. If you need a "give up after N attempts" policy, track attempt counts yourself (e.g. in the payload or a side table) and throw `MsgMinorError` once you've exceeded it.

### Acknowledgement, heartbeats, and reclaiming

This is the part that makes the consumer resilient to crashes and slow handlers, so it's worth walking through once:

1. `consume(stream).start()` reads new messages with `XREADGROUP` and hands each to your registered handlers.
2. While a handler is running, a **heartbeat** re-claims that specific message for itself (`XCLAIM` with idle time `0`) every `minIdleTime / 2` ms. This resets its idle timer, so a handler that's simply _slow_ — not dead — won't have its in-flight message stolen by the reclaim loop.
3. On success, the message is acknowledged (`XACK`) and the heartbeat stops.
4. On a critical failure (or a crash, where no `XACK` is ever sent), the message just sits in the pending entries list.
5. A separate background loop calls `XAUTOCLAIM` every `sleepTime` ms, claiming any message that's been idle longer than `minIdleTime` — i.e. abandoned by whichever consumer had it — and reprocesses it through the same handler pipeline.

```mermaid
flowchart LR
    P[publish] --> Q[publisher queue]
    Q -->|MULTI + XADD, batched| S[(Redis Stream)]
    S -->|XREADGROUP| C[consumer loop]
    C --> R[EventRouter.dispatch]
    R -->|all handlers ok| A[XACK]
    R -->|critical error or crash| PEL[pending entries list]
    PEL -->|idle past minIdleTime| AC[XAUTOCLAIM]
    AC --> C
```

### Logging

`LOGLEVEL` is a numeric threshold: a message prints only when the configured level is **less than or equal to** that message's severity — so a lower configured number means more verbose output.

| Level            | Value | Shows                                                      |
| ---------------- | ----- | ---------------------------------------------------------- |
| `LOGLEVEL.DEBUG` | 1     | Everything, including raw error objects                    |
| `LOGLEVEL.INFO`  | 2     | Connection/lifecycle/publish-success logs, and above       |
| `LOGLEVEL.WARN`  | 3     | Warnings (e.g. "consumer group already exists"), and above |
| `LOGLEVEL.ERROR` | 4     | Only errors                                                |

Set it via `Broker.init({ logLevel: LOGLEVEL.WARN })`, or change it at any time with `Broker.setLogLevel(LOGLEVEL.WARN)`. The default (`0`, i.e. unset) logs everything — even more verbose than `DEBUG`.

### Graceful shutdown

```ts
const running = lessonsConsumer.start(); // don't await yet — let it run in the background

// ... later, e.g. in a SIGTERM handler ...
lessonsConsumer.stop();
await running; // resolves once the consumer has fully stopped
await Broker.disconnect(); // closes all three Redis connections
```

`Broker.disconnect()` attempts to `quit()` all three clients independently, so one failing to close doesn't prevent the others from being cleaned up.

## API Reference

### `broker.ts`

| Export                                                                 | Signature                                                                     |
| ---------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| `default`                                                              | The shared `Broker` singleton (the `Broker` class itself is not exported)     |
| `BrokerConfig`                                                         | `{ group?, consumer?, redisUrl?, redisUsername?, redisPassword?, logLevel? }` |
| `Broker.init`                                                          | `(config: Partial<BrokerConfig>) => void`                                     |
| `Broker.connect`                                                       | `() => Promise<void>`                                                         |
| `Broker.disconnect`                                                    | `() => Promise<void>`                                                         |
| `Broker.getConsumerClient` / `getPublisherClient` / `getReclaimClient` | `() => Promise<RedisClientType>` — lazily connects if needed                  |
| `Broker.getGroup` / `getConsumer` / `getLogLevel`                      | `() => string / string / number`                                              |
| `Broker.setLogLevel`                                                   | `(level: number) => void`                                                     |

### `config.ts`

| Export     | Signature                                                 |
| ---------- | --------------------------------------------------------- |
| `LOGLEVEL` | `const enum { DEBUG = 1, INFO = 2, WARN = 3, ERROR = 4 }` |

### `event.ts`

| Export                                                             | Signature                                       |
| ------------------------------------------------------------------ | ----------------------------------------------- |
| `ApiEvent<T>`                                                      | `{ type: string; payload: T }`                  |
| `LessonCreatedEvent` / `LessonUpdatedEvent` / `LessonDeletedEvent` | Example events — use as a template for your own |
| `LessonEvent`                                                      | Union of the three example events               |

### `consumer.ts`

| Export             | Signature                                                                                             |
| ------------------ | ----------------------------------------------------------------------------------------------------- |
| `consume`          | `(stream: string) => { on, reclaim, start, stop }`                                                    |
| `EventHandler`     | `(event: ApiEvent<any>) => Promise<void>`                                                             |
| `MsgMinorError`    | `Error` subclass — logged, doesn't block acknowledgement                                              |
| `MsgCriticalError` | `Error` subclass — thrown internally when dispatch fails; not typically thrown from your own handlers |

`consume()`'s returned object:

| Method     | Signature                                    | Returns                                    |
| ---------- | -------------------------------------------- | ------------------------------------------ |
| `.on`      | `(eventType: string, handler: EventHandler)` | itself, chainable                          |
| `.reclaim` | `(minIdleTime: number, sleepTime: number)`   | itself, chainable                          |
| `.start`   | `() => Promise<void>`                        | a promise that resolves once fully stopped |
| `.stop`    | `() => void`                                 | —                                          |

### `publisher.ts`

| Export                 | Signature                                                                                                                                                                         |
| ---------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `publish<T>`           | `(stream: string, event: ApiEvent<T>, options?: PublishOptions) => void`                                                                                                          |
| `PublishOptions`       | `{ retry?: number; retryTime?: number; handler?: PublishFailurHandler }`                                                                                                          |
| `PublishFailurHandler` | `(event: ApiEvent<any>, error: Error) => void \| Promise<void>`                                                                                                                   |
| `PublishMsg`           | Class backing the internal publish queue; you won't normally construct this directly                                                                                              |
| `createPublisher`      | `() => { add }` — the factory used internally to build the module's shared publisher; also exported for advanced cases where you want an isolated queue instead of the shared one |

## Known Limitations and Things to Watch For

A few things worth knowing before relying on this in production (found by reading and compiling the source, not guessed):

- **Publishing is at-least-once, not exactly-once.** If the connection drops after Redis has already persisted a batch but before your process receives confirmation, the batch is retried automatically — which can duplicate messages on the stream. Design consumers to be idempotent if this matters for your use case (e.g. dedupe on an ID in the payload).
- **No dead-letter queue on the consume side.** As noted above, messages that keep failing with non-`MsgMinorError` errors are retried forever by the reclaim loop.
- **Silent failure on exhausted publish retries with no `handler`.** See the warning under [Publish events](#publish-events).
- **Payloads must be plain, JSON-serializable data** — no circular references, `BigInt`, functions, or `undefined` values you rely on being preserved.

## TODO

- add trimming logic
