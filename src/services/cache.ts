import Redis from "ioredis";
import { config } from "../config.js";
import { logger } from "../logger.js";

let redis: Redis | null = null;

export function getRedis(): Redis {
  if (!redis) {
    redis = new Redis(config.REDIS_URL);
    redis.on("error", (err) => logger.error({ err }, "Redis error"));
  }
  return redis;
}

const CACHE_PREFIX = "bookozon:";
const ISBN_CACHE_TTL = 7 * 24 * 60 * 60; // 7 days

export async function getCachedIsbnResult(isbn: string): Promise<string | null> {
  const r = getRedis();
  return r.get(`${CACHE_PREFIX}isbn:${isbn}`);
}

export async function setCachedIsbnResult(isbn: string, json: string): Promise<void> {
  const r = getRedis();
  await r.setex(`${CACHE_PREFIX}isbn:${isbn}`, ISBN_CACHE_TTL, json);
}
