import type { RedisClientType } from "redis";
import Broker from "./broker.js";
import type { ApiEvent } from "./event.js";
import { LOGLEVEL, positiveMs } from "./config.js";

export type EventHandler = (event: ApiEvent<any>) => Promise<void>;

export class MsgMinorError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "MsgMinorError";
  }
}

export class MsgCriticalError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "MsgCriticalError";
  }
}

class EventRouter {
  private handlers: Map<string, EventHandler[]> = new Map();

  on(eventType: string, handler: EventHandler) {
    const handlerList = this.handlers.get(eventType) ?? [];
    handlerList.push(handler);
    this.handlers.set(eventType, handlerList);
    return this;
  }

  async dispatch(event: ApiEvent<any>) {
    const handlers = this.handlers.get(event.type) ?? [];

    if (handlers.length === 0) {
      if (Broker.getLogLevel() <= LOGLEVEL.WARN) {
        console.warn(`No handlers registered for event type: ${event.type}`);
      }
      return;
    }

    const results = await Promise.allSettled(
      handlers.map((handler) => handler(event)),
    );

    for (const result of results) {
      if (result.status === "rejected") {
        if (Broker.getLogLevel() <= LOGLEVEL.ERROR) {
          console.error(
            `Error handling event of type ${event.type}:`,
            result.reason,
          );
        }

        if (Broker.getLogLevel() <= LOGLEVEL.DEBUG) {
          console.debug("Error: ", result.reason);
        }

        if (result.reason instanceof MsgMinorError) {
          continue;
        } else {
          throw new MsgCriticalError(
            `Critical error handling event of type ${event.type}: ${result.reason}`,
          );
        }
      }
    }
  }
}

const STOP = Symbol("stop");

export function consume(stream: string) {
  const router = new EventRouter();

  let running: Promise<void> | null = null; // the ONE consumer loop
  let reclaimLoop: Promise<void> | null = null; // the ONE reclaim loop

  let reclaimConfig = { minIdleTime: 60000, sleepTime: 5000 }; // Default reclaim configuration

  // Wait between two attempts while Redis is unreachable:
  // retryTime * failures, capped at retryMaxTime
  let backoffConfig = { retryTime: 1000, retryMaxTime: 10000 };

  let stopped = false;
  let stopPromise: Promise<void> | null = null;

  // Everything that can wait for a long time registers a waker here so stop()
  // can interrupt it.
  const wakers = new Set<() => void>();

  const currentLoops = (): Promise<void>[] =>
    [running, reclaimLoop].filter((p): p is Promise<void> => Boolean(p));

  const sleep = (ms: number) =>
    new Promise<void>((resolve) => {
      if (stopped) return resolve();

      const done = () => {
        clearTimeout(timer);
        wakers.delete(done);
        resolve();
      };

      const timer = setTimeout(done, ms);
      wakers.add(done);
    });

  // Resolves with STOP as soon as stop() is called, even if `promise` never settles.
  const guard = <T>(promise: Promise<T>): Promise<T | typeof STOP> =>
    new Promise((resolve, reject) => {
      if (stopped) {
        promise.catch(() => {});
        return resolve(STOP);
      }

      const onStop = () => resolve(STOP);
      wakers.add(onStop);

      promise.then(
        (value) => {
          wakers.delete(onStop);
          resolve(value);
        },
        (error) => {
          wakers.delete(onStop);
          reject(error);
        },
      );
    });

  const backoffDelay = (failures: number) => {
    const base = Math.min(
      backoffConfig.retryTime * failures,
      backoffConfig.retryMaxTime,
    );

    // jitter: -30% max
    return Math.max(1, Math.round(base * (0.7 + Math.random() * 0.3)));
  };

  const stopConsumer = async (): Promise<void> => {
    if (stopped && stopPromise) {
      return stopPromise;
    }

    if (stopped) {
      await Promise.allSettled(currentLoops());
      return;
    }

    stopped = true;

    for (const wake of [...wakers]) {
      wake();
    }
    wakers.clear();

    if (Broker.getLogLevel() <= LOGLEVEL.INFO) {
      console.log(`Stopping consumer for stream ${stream}...`);
    }

    stopPromise = Promise.allSettled(currentLoops()).then(() => {
      stopPromise = null;
    });

    await stopPromise;
  };

  const processMsg = async (
    redis: RedisClientType,
    stream: string,
    message: any,
    router: EventRouter,
  ) => {
    if (Broker.getLogLevel() <= LOGLEVEL.INFO) {
      console.log(
        `Received message: ${message.id} - ${JSON.stringify(message.message)}`,
      );
    }

    let event: ApiEvent<any>;

    try {
      event = {
        type: message.message.type,
        payload: JSON.parse(message.message.payload),
      };
    } catch (error) {
      if (Broker.getLogLevel() <= LOGLEVEL.ERROR) {
        console.error(`Error parsing message ${message.id}:`);
      }

      if (Broker.getLogLevel() <= LOGLEVEL.DEBUG) {
        console.log("Error: ", error);
      }

      try {
        await redis.xAckDel(stream, Broker.getGroup(), message.id, "ACKED");
      } catch (ackError) {
        if (Broker.getLogLevel() <= LOGLEVEL.DEBUG) {
          console.log("Error acking malformed message: ", ackError);
        }
      }

      return;
    }

    const heartbeat = setInterval(() => {
      void redis
        .xClaim(stream, Broker.getGroup(), Broker.getConsumer(), 0, message.id)
        .then(() => {
          if (Broker.getLogLevel() <= LOGLEVEL.DEBUG) {
            console.log(`Heartbeat sent for message ${message.id}`);
          }
        })
        .catch((error) => {
          if (Broker.getLogLevel() <= LOGLEVEL.ERROR) {
            console.error(`Error sending heartbeat for message ${message.id}:`);
          }

          if (Broker.getLogLevel() <= LOGLEVEL.DEBUG) {
            console.log("Error: ", error);
          }
        });
    }, reclaimConfig.minIdleTime / 2);

    try {
      await router.dispatch(event);
      await redis.xAckDel(stream, Broker.getGroup(), message.id, "ACKED");
    } catch (error) {
      if (Broker.getLogLevel() <= LOGLEVEL.ERROR) {
        console.error(`Error processing message ${message.id}`);
      }

      if (Broker.getLogLevel() <= LOGLEVEL.DEBUG) {
        console.log("Error: ", error);
      }
    } finally {
      clearInterval(heartbeat);
    }
  };

  const reclaimMessages = async (minIdleTime: number, sleepTime: number) => {
    let cursor = "0";
    let failures = 0;

    while (!stopped) {
      let scanning = false; // true while there are more pages to scan right now

      try {
        const redis = await guard(Broker.getReclaimClient());
        if (redis === STOP) break;

        if (!Broker.isReady(redis)) {
          throw new Error("Redis reclaim client is not ready");
        }

        const result = await guard(
          redis.xAutoClaim(
            stream,
            Broker.getGroup(),
            Broker.getConsumer(),
            minIdleTime,
            cursor,
            {
              COUNT: 10,
            },
          ),
        );

        if (result === STOP) break;

        failures = 0; // Redis answered: reset the backoff

        cursor = result.nextId;
        scanning = cursor !== "0" && cursor !== "0-0";

        if (result.messages && result.messages.length > 0) {
          if (Broker.getLogLevel() <= LOGLEVEL.INFO) {
            console.log(
              `Reclaimed ${result.messages.length} messages from stream ${stream}`,
            );
          }

          for (const message of result.messages) {
            await processMsg(redis, stream, message, router);
          }
        }
      } catch (error) {
        failures += 1;
        cursor = "0"; // restart the scan from the beginning

        const delay = backoffDelay(failures);

        if (Broker.getLogLevel() <= LOGLEVEL.ERROR) {
          console.error(
            `Error reclaiming messages, retry #${failures} in ${delay}ms`,
          );
        }

        if (Broker.getLogLevel() <= LOGLEVEL.DEBUG) {
          console.log("Error: ", error);
        }

        await sleep(delay);
        continue;
      }

      if (!scanning) {
        await sleep(sleepTime);
      }
    }
  };

  const startReclaim = () => {
    if (reclaimLoop) return; // never more than one reclaim loop

    reclaimLoop = reclaimMessages(
      reclaimConfig.minIdleTime,
      reclaimConfig.sleepTime,
    )
      .catch((error) => {
        if (Broker.getLogLevel() <= LOGLEVEL.ERROR) {
          console.error(`Error reclaiming messages`);
        }

        if (Broker.getLogLevel() <= LOGLEVEL.DEBUG) {
          console.log("Error: ", error);
        }
      })
      .finally(() => {
        reclaimLoop = null;
      });
  };

  // Create the consumer group if it doesn't exist
  const ensureGroup = async (redis: RedisClientType) => {
    try {
      await redis.xGroupCreate(stream, Broker.getGroup(), "0", {
        MKSTREAM: true,
      });

      if (Broker.getLogLevel() <= LOGLEVEL.INFO) {
        console.log(`Consumer group ${Broker.getGroup()} created`);
      }
    } catch (error: unknown) {
      if (error instanceof Error && error.message.includes("BUSYGROUP")) {
        // Normal on every (re)start of the loop: debug only, it is not a warning
        if (Broker.getLogLevel() <= LOGLEVEL.DEBUG) {
          console.log(`Consumer group ${Broker.getGroup()} already exists`);
        }
      } else {
        if (Broker.getLogLevel() <= LOGLEVEL.ERROR) {
          console.error(`Error creating consumer group ${Broker.getGroup()}`);
        }

        if (Broker.getLogLevel() <= LOGLEVEL.DEBUG) {
          console.log("Error: ", error);
        }

        throw error;
      }
    }
  };

  const run = async () => {
    let failures = 0; // consecutive failures, reset as soon as Redis answers a read

    while (!stopped) {
      try {
        const redis = await guard(Broker.getConsumerClient());
        if (redis === STOP) break;

        if (!Broker.isReady(redis)) {
          throw new Error("Redis consumer client is not ready");
        }

        if ((await guard(ensureGroup(redis))) === STOP) break;

        startReclaim();

        while (!stopped) {
          // Consume messages from the stream
          const messages = await guard(
            redis.xReadGroup(
              Broker.getGroup(),
              Broker.getConsumer(),
              [{ key: stream, id: ">" }],
              {
                COUNT: 10,
                BLOCK: 5000,
              },
            ),
          );

          if (messages === STOP) break;

          failures = 0; // Redis answered (even with "no message"): reset the backoff

          if (!messages) {
            continue;
          }

          for (const streamData of messages) {
            for (const message of streamData.messages) {
              await processMsg(redis, stream, message, router);
            }
          }
        }
      } catch (error) {
        failures += 1;

        const delay = backoffDelay(failures);

        if (Broker.getLogLevel() <= LOGLEVEL.ERROR) {
          console.error(
            `Redis broker unavailable, consumer loop retry #${failures} in ${delay}ms`,
          );
        }

        if (Broker.getLogLevel() <= LOGLEVEL.DEBUG) {
          console.log("Error: ", error);
        }

        await sleep(delay);
      }
    }

    if (Broker.getLogLevel() <= LOGLEVEL.INFO) {
      console.log(`Consumer for stream ${stream} stopped.`);
    }
  };

  const api = {
    on: (eventType: string, eventHandler: EventHandler) => {
      router.on(eventType, eventHandler);
      return api;
    },

    reclaim: (minIdleTime: number, sleepTime: number) => {
      reclaimConfig = {
        minIdleTime: positiveMs(minIdleTime, reclaimConfig.minIdleTime),
        sleepTime: positiveMs(sleepTime, reclaimConfig.sleepTime),
      };
      return api;
    },

    // Wait between attempts while Redis is unreachable:
    // retryTime, 2x, 3x ... capped at retryMaxTime
    backoff: (retryTime: number, retryMaxTime: number) => {
      backoffConfig = {
        retryTime: positiveMs(retryTime, backoffConfig.retryTime),
        retryMaxTime: positiveMs(retryMaxTime, backoffConfig.retryMaxTime),
      };
      return api;
    },

    /**
     * Starts the consumer loop in the background.
     *
     * This resolves quickly and does NOT block if Redis is down.
     * The loop retries automatically until Redis becomes available.
     */
    start: async (): Promise<void> => {
      if (Broker.isShutdown()) {
        if (Broker.getLogLevel() <= LOGLEVEL.WARN) {
          console.warn(
            `Consumer for stream ${stream} cannot start because broker is shut down`,
          );
        }
        return;
      }

      // A previous stop() may still be winding down: wait for it, so loops never overlap.
      while ((running || reclaimLoop) && stopped) {
        await Promise.allSettled(currentLoops());
      }

      if (running) {
        if (Broker.getLogLevel() <= LOGLEVEL.WARN) {
          console.warn(`Consumer for stream ${stream} is already running`);
        }
        return;
      }

      stopped = false;
      stopPromise = null;

      running = run().finally(() => {
        running = null;
      });
    },

    /**
     * Stops consumer + reclaim loops cleanly.
     */
    stop: stopConsumer,
  };

  // Register with global broker lifecycle.
  // Broker.start() can start this consumer.
  // Broker.stop() can stop this consumer.
  Broker.registerStart(() => api.start());
  Broker.registerStop(() => api.stop());

  return api;
}
