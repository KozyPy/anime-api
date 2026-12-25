/**
 * Live integration tests against the real animesalt.me source.
 *
 * Skipped unless RUN_INTEGRATION=1 so CI stays fast and deterministic;
 * run locally with:  RUN_INTEGRATION=1 npm test
 */
const { test } = require("node:test");
const assert = require("node:assert/strict");

const shouldRun = process.env.RUN_INTEGRATION === "1";

const app = require("../src/app");

let server;
let base;

const getJson = async (path) => {
  const res = await fetch(`${base}${path}`);
  return { status: res.status, body: await res.json() };
};

(shouldRun ? test : test.skip)("integration: full endpoint sweep", async () => {
  await new Promise((resolve) => {
    server = app.listen(0, () => resolve());
  });
  base = `http://127.0.0.1:${server.address().port}`;

  try {
    // Home
    const home = await getJson("/api");
    assert.equal(home.status, 200);
    assert.equal(home.body.success, true);
    assert.ok(home.body.results.results.latest_series.length > 0, "latest_series not empty");

    // Pick a real slug from the home payload for downstream calls.
    const sample = home.body.results.results.latest_series[0];
    const slug = sample.slug;
    assert.ok(slug, "sample card has a slug");

    // Search
    const search = await getJson("/api/search?s=one%20piece");
    assert.equal(search.status, 200);
    assert.ok(search.body.results.results.length > 0, "search found results");

    // Series listing + pagination metadata
    const series = await getJson("/api/series?page=1");
    assert.equal(series.status, 200);
    assert.ok(series.body.results.totalPages >= 1);

    // Movies listing
    const movies = await getJson("/api/movies?page=1");
    assert.equal(movies.status, 200);
    assert.ok(movies.body.results.results.length > 0);

    // New added episodes
    const newAdded = await getJson("/api/newadded");
    assert.equal(newAdded.status, 200);
    assert.ok(newAdded.body.count > 0);

    // Info (+ AniList mapping)
    const info = await getJson(`/api/info?id=${slug}&anilist=true`);
    assert.equal(info.status, 200);
    assert.ok(info.body.results.title);
    assert.ok("anilist" in info.body.results, "anilist field present when requested");

    // Episodes (with embedded servers)
    const episodes = await getJson(`/api/episode?id=${slug}`);
    assert.equal(episodes.status, 200);
    assert.ok(episodes.body.results.totalEpisodes > 0, "show has episodes");
    assert.ok(episodes.body.results.episodes[0].servers.length > 0, "episodes have servers");

    // Stream for the first episode
    const firstEp = episodes.body.results.episodes[0];
    const stream = await getJson(`/api/stream?id=${slug}&ep=${firstEp.episode}`);
    assert.equal(stream.status, 200);
    assert.ok(stream.body.results.servers.length > 0, "stream has servers");
    assert.ok(stream.body.results.servers[0].embed.startsWith("http"));

    // Movie endpoint
    const movie = await getJson(`/api/movie?id=${slug}`);
    assert.equal(movie.status, 200);
    assert.ok(movie.body.results.title);

    // Genre
    const genre = await getJson("/api/genre?id=action");
    assert.equal(genre.status, 200);
    assert.ok(genre.body.results.results.length > 0, "genre listing not empty");

    // AniList search
    const anilist = await getJson("/api/anilist?q=one%20piece");
    assert.equal(anilist.status, 200);
    assert.ok(anilist.body.results.results.length > 0, "anilist search found results");
    assert.ok(anilist.body.results.results[0].id, "anilist result has an id");
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});
