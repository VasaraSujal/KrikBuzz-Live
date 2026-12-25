import { matchBus } from './redisBus.js';

const WINDOW_MS = 10_000;
const MAX_MESSAGES = 5;

const memoryBuckets = new Map<string, number[]>();

export async function checkChatRateLimit(
  userId: string,
  nowMs = Date.now()
): Promise<{ allowed: boolean; retryAfterSeconds: number }> {
  const redis = matchBus.getRedisClient();
  const key = `ratelimit:chat:${userId}`;

  if (redis) {
    try {
      const windowStart = nowMs - WINDOW_MS;
      const member = `${nowMs}-${Math.random().toString(36).slice(2, 8)}`;
      const pipeline = redis.multi();
      pipeline.zremrangebyscore(key, 0, windowStart);
      pipeline.zadd(key, nowMs, member);
      pipeline.zcard(key);
      pipeline.pexpire(key, WINDOW_MS);
      const results = await pipeline.exec();
      const count = Number(results?.[2]?.[1] ?? 0);

      if (count > MAX_MESSAGES) {
        await redis.zrem(key, member);
        const oldest = await redis.zrange(key, 0, 0, 'WITHSCORES');
        const oldestTs = oldest.length >= 2 ? Number(oldest[1]) : nowMs;
        const retryAfterMs = Math.max(1000, WINDOW_MS - (nowMs - oldestTs));
        return { allowed: false, retryAfterSeconds: Math.ceil(retryAfterMs / 1000) };
      }

      return { allowed: true, retryAfterSeconds: 0 };
    } catch {
      // Fallback to memory if Redis command fails
    }
  }

  const timestamps = (memoryBuckets.get(userId) ?? []).filter((ts) => ts > nowMs - WINDOW_MS);
  if (timestamps.length >= MAX_MESSAGES) {
    const retryAfterMs = Math.max(1000, WINDOW_MS - (nowMs - timestamps[0]));
    memoryBuckets.set(userId, timestamps);
    return { allowed: false, retryAfterSeconds: Math.ceil(retryAfterMs / 1000) };
  }

  timestamps.push(nowMs);
  memoryBuckets.set(userId, timestamps);
  return { allowed: true, retryAfterSeconds: 0 };
}

export function resetInMemoryRateLimits(): void {
  memoryBuckets.clear();
}
