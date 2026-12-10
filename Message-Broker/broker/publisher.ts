import Broker from "./broker.js";
import { LOGLEVEL, positiveMs } from "./config.js";
import type { ApiEvent } from "./event.js";

export type PublishFailurHandler = (
  event: ApiEvent<any>,
  error: Error,
) => void | Promise<void>;

export class PublishMsg {
  stream: string;
  event: ApiEvent<any>;
  retry: number = 0;
  retryTime: number = 0;
  handler?: PublishFailurHandler;

  constructor({
    stream,
    event,
    retry = 5,
    retryTime = 1000, // ms
    handler,
  }: {
    stream: string;
    event: ApiEvent<any>;
    retry?: number;
    retryTime?: number;
    handler?: PublishFailurHandler;
  }) {
    this.stream = stream;
    this.event = event;
    this.retry = retry;
    this.retryTime = retryTime;
    this.handler = handler;
  }
}

export interface PublishOptions {
  retry?: number;
  retryTime?: number;
  handler?: PublishFailurHandler;
}

export interface PublisherConfig {
  reconnectTime?: number; // ms, base delay between attempts when Redis is unreachable
  reconnectMaxTime?: number; // ms, upper bound of that delay

  // Useful if you create custom publishers and do not want global lifecycle registration.
  autoRegister?: boolean;
}

export function createPublisher(initialConfig: PublisherConfig = {}) {
  const config = {
    reconnectTime: 1000,
    reconnectMaxTime: 10000,
    autoRegister: true,
    ...initialConfig,
  };

  const queue: PublishMsg[] = [];

  const STOP = Symbol("stop");
  const wakers = new Set<() => void>();

  let stopped = false;
  let running = false; // true while the single publish loop is active
  let loop: Promise<void> | null = null;
  let timer: ReturnType<typeof setTimeout> | undefined; // pending broker-retry timer
  let failures = 0; // consecutive broker failures, reset on success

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

  const nextDelay = () => {
    const base = Math.min(
      config.reconnectTime * Math.max(1, failures),
      config.reconnectMaxTime,
    );

    // jitter: -30% max
    return Math.max(1, Math.round(base * (0.7 + Math.random() * 0.3)));
  };

  const wake = () => {
    if (stopped || running || timer) return;

    running = true;

    loop = run().finally(() => {
      running = false;
      loop = null;
    });
  };

  const scheduleBrokerRetry = () => {
    if (stopped || timer || queue.length === 0) return;

    const delay = nextDelay();

    if (Broker.getLogLevel() <= LOGLEVEL.INFO) {
      console.log(
        `Redis publisher unavailable, retry #${failures} in ${delay}ms (${queue.length} pending)`,
      );
    }

    timer = setTimeout(() => {
      timer = undefined;
      wake();
    }, delay);
  };

  const handleResults = (batch: PublishMsg[], results: unknown[]) => {
    results.forEach((result, i) => {
      const msg = batch[i];

      if (result instanceof Error) {
        // If we are stopping, preserve the message instead of scheduling new work.
        if (stopped) {
          queue.push(msg);
          return;
        }

        if (msg.retry > 0) {
          msg.retry -= 1;

          // add jitter to avoid thundering herd
          const jitterDelay =
            msg.retryTime + Math.random() * 0.3 * msg.retryTime;

          setTimeout(() => {
            if (stopped) {
              queue.push(msg);
              return;
            }

            queue.push(msg);
            wake(); // no-op if loop running / backoff pending
          }, jitterDelay);
        } else if (msg.handler) {
          Promise.resolve(msg.handler(msg.event, result)).catch(
            (handlerError) => {
              if (Broker.getLogLevel() <= LOGLEVEL.ERROR) {
                console.error(
                  `Error in publish failure handler for ${msg.event.type}`,
                );
              }

              if (Broker.getLogLevel() <= LOGLEVEL.DEBUG) {
                console.log("Error: ", handlerError);
              }
            },
          );
        }
      } else if (Broker.getLogLevel() <= LOGLEVEL.INFO) {
        console.log(`Published ${msg.event.type}`);
      }
    });
  };

  const run = async (): Promise<void> => {
    try {
      while (!stopped && queue.length > 0) {
        const redis = await guard(Broker.getPublisherClient());
        if (redis === STOP) break;

        if (!Broker.isReady(redis)) {
          throw new Error("Redis publisher client is not ready");
        }

        const batch = queue.splice(0, 100); // take up to 100 at once

        try {
          const multi = redis.multi();

          for (const msg of batch) {
            multi.xAdd(msg.stream, "*", {
              type: msg.event.type,
              payload: JSON.stringify(msg.event.payload),
            });
          }

          const execPromise = multi.exec(); // ONE round-trip for the whole batch

          const result = await guard(execPromise);

          if (result === STOP) {
            // Stop was requested while the batch was in flight.
            // Wait for the actual Redis result to avoid losing the batch.
            const settled = await Promise.allSettled([execPromise]);

            if (settled[0].status === "fulfilled") {
              failures = 0;
              handleResults(batch, settled[0].value as unknown[]);
            } else {
              queue.unshift(...batch);
            }

            break;
          }

          failures = 0; // broker answered: reset backoff
          handleResults(batch, result as unknown[]);
        } catch (error) {
          // Put the batch back, in order.
          queue.unshift(...batch);
          throw error;
        }
      }
    } catch (error) {
      failures += 1;

      if (!stopped) {
        if (Broker.getLogLevel() <= LOGLEVEL.ERROR) {
          console.error(
            "Redis broker unavailable, retrying pending publishes later",
          );
        }

        if (Broker.getLogLevel() <= LOGLEVEL.DEBUG) {
          console.log("Error: ", error);
        }

        scheduleBrokerRetry();
      } else {
        if (Broker.getLogLevel() <= LOGLEVEL.DEBUG) {
          console.log("Publisher stopped with error: ", error);
        }
      }
    }
  };

  const stopPublisher = async (): Promise<void> => {
    if (stopped && !loop && !timer) {
      return;
    }

    stopped = true;

    for (const wake of [...wakers]) {
      wake();
    }
    wakers.clear();

    if (timer) {
      clearTimeout(timer);
      timer = undefined;
    }

    if (loop) {
      await loop.catch(() => {});
    }
  };

  const api = {
    init: (newConfig: PublisherConfig = {}) => {
      config.reconnectTime = positiveMs(
        newConfig.reconnectTime,
        config.reconnectTime,
      );

      config.reconnectMaxTime = positiveMs(
        newConfig.reconnectMaxTime,
        config.reconnectMaxTime,
      );
    },

    start: () => {
      if (Broker.isShutdown()) {
        if (Broker.getLogLevel() <= LOGLEVEL.WARN) {
          console.warn("Publisher cannot start because broker is shut down");
        }
        return;
      }

      stopped = false;

      if (timer) {
        clearTimeout(timer);
        timer = undefined;
      }

      wake();
    },

    stop: stopPublisher,

    add: (msg: PublishMsg) => {
      if (Broker.isShutdown()) {
        const error = new Error("Broker is shut down");

        if (msg.handler) {
          Promise.resolve(msg.handler(msg.event, error)).catch(
            (handlerError) => {
              if (Broker.getLogLevel() <= LOGLEVEL.ERROR) {
                console.error(
                  `Error in publish failure handler for ${msg.event.type}`,
                );
              }

              if (Broker.getLogLevel() <= LOGLEVEL.DEBUG) {
                console.log("Error: ", handlerError);
              }
            },
          );
        } else if (Broker.getLogLevel() <= LOGLEVEL.ERROR) {
          console.error(
            `Failed to publish ${msg.event.type}: broker is shut down`,
          );
        }

        return;
      }

      queue.push(msg);

      if (stopped) {
        if (Broker.getLogLevel() <= LOGLEVEL.WARN) {
          console.warn(
            `Publisher is stopped; event ${msg.event.type} queued. Call publisher.start() or Broker.start() to resume.`,
          );
        }
        return;
      }

      wake();
    },

    size: () => queue.length,
  };

  if (config.autoRegister !== false) {
    Broker.registerStart(() => api.start());
    Broker.registerStop(() => api.stop());
  }

  return api;
}

const publisher = createPublisher();

// Configure the default publisher used by publish()
export function initPublisher(config: PublisherConfig = {}) {
  publisher.init(config);
}

export function startPublisher() {
  publisher.start();
}

export function stopPublisher(): Promise<void> {
  return publisher.stop();
}

export function publish<T>(
  stream: string,
  event: ApiEvent<T>,
  options: PublishOptions = {},
) {
  if (Broker.getLogLevel() <= LOGLEVEL.INFO) {
    console.log(`Publishing event ${event.type} to stream ${stream}`);
  }

  try {
    // Ensure payload is serializable
    event.payload = JSON.parse(JSON.stringify(event.payload));
  } catch (error) {
    if (options.handler) {
      Promise.resolve(options.handler(event, error as Error)).catch(
        (handlerError) => {
          if (Broker.getLogLevel() <= LOGLEVEL.ERROR) {
            console.error(`Error in publish failure handler for ${event.type}`);
          }

          if (Broker.getLogLevel() <= LOGLEVEL.DEBUG) {
            console.log("Error: ", handlerError);
          }
        },
      );
    } else {
      if (Broker.getLogLevel() <= LOGLEVEL.ERROR) {
        console.error(`Failed to serialize event ${event.type}`);
      }

      if (Broker.getLogLevel() <= LOGLEVEL.DEBUG) {
        console.log("Error: ", error);
      }
    }

    return;
  }

  publisher.add(new PublishMsg({ stream, event, ...options }));
}
