# 🎌 Anime API

A fast, scrapable **Hindi-dubbed anime REST API** built on [AnimeSalt](https://animesalt.me) (Hindi / Tamil / Telugu / English dubs) with optional **AniList mapping**.

No database required — responses are cached in Redis (optional) or in memory, so it deploys anywhere Node runs: Vercel, Render, Railway, or a plain VPS.

> **Live demo:** `https://anime-api-ashen-chi.vercel.app` (auto-deploys from `main`)

> 📺 **Android app:** [AnimeStream](https://github.com/KozyPy/anime-stream) — a Crunchyroll-style open-source app built on this API (multiple server support, ExoPlayer, My List, Continue Watching).

---

## ✨ Features

- **Full catalog access** — home feed, series, movies, cartoons, new arrivals, genres and audio languages
- **Search** with pagination and rich metadata (genres, dub languages, synopsis)
- **Episode lists** with every streaming server embedded per episode
- **Resolved stream URLs** — embeddable players (AbyssPlayer, FilesForever, VidMoly, …) ready to drop into a `<iframe>`
- **AniList mapping** — resolve any title to its stable AniList id (issue [#3](https://github.com/KozyPy/anime-api/issues/3))
- **Smart caching** — Upstash Redis when configured, automatic in-memory fallback otherwise
- **Health endpoint** for uptime monitors
- **Tested** — unit tests (parsers, cache, API contract) + live integration sweep

---

## 🚀 Quick start

```bash
git clone https://github.com/KozyPy/anime-api.git
cd anime-api
npm install
npm start          # http://localhost:3000
```

Optional — enable distributed caching (otherwise an in-memory cache is used):

```bash
cp .env.example .env
# fill in your Upstash Redis credentials:
#   UPSTASH_REDIS_REST_URL=...
#   UPSTASH_REDIS_REST_TOKEN=...
```

Run the tests:

```bash
npm test                          # unit + contract tests (no network)
RUN_INTEGRATION=1 npm test        # also hits the live source site
```

---

## 📚 Endpoints

All endpoints return JSON with the shape `{ success, cached, results }` (`cached` tells you whether the answer came from cache). Errors return `{ success: false, message }`.

| Endpoint | Params | Description |
|---|---|---|
| `GET /api` | — | Home feed: `latest_series`, `anime_movies`, `cartoon_series`, `new_arrivals` |
| `GET /api/search` | `s` (required), `page` | Search anime by keyword |
| `GET /api/series` | `page` | Paginated series listing |
| `GET /api/movies` | `page` | Paginated movie listing |
| `GET /api/newadded` | — | Recently updated anime with latest episode |
| `GET /api/info` | `id` (required), `anilist` | Anime / movie details. `anilist=true` adds the AniList mapping |
| `GET /api/episode` | `id` (required), `season` | Episode list; each episode includes its servers |
| `GET /api/stream` | `id`, `ep` (required), `season` | Resolved embed URLs for one episode |
| `GET /api/movie` | `id` (required) | Movie details + stream links in one call |
| `GET /api/genre` | `id` (required), `page` | Browse by genre or audio language |
| `GET /api/anilist` | `q` **or** `id`, `page` | AniList search / lookup (mapping titles → AniList ids) |
| `GET /api/resolve` | `url` (required) | Resolve an embed URL through its redirect chain to a directly playable media URL |
| `GET /api/health` | — | Health probe (uptime, cache backend, source) |

### Examples

```bash
# Home feed
curl https://anime-api-ashen-chi.vercel.app/api

# Search
curl "https://anime-api-ashen-chi.vercel.app/api/search?s=one%20piece&page=1"

# Details with AniList mapping
curl "https://anime-api-ashen-chi.vercel.app/api/info?id=firefly-wedding&anilist=true"

# Episodes (includes servers per episode)
curl "https://anime-api-ashen-chi.vercel.app/api/episode?id=one-piece"

# Streams for episode 8 (accepts 8, "ep-8" or "Episode 8")
curl "https://anime-api-ashen-chi.vercel.app/api/stream?id=one-piece&ep=8"

# Movies only
curl "https://anime-api-ashen-chi.vercel.app/api/movies?page=1"

# Browse by genre / dub language
curl "https://anime-api-ashen-chi.vercel.app/api/genre?id=action"
curl "https://anime-api-ashen-chi.vercel.app/api/genre?id=hindi"

# AniList mapping
curl "https://anime-api-ashen-chi.vercel.app/api/anilist?q=one%20piece"
curl "https://anime-api-ashen-chi.vercel.app/api/anilist?id=21"

# Resolve an embed URL (follows redirects, returns direct media URL)
curl "https://anime-api-ashen-chi.vercel.app/api/resolve?url=https://player.abyssplayer.com/96cd6HrUh"
```

### Sample: `GET /api/stream?id=one-piece&ep=1`

```json
{
  "success": true,
  "cached": false,
  "results": {
    "slug": "one-piece",
    "season": 1,
    "episode": 1,
    "title": "Episode 1",
    "servers": [
      {
        "server": "HD-1",
        "embed": "https://player.abyssplayer.com/...",
        "lang": "Multi-Language",
        "finalUrl": "https://abyssplayer.com/...",
        "direct": "https://cdn.example.com/episode01.m3u8",
        "provider": "abyssplayer"
      },
      {
        "server": "HD-2",
        "embed": "https://filesforever.link/embed/...",
        "lang": "Hindi",
        "finalUrl": "https://pro.theneozen.com/svid/...",
        "direct": null,
        "provider": "theneozen"
      }
    ]
  }
}
```

Use any `direct` URL (when present) in a native player, or any `embed` URL as an iframe `src`:

```html
<iframe src="https://player.abyssplayer.com/..." allowfullscreen></iframe>
```

---

## 🗂 Project structure

```
anime-api/
├── server.js                  # entry point (exports app for Vercel/Render)
├── vercel.json                # serverless config (maxDuration 30s)
├── render.yaml                # Render deploy blueprint
├── .github/workflows/ci.yml   # CI: install + test on push/PR
├── tests/                     # node:test unit + integration tests
└── src/
    ├── app.js                 # express wiring, /api/health, error contract
    ├── configs/
    │   ├── sources.js         # ← scraping source config (fix domains HERE)
    │   ├── headers.js         # browser-like request headers
    │   └── redis.js           # optional Upstash client (never throws)
    ├── controllers/           # validation + caching + response shaping
    ├── routes/                # thin routers (one per resource)
    ├── scrapers/
    │   ├── animesalt/         # HTML scrapers for the primary source
    │   │   ├── client.js      # shared HTTP client + parsing helpers
    │   │   ├── home.js  series.js  movies.js  search.js
    │   │   ├── info.js  episodes.js  streams.js
    │   │   └── newAdded.js  genre.js
    │   └── anilist.js         # AniList GraphQL (search, by-id, title match)
    ├── middlewares/           # error handler + 404
    └── utils/
        └── cache.js           # redis-or-memory cache-aside helper
```

### When the source site changes domain

These scraping sites move domains often (that broke the old endpoints — issues
[#4](https://github.com/KozyPy/anime-api/issues/4) /
[#6](https://github.com/KozyPy/anime-api/issues/6)). All scrapers now share one
config: update **`src/configs/sources.js`** (one line) and you're done. Known
mirrors are tracked there for reference.

---

## ☁️ Deploy

**Vercel** — connect the repo; `vercel.json` already routes everything to
`server.js`. Add `UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN` env vars
for shared caching (optional — memory cache works without them).

**Render** — `render.yaml` is included (build `npm install`, start `npm start`).

**Any VPS** — `npm install && npm start`, put it behind nginx/caddy for TLS.

---

## 🙏 Credits & notes

- Data source: [AnimeSalt](https://animesalt.me) (scraped for personal/educational use)
- Metadata mapping: [AniList GraphQL API](https://anilist.co/graphiql) (public, no key needed)
- This project is not affiliated with any listed streaming site. Respect the
  source sites' terms of use and rate-limit your own consumers.
