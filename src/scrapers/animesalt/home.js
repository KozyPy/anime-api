/**
 * Home aggregator: combines the main listing sections of animesalt.me
 * into a single payload for GET /api.
 */
const { fetchPage, parseCards } = require("./client");

const SECTION_PATHS = {
  latest_series: "/tv/",
  anime_movies: "/type/anime-movies/",
  cartoon_series: "/type/cartoon-series/",
  new_arrivals: "/type/new-arrivals/",
};

async function scrapeSection(path) {
  const html = await fetchPage(path);
  const cheerio = require("cheerio");
  const $ = cheerio.load(html);
  return parseCards($);
}

async function homeScraper() {
  // Fetch all sections in parallel; a failing section degrades to []
  // instead of killing the whole response.
  const entries = await Promise.all(
    Object.entries(SECTION_PATHS).map(async ([name, path]) => {
      try {
        return [name, await scrapeSection(path)];
      } catch (err) {
        console.error(`[home] section "${name}" failed:`, err.message);
        return [name, []];
      }
    })
  );

  const results = Object.fromEntries(entries);
  const total = Object.values(results).reduce((sum, arr) => sum + arr.length, 0);

  return {
    source: "animesalt.me",
    sections: Object.keys(results),
    total,
    results,
  };
}

module.exports = homeScraper;
