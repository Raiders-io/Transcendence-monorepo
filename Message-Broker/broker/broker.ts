import { createClient } from "redis";
import type { RedisClientType } from "redis";
import { LOGLEVEL, positiveMs } from "./config.js";

export interface BrokerConfig {
  group?: string;
  consumer?: string;
  redisUrl?: string;
  redisUsername?: string;
  redisPassword?: string;
  logLevel?: number;
  reconnectTime?: number; // ms
  reconnectMaxTime?: number; // ms
}

type ClientName = "consumer" | "publisher" | "reclaim";
type LifecycleHandle = () => Promise<void> | void;

const CLIENT_NAMES: ClientName[] = ["consumer", "publisher", "reclaim"];

class Broker {
  private clients: Partial<Record<ClientName, RedisClientType>> = {};
  private opening = new Set<RedisClientType>();

  // bumped by disconnect() so an in-flight connect does not resurrect clients
  private generation = 0;

  private group = "";
  private consumer = "";
  private redisUrl = "";
  private redisUsername = "";
  private redisPassword = "";

  private logLevel = 0;
  private reconnectTime = 1000; // ms
  private reconnectMaxTime = 10000; // ms

  private startHandles = new Set<LifecycleHandle>();
  private stopHandles = new Set<LifecycleHandle>();

  private shutDown = false;

  // ---------------------------------------------------------------------------
  // Config
  // ---------------------------------------------------------------------------

  init(config: Partial<BrokerConfig> = {}) {
    // Only defined values are applied: `reconnectTime: undefined` must not wipe the default.
    if (config.group !== undefined) this.group = config.group;
    if (config.consumer !== undefined) this.consumer = config.consumer;
    if (config.redisUrl !== undefined) this.redisUrl = config.redisUrl;
    if (config.redisUsername !== undefined)
      this.redisUsername = config.redisUsername;
    if (config.redisPassword !== undefined)
      this.redisPassword = config.redisPassword;
    if (config.logLevel !== undefined) this.logLevel = config.logLevel;

    this.reconnectTime = positiveMs(config.reconnectTime, this.reconnectTime);
    this.reconnectMaxTime = positiveMs(
      config.reconnectMaxTime,
      this.reconnectMaxTime,
    );
  }

  getGroup(): string {
    return this.group;
  }

  getConsumer(): string {
    return this.consumer;
  }

  getLogLevel(): number {
    return this.logLevel;
  }

  setLogLevel(level: number) {
    this.logLevel = level;
  }

  isShutdown(): boolean {
    return this.shutDown;
  }

  // ---------------------------------------------------------------------------
  // Lifecycle registration
  // ---------------------------------------------------------------------------

  registerStart(handle: LifecycleHandle): () => void {
    this.startHandles.add(handle);
    return () => this.unregisterStart(handle);
  }

  unregisterStart(handle: LifecycleHandle): void {
    this.startHandles.delete(handle);
  }

  registerStop(handle: LifecycleHandle): () => void {
    this.stopHandles.add(handle);
    return () => this.unregisterStop(handle);
  }

  unregisterStop(handle: LifecycleHandle): void {
    this.stopHandles.delete(handle);
  }

  /**
   * Start all registered loops.
   * This is useful after a manual Broker.stop().
   */
  async start(): Promise<void> {
    if (this.shutDown) {
      if (this.logLevel <= LOGLEVEL.WARN) {
        console.warn("Broker.start() called after shutdown; ignoring.");
      }
      return;
    }

    const handles = [...this.startHandles];
    await Promise.allSettled(
      handles.map((handle) => Promise.resolve().then(() => handle())),
    );
  }

  /**
   * Stop all registered loops cleanly.
   * Does NOT disconnect Redis clients by itself.
   */
  async stop(): Promise<void> {
    const handles = [...this.stopHandles];
    await Promise.allSettled(
      handles.map((handle) => Promise.resolve().then(() => handle())),
    );
  }

  /**
   * Stop all loops, then disconnect/destroy Redis clients.
   */
  async shutdown(): Promise<void> {
    if (this.shutDown) return;

    this.shutDown = true;

    await this.stop();
    await this.disconnect();

    this.startHandles.clear();
    this.stopHandles.clear();
  }

  // ---------------------------------------------------------------------------
  // Reconnect / socket options
  // ---------------------------------------------------------------------------

  // Linear backoff (reconnectTime * attempt) capped at reconnectMaxTime, with a little
  // jitter (-30% max) so the three clients do not hit Redis at the exact same instant.
  // Never below 1ms: a 0/NaN delay would make node-redis reconnect in a tight loop.
  private reconnectDelay(attempt: number): number {
    const base = Math.min(this.reconnectTime * attempt, this.reconnectMaxTime);
    return Math.max(1, Math.round(base * (0.7 + Math.random() * 0.3)));
  }

  private createSocketOptions(clientName: ClientName) {
    return {
      url: this.redisUrl,
      username: this.redisUsername || undefined,
      password: this.redisPassword || undefined,

      // Important:
      // Do not silently queue commands while disconnected.
      // Commands fail fast if Redis is not ready, and the loop retries.
      disableOfflineQueue: true,

      socket: {
        reconnectStrategy: (retries: number) => {
          const delay = this.reconnectDelay(retries + 1);

          if (this.logLevel <= LOGLEVEL.INFO) {
            console.log(
              `[Redis:${clientName}] reconnect attempt #${retries + 1} in ${delay}ms`,
            );
          }

          return delay;
        },
      },
    } as any;
  }

  private assertConfig(): void {
    if (!this.redisUrl || !this.group || !this.consumer) {
      throw new Error(
        "Missing required variables, please set at least redisUrl, group, and consumer when calling Broker.init()",
      );
    }
  }

  isReady(client?: RedisClientType): boolean {
    if (!client) return false;

    const anyClient = client as any;

    if (typeof anyClient.isReady === "boolean") {
      return anyClient.isReady;
    }

    return Boolean(client.isOpen);
  }

  // ---------------------------------------------------------------------------
  // Client management
  // ---------------------------------------------------------------------------

  /**
   * Returns a client immediately if it exists, otherwise creates it and starts
   * connection in the background.
   *
   * This intentionally does NOT await Redis being reachable.
   * If Redis is down, the client reconnects in the background.
   */
  private ensureClient(name: ClientName): RedisClientType {
    this.assertConfig();

    if (this.shutDown) {
      throw new Error("Broker is shut down");
    }

    const existing = this.clients[name];
    if (existing) return existing;

    const client: RedisClientType = createClient(
      this.createSocketOptions(name),
    );

    // node-redis emits 'error' for every failed reconnect attempt: report the outage
    // once (details at DEBUG) instead of once per attempt.
    let down = false;

    client.on("error", (err) => {
      if (!down) {
        down = true;
        if (this.logLevel <= LOGLEVEL.ERROR) {
          console.error(`Redis ${name} client error`);
        }
      }

      if (this.logLevel <= LOGLEVEL.DEBUG) {
        console.error("Error: ", err);
      }
    });

    client.on("ready", () => {
      if (down) {
        down = false;
        if (this.logLevel <= LOGLEVEL.INFO) {
          console.log(`Redis ${name} client reconnected`);
        }
      }
    });

    this.clients[name] = client;
    this.opening.add(client);

    const generationAtStart = this.generation;

    // Start connection but do NOT block on it.
    // With reconnectStrategy, node-redis keeps retrying in the background.
    void client
      .connect()
      .then(() => {
        this.opening.delete(client);

        if (generationAtStart !== this.generation) {
          try {
            client.destroy();
          } catch {
            // already closed
          }
        }
      })
      .catch((error) => {
        this.opening.delete(client);

        if (this.clients[name] === client) {
          this.clients[name] = undefined;
        }

        if (this.logLevel <= LOGLEVEL.ERROR) {
          console.error(`Error starting Redis ${name} client`);
        }

        if (this.logLevel <= LOGLEVEL.DEBUG) {
          console.error("Error: ", error);
        }
      });

    return client;
  }

  /**
   * Starts all clients in the background.
   *
   * IMPORTANT:
   * This no longer blocks until Redis is reachable.
   * If Redis is down, clients keep reconnecting automatically.
   */
  async connect(): Promise<void> {
    if (this.shutDown) {
      if (this.logLevel <= LOGLEVEL.WARN) {
        console.warn("Broker.connect() called after shutdown; ignoring.");
      }
      return;
    }

    this.assertConfig();

    for (const name of CLIENT_NAMES) {
      this.ensureClient(name);
    }

    if (this.logLevel <= LOGLEVEL.INFO) {
      console.log("Redis broker clients started");
    }
  }

  private async getClient(name: ClientName): Promise<RedisClientType> {
    return this.ensureClient(name);
  }

  getConsumerClient(): Promise<RedisClientType> {
    return this.getClient("consumer");
  }

  getReclaimClient(): Promise<RedisClientType> {
    return this.getClient("reclaim");
  }

  getPublisherClient(): Promise<RedisClientType> {
    return this.getClient("publisher");
  }

  async disconnect(): Promise<void> {
    this.generation++;

    const clients = CLIENT_NAMES.map((name) => this.clients[name]).filter(
      (client): client is RedisClientType => client !== undefined,
    );

    const all = new Set<RedisClientType>([...this.opening, ...clients]);

    this.opening.clear();
    this.clients = {};

    for (const client of all) {
      try {
        client.destroy();
      } catch (error) {
        if (this.logLevel <= LOGLEVEL.ERROR) {
          console.error("Error disconnecting Redis client");
        }

        if (this.logLevel <= LOGLEVEL.DEBUG) {
          console.error("Error: ", error);
        }
      }
    }
  }
}

export default new Broker();
