/**
 * Redis configuration (Upstash REST).
 *
 * Previously `new Redis(...)` was constructed unconditionally, which threw
 * "Failed to parse URL" on every request when the UPSTASH_* environment
 * variables were missing (e.g. on a fresh Vercel deploy) and took the whole
 * API down with 500s. The client is now optional: when credentials are not
 * configured the cache layer falls back to an in-memory store.
 */
const { Redis } = require("@upstash/redis");

let redis = null;

const url = process.env.UPSTASH_REDIS_REST_URL;
const token = process.env.UPSTASH_REDIS_REST_TOKEN;

if (url && token) {
  try {
    redis = new Redis({ url, token });
  } catch (err) {
    console.warn("[redis] Failed to initialise Upstash client, using memory cache:", err.message);
    redis = null;
  }
} else {
  console.warn(
    "[redis] UPSTASH_REDIS_REST_URL / UPSTASH_REDIS_REST_TOKEN not set – falling back to in-memory cache."
  );
}

module.exports = {
  redis,
  redisAvailable: () => Boolean(redis),
};
