const { test } = require("node:test");
const assert = require("node:assert/strict");

// No redis credentials in the test env -> cache must fall back to memory.
const { cacheGet, cacheSet, cached, cacheBackend } = require("../src/utils/cache");

test("cache backend falls back to memory without redis credentials", () => {
  assert.equal(cacheBackend(), "memory");
});

test("cacheSet / cacheGet round-trips objects", async () => {
  const value = { hello: "world", n: 42 };
  await cacheSet("rt:key", value, 60);
  const got = await cacheGet("rt:key");
  assert.deepEqual(got, value);
});

test("cacheGet returns null for misses", async () => {
  const got = await cacheGet("definitely:missing:key");
  assert.equal(got, null);
});

test("cached() fetches once and serves from cache afterwards", async () => {
  let calls = 0;
  const fetcher = async () => {
    calls++;
    return { data: "fresh", at: Date.now() };
  };

  const first = await cached("cached:key", 60, fetcher);
  assert.equal(first.cached, false);
  assert.equal(first.data.data, "fresh");

  const second = await cached("cached:key", 60, fetcher);
  assert.equal(second.cached, true);
  assert.equal(calls, 1, "fetcher must not run again on a cache hit");
});

test("cache entries expire after their TTL", async () => {
  await cacheSet("ttl:key", "short-lived", 1);
  assert.equal(await cacheGet("ttl:key"), "short-lived");
  await new Promise((r) => setTimeout(r, 1100));
  assert.equal(await cacheGet("ttl:key"), null);
});
