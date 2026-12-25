/**
 * Cache helpers shared by all controllers.
 *
 * Storage strategy:
 *  1. Upstash Redis when credentials are configured (survives serverless
 *     cold starts and is shared across instances).
 *  2. In-memory Map with TTL otherwise (good enough for a single instance
 *     and for local development / CI without any external services).
 *
 * Values are always stored as JSON strings so both back-ends behave
 * identically.
 */
const { redis, redisAvailable } = require("../configs/redis");

/** @type {Map<string, {value: string, expiresAt: number}>} */
const memoryStore = new Map();

const MEMORY_MAX_KEYS = 500;

function memoryGet(key) {
  const hit = memoryStore.get(key);
  if (!hit) return null;
  if (hit.expiresAt <= Date.now()) {
    memoryStore.delete(key);
    return null;
  }
  return hit.value;
}

function memorySet(key, value, ttlSeconds) {
  // Avoid unbounded growth on long-running single instances.
  if (memoryStore.size >= MEMORY_MAX_KEYS) {
    const oldestKey = memoryStore.keys().next().value;
    memoryStore.delete(oldestKey);
  }
  memoryStore.set(key, {
    value,
    expiresAt: Date.now() + ttlSeconds * 1000,
  });
}

/**
 * Read a cache entry. Returns the parsed value or null on miss / error.
 */
async function cacheGet(key) {
  if (redisAvailable()) {
    try {
      const value = await redis.get(key);
      if (value !== null && value !== undefined) return value;
    } catch (err) {
      console.warn(`[cache] redis get failed for "${key}":`, err.message);
    }
  }
  const value = memoryGet(key);
  if (value === null || value === undefined) return null;
  try {
    return JSON.parse(value);
  } catch {
    return value;
  }
}

/**
 * Write a cache entry (object or primitive; stored as JSON).
 */
async function cacheSet(key, value, ttlSeconds = 600) {
  const serialized = JSON.stringify(value);
  let storedInRedis = false;
  if (redisAvailable()) {
    try {
      await redis.set(key, serialized, { ex: ttlSeconds });
      storedInRedis = true;
    } catch (err) {
      console.warn(`[cache] redis set failed for "${key}":`, err.message);
    }
  }
  // Always mirror into memory so a redis outage degrades gracefully.
  memorySet(key, serialized, ttlSeconds);
  return storedInRedis;
}

/**
 * Cache-aside helper:
 *   const { data, cached } = await cached("key", 600, () => scrape());
 * Returns { data, cached } where `cached` tells whether the value came
 * from the cache or was freshly fetched.
 */
async function cached(key, ttlSeconds, fetcher) {
  const hit = await cacheGet(key);
  if (hit !== null) {
    return { data: hit, cached: true };
  }
  const data = await fetcher();
  await cacheSet(key, data, ttlSeconds);
  return { data, cached: false };
}

function cacheBackend() {
  return redisAvailable() ? "redis" : "memory";
}

module.exports = { cacheGet, cacheSet, cached, cacheBackend };
