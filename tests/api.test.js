/**
 * API smoke tests: boots the Express app on an ephemeral port and checks
 * the routing / validation contract. These tests make no outbound requests.
 */
const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");

const app = require("../src/app");

let server;
let base;

before(async () => {
  await new Promise((resolve) => {
    server = app.listen(0, () => resolve());
  });
  base = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  await new Promise((resolve) => server.close(resolve));
});

test("GET / returns the API index", async () => {
  const res = await fetch(`${base}/`);
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.success, true);
  assert.ok(Array.isArray(body.endpoints));
  assert.ok(body.endpoints.includes("/api/search?s=<keyword>"));
});

test("GET /api/health reports ok without touching the network", async () => {
  const res = await fetch(`${base}/api/health`);
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.status, "ok");
  assert.ok(["redis", "memory"].includes(body.cache));
});

test("GET /api/search without ?s= responds 400", async () => {
  const res = await fetch(`${base}/api/search`);
  assert.equal(res.status, 400);
  const body = await res.json();
  assert.equal(body.success, false);
  assert.match(body.message, /keyword/i);
});

test("GET /api/info without ?id= responds 400", async () => {
  const res = await fetch(`${base}/api/info`);
  assert.equal(res.status, 400);
  const body = await res.json();
  assert.match(body.message, /id/i);
});

test("GET /api/stream without params responds 400", async () => {
  const res = await fetch(`${base}/api/stream`);
  assert.equal(res.status, 400);
  const body = await res.json();
  assert.match(body.message, /Missing required query parameters/);
});

test("GET /api/episode without ?id= responds 400", async () => {
  const res = await fetch(`${base}/api/episode`);
  assert.equal(res.status, 400);
});

test("GET /api/movie without ?id= responds 400", async () => {
  const res = await fetch(`${base}/api/movie`);
  assert.equal(res.status, 400);
});

test("GET /api/genre without ?id= responds 400", async () => {
  const res = await fetch(`${base}/api/genre`);
  assert.equal(res.status, 400);
});

test("GET /api/anilist without q or id responds 400", async () => {
  const res = await fetch(`${base}/api/anilist`);
  assert.equal(res.status, 400);
  const body = await res.json();
  assert.match(body.message, /\?q=|\?id=/);
});

test("unknown routes respond with the 404 JSON contract", async () => {
  const res = await fetch(`${base}/api/does-not-exist`);
  assert.equal(res.status, 404);
  const body = await res.json();
  assert.equal(body.success, false);
  assert.match(body.message, /Route not found/);
});

test("responses are CORS-enabled", async () => {
  const res = await fetch(`${base}/api/health`, {
    headers: { Origin: "https://example.com" },
  });
  assert.equal(res.headers.get("access-control-allow-origin"), "*");
});
