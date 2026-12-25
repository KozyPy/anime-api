/**
 * Unit tests for the pure parsing helpers (no network required).
 * Fixtures mirror the real animesalt.me markup.
 */
const { test } = require("node:test");
const assert = require("node:assert/strict");
const cheerio = require("cheerio");

const {
  slugFromUrl,
  absoluteUrl,
  parseCard,
  parseCards,
  parseSearchResults,
  extractBalancedJson,
  parseEpisodeTile,
  parseJsonLd,
  detectPagination,
} = require("../src/scrapers/animesalt/client");

// ---------------------------------------------------------------- helpers

test("slugFromUrl handles all URL shapes", () => {
  assert.equal(slugFromUrl("https://animesalt.me/tv/firefly-wedding/"), "firefly-wedding");
  assert.equal(slugFromUrl("/movies/one-piece"), "one-piece");
  assert.equal(slugFromUrl("https://animesalt.me/series/naruto/"), "naruto");
  assert.equal(slugFromUrl(""), null);
  assert.equal(slugFromUrl(null), null);
});

test("absoluteUrl normalises relative and protocol-relative URLs", () => {
  assert.equal(absoluteUrl("//cdn.example.com/img.jpg"), "https://cdn.example.com/img.jpg");
  assert.equal(absoluteUrl("/images/poster.jpg"), "https://animesalt.me/images/poster.jpg");
  assert.equal(absoluteUrl("https://other.example.com/x.jpg"), "https://other.example.com/x.jpg");
  assert.equal(absoluteUrl(null), null);
});

test("extractBalancedJson parses nested JSON with escaped quotes", () => {
  const src =
    'if (!window.__cfRLUnblockHandlers) return false; triggerEpisode([{"name":"HD-1","url":"https://p.example.com/a","audio_tracks":[],"lang":"Multi"}], "Episode 1", "ep-1", this)';
  const json = extractBalancedJson(src);
  assert.equal(json.length, 1);
  assert.equal(json[0].name, "HD-1");
  assert.deepEqual(json[0].audio_tracks, []);
});

test("extractBalancedJson returns null when nothing balances", () => {
  assert.equal(extractBalancedJson("no json here"), null);
  assert.equal(extractBalancedJson("[unclosed"), null);
});

// ---------------------------------------------------------------- cards

const CARD_FIXTURE = `
<div class="archive-grid">
  <div class="anime-card">
    <a href="https://animesalt.me/tv/one-piece/" class="card-link">
      <div class="poster-wrap">
        <img src="https://animesalt.me/wp-content/uploads/2026/11/one-piece-poster.webp" alt="One Piece">
        <div class="bottom-tags">
          <span class="ep-tag-v2">EP 1120</span>
          <span class="type-tag-v2">TV Series</span>
        </div>
      </div>
      <div class="card-details">
        <h3>One Piece</h3>
        <div class="card-lang-list">
          <span class="pill-v2">HINDI</span>
          <span class="pill-v2">ENGLISH</span>
        </div>
      </div>
    </a>
  </div>
</div>`;

test("parseCard extracts title, slug, poster, episode, type and languages", () => {
  const $ = cheerio.load(CARD_FIXTURE);
  const card = parseCard($, $(".anime-card").get(0));
  assert.equal(card.title, "One Piece");
  assert.equal(card.slug, "one-piece");
  assert.equal(card.url, "https://animesalt.me/tv/one-piece/");
  assert.equal(card.poster, "https://animesalt.me/wp-content/uploads/2026/11/one-piece-poster.webp");
  assert.equal(card.episode, "1120");
  assert.equal(card.type, "TV Series");
  assert.deepEqual(card.languages, ["HINDI", "ENGLISH"]);
});

test("parseCards returns only complete cards", () => {
  const $ = cheerio.load(CARD_FIXTURE);
  const cards = parseCards($);
  assert.equal(cards.length, 1);
  assert.equal(cards[0].slug, "one-piece");
});

// ---------------------------------------------------------------- search

const SEARCH_FIXTURE = `
<main class="site-main">
  <article class="post-799 tv type-tv status-publish genre-action-adventure genre-adventure audio-hindi audio-english-dub type-anime-movies">
    <header class="entry-header">
      <h2 class="entry-title"><a href="https://animesalt.me/tv/one-piece/" rel="bookmark">ONE PIECE</a></h2>
    </header>
    <div class="entry-summary" itemprop="text">
      <p>A pirate crew searches for the ultimate treasure.</p>
    </div>
    <img src="https://animesalt.me/wp-content/uploads/2026/10/one-piece.webp" alt="ONE PIECE">
  </article>
</main>`;

test("parseSearchResults maps article taxonomies to genres/languages/type", () => {
  const $ = cheerio.load(SEARCH_FIXTURE);
  const results = parseSearchResults($);
  assert.equal(results.length, 1);
  const [item] = results;
  assert.equal(item.title, "ONE PIECE");
  assert.equal(item.slug, "one-piece");
  assert.deepEqual(item.genres, ["action adventure", "adventure"]);
  assert.deepEqual(item.languages, ["hindi", "english dub"]);
  assert.equal(item.type, "anime movies");
  assert.equal(item.poster, "https://animesalt.me/wp-content/uploads/2026/10/one-piece.webp");
  assert.equal(item.overview, "A pirate crew searches for the ultimate treasure.");
});

// ---------------------------------------------------------------- episodes

const TILE_FIXTURE = `
<div class="ep-tile" data-slug="ep-3" onclick="if (!window.__cfRLUnblockHandlers) return false; triggerEpisode([{&quot;name&quot;:&quot;HD-1&quot;,&quot;url&quot;:&quot;https://player.abyssplayer.com/96cd6HrUh&quot;,&quot;lang&quot;:&quot;Multi-Language&quot;,&quot;audio_tracks&quot;:[],&quot;language_label&quot;:&quot;Multi-Language&quot;},{&quot;name&quot;:&quot;HD-2&quot;,&quot;url&quot;:&quot;https://filesforever.link/embed/ha0mzgm&quot;,&quot;lang&quot;:&quot;Hindi&quot;}], &quot;Episode 3&quot;, &quot;ep-3&quot;, this)"></div>`;

test("parseEpisodeTile extracts servers from the onclick payload", () => {
  const $ = cheerio.load(TILE_FIXTURE);
  const tile = parseEpisodeTile($, $(".ep-tile").get(0));
  assert.equal(tile.episodeName, "Episode 3");
  assert.equal(tile.episodeSlug, "ep-3");
  assert.equal(tile.servers.length, 2);
  assert.deepEqual(tile.servers[0], {
    server: "HD-1",
    embed: "https://player.abyssplayer.com/96cd6HrUh",
    lang: "Multi-Language",
  });
  assert.equal(tile.servers[1].embed, "https://filesforever.link/embed/ha0mzgm");
});

// ---------------------------------------------------------------- json-ld

const JSONLD_FIXTURE = `
<script type="application/ld+json">
{"@context":"https://schema.org","@graph":[{"@type":"TVSeries","name":"Firefly Wedding","description":"A romance anime.","image":["https://s4.anilist.co/file/anilistcdn/media/anime/cover/large/bx205909.jpg"],"genre":["Drama","Romance"],"numberOfEpisodes":"12"}]}
</script>`;

test("parseJsonLd reads the @graph TVSeries entry", () => {
  const $ = cheerio.load(JSONLD_FIXTURE);
  const schema = parseJsonLd($);
  assert.equal(schema["@type"], "TVSeries");
  assert.equal(schema.name, "Firefly Wedding");
  assert.deepEqual(schema.genre, ["Drama", "Romance"]);
  assert.equal(schema.numberOfEpisodes, "12");
});

test("parseJsonLd tolerates malformed ld+json", () => {
  const $ = cheerio.load('<script type="application/ld+json">{broken json</script>');
  assert.equal(parseJsonLd($), null);
});

// ---------------------------------------------------------------- pagination

test("detectPagination handles LOAD MORE buttons and numbered links", () => {
  const $ = cheerio.load(`
    <nav class="nav-links">
      <a class="page-numbers" href="/tv/page/2/">2</a>
      <a class="page-numbers" href="/tv/page/5/">5</a>
      <a class="btn-load-more" href="/tv/page/6/">LOAD MORE</a>
    </nav>`);
  const { totalPages, hasNextPage } = detectPagination($, 1);
  assert.equal(totalPages, 6);
  assert.equal(hasNextPage, true);
});

test("detectPagination on a single-page listing", () => {
  const $ = cheerio.load("<main><div class='anime-card'></div></main>");
  const { totalPages, hasNextPage } = detectPagination($, 1);
  assert.equal(totalPages, 1);
  assert.equal(hasNextPage, false);
});
