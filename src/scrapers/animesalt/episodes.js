/**
 * Episode list scraper: GET /tv/{slug}/ on animesalt.me
 *
 * Every `.ep-tile` carries its streaming servers inline (inside the
 * triggerEpisode(...) onclick payload), so one request returns the full
 * episode list *and* the embed URLs per episode.
 */
const cheerio = require("cheerio");
const {
  fetchPage,
  slugFromUrl,
  cleanText,
  parseEpisodeTile,
} = require("./client");
const { primary } = require("../../configs/sources");

/** Detect "s2-ep-5" / "season2-ep-5" style slugs; default season = 1. */
function seasonFromSlug(epSlug) {
  if (!epSlug) return 1;
  const match = String(epSlug).match(/s(?:eason)?[-_]?(\d+)/i);
  return match ? parseInt(match[1], 10) : 1;
}

async function episodeScraper(animeId, season = 1) {
  if (!animeId) {
    const err = new Error("id query param is required");
    err.status = 400;
    throw err;
  }

  const slug = slugFromUrl(animeId);
  const html = await fetchPage(`/tv/${slug}/`);
  const $ = cheerio.load(html);

  const tiles = [];
  $(".ep-tile").each((_, el) => {
    const tile = parseEpisodeTile($, el);
    if (tile.episodeSlug || tile.dataSlug) tiles.push(tile);
  });

  if (!tiles.length) {
    return {
      slug,
      url: `${primary.baseUrl}/tv/${slug}/`,
      season: Number(season) || 1,
      totalEpisodes: 0,
      episodes: [],
    };
  }

  // Group tiles by season (most shows are single-season; multi-season shows
  // use slugs like "s2-ep-3").
  const bySeason = new Map();
  tiles.forEach((tile) => {
    const s = seasonFromSlug(tile.episodeSlug || tile.dataSlug);
    if (!bySeason.has(s)) bySeason.set(s, []);
    bySeason.get(s).push(tile);
  });

  const seasons = [];
  const episodes = [];

  bySeason.forEach((group, seasonNum) => {
    seasons.push({ season: seasonNum, episodes: group.length });
    group.forEach((tile, idx) => {
      const epMatch = cleanText(tile.episodeName || "").match(/(\d+)/);
      episodes.push({
        season: seasonNum,
        episode:
          epMatch
            ? parseInt(epMatch[1], 10)
            : parseInt((tile.episodeSlug || "").match(/\d+/)?.[0], 10) || idx + 1,
        title: tile.episodeName || `Episode ${idx + 1}`,
        slug: tile.episodeSlug || tile.dataSlug,
        servers: tile.servers,
      });
    });
  });

  episodes.sort((a, b) => a.season - b.season || a.episode - b.episode);

  // First / latest episode hints shown on the page.
  const firstEpisode = cleanText($(".quick-ep-card").first().text());
  const latestEpisode = cleanText($(".quick-ep-card").last().text());

  return {
    slug,
    url: `${primary.baseUrl}/tv/${slug}/`,
    requestedSeason: Number(season) || 1,
    seasons,
    totalEpisodes: episodes.length,
    firstEpisode: firstEpisode || null,
    latestEpisode: latestEpisode || null,
    episodes,
  };
}

module.exports = episodeScraper;
