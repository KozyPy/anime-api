/**
 * Genre / language listing scraper.
 *
 * animesalt.me exposes WordPress taxonomies as paths:
 *   /genre/{slug}/          (action, comedy, romance, ...)
 *   /audio/{slug}/          (hindi, english-dub, tamil, ...)
 * Both use the same `.anime-card` listing markup.
 */
const cheerio = require("cheerio");
const { fetchPage, parseCards, cleanText, detectPagination } = require("./client");

const TAXONOMIES = {
  genre: "genre",
  audio: "audio",
};

function taxonomyFor(id) {
  const normalised = cleanText(String(id)).toLowerCase().replace(/\s+/g, "-");
  // Accept "genre/action", "action", "Audio: hindi" style inputs.
  const explicit = normalised.match(/^(genre|audio)[:/]?(.+)$/);
  if (explicit && TAXONOMIES[explicit[1]]) {
    return { taxonomy: explicit[1], slug: explicit[2] };
  }
  // Default to genres, but route obvious audio names to /audio/.
  const audioSlugs = ["hindi", "english", "tamil", "telugu", "japanese", "multi"];
  if (audioSlugs.includes(normalised)) {
    return { taxonomy: "audio", slug: normalised === "english" ? "english-dub" : normalised };
  }
  return { taxonomy: "genre", slug: normalised };
}

async function genreScraper(id, page = 1) {
  if (!id) {
    const err = new Error("id query param is required (e.g. ?id=action or ?id=audio:hindi)");
    err.status = 400;
    throw err;
  }

  const { taxonomy, slug } = taxonomyFor(id);
  const pageNum = Math.max(1, parseInt(page, 10) || 1);

  const html = await fetchPage(`/${taxonomy}/${slug}/page/${pageNum}/`);
  const $ = cheerio.load(html);
  const results = parseCards($);
  const { totalPages, hasNextPage } = detectPagination($, pageNum);

  return {
    taxonomy,
    slug,
    currentPage: pageNum,
    totalPages,
    hasNextPage,
    count: results.length,
    results,
  };
}

module.exports = genreScraper;
