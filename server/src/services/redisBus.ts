import { EventEmitter } from 'node:events';
import { Redis } from 'ioredis';
import { config } from '../config.js';

export type MatchEventPayload =
  | { type: 'ball'; seq: number; matchId: string; ball: unknown; scorecard: unknown }
  | { type: 'commentary'; seq: number; matchId: string; commentary: string }
  | { type: 'chat'; matchId: string; message: unknown }
  | { type: 'leaderboard'; matchId: string; leaderboard: unknown }
  | { type: 'innings_summary'; matchId: string; innings: number; summary: unknown }
  | { type: 'match_reset'; matchId: string; scorecard: unknown };

class MatchEventBus {
  private pub: Redis | null = null;
  private sub: Redis | null = null;
  private localEmitter = new EventEmitter();
  private redisReady = false;
  private subscribedChannels = new Set<string>();

  constructor() {
    this.localEmitter.setMaxListeners(500);
  }

  async init(): Promise<void> {
    if (this.redisReady) return;
    try {
      const pub = new Redis(config.redisUrl, {
        lazyConnect: true,
        maxRetriesPerRequest: 2,
        retryStrategy: (times: number) => (times > 3 ? null : Math.min(times * 200, 1000)),
      });
      const sub = pub.duplicate();

      pub.on('error', () => {});
      sub.on('error', () => {});

      await Promise.all([pub.connect(), sub.connect()]);
      sub.on('message', (channel: string, raw: string) => {
        try {
          const parsed = JSON.parse(raw) as MatchEventPayload;
          this.localEmitter.emit(channel, parsed);
        } catch {
          // ignore malformed pub/sub message
        }
      });

      this.pub = pub;
      this.sub = sub;
      this.redisReady = true;
      console.log(`[${config.instanceId}] Redis Pub/Sub connected`);
    } catch {
      console.warn(`[${config.instanceId}] Redis unavailable, using in-process event bus`);
      this.pub = null;
      this.sub = null;
      this.redisReady = false;
    }
  }

  getRedisClient(): Redis | null {
    return this.redisReady ? this.pub : null;
  }

  private channelName(matchId: string): string {
    return `match:${matchId}:events`;
  }

  async publish(matchId: string, event: MatchEventPayload): Promise<void> {
    const channel = this.channelName(matchId);
    if (this.redisReady && this.pub) {
      try {
        await this.pub.publish(channel, JSON.stringify(event));
        return;
      } catch {
        // Fall back to in-process bus if Redis quota/connection fails
      }
    }
    this.localEmitter.emit(channel, event);
  }

  async subscribe(matchId: string, handler: (event: MatchEventPayload) => void): Promise<() => void> {
    const channel = this.channelName(matchId);
    if (this.redisReady && this.sub && !this.subscribedChannels.has(channel)) {
      await this.sub.subscribe(channel);
      this.subscribedChannels.add(channel);
    }
    this.localEmitter.on(channel, handler);
    return () => {
      this.localEmitter.off(channel, handler);
    };
  }

  async close(): Promise<void> {
    await Promise.all([
      this.pub?.quit().catch(() => {}),
      this.sub?.quit().catch(() => {}),
    ]);
    this.redisReady = false;
  }
}

export const matchBus = new MatchEventBus();
