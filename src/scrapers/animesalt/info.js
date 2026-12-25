/**
 * Anime / movie detail scraper: GET /tv/{slug}/ on animesalt.me
 *
 * Combines three sources found on the page:
 *  - schema.org JSON-LD (title, description, genres, image, episode count)
 *  - `.meta-row` label/value pairs (Japanese title, premiered, network...)
 *  - `.tax-badge` links (audio languages, genres)
 */
const cheerio = require("cheerio");
const {
  fetchPage,
  slugFromUrl,
  absoluteUrl,
  cleanText,
  parseJsonLd,
} = require("./client");
const { primary } = require("../../configs/sources");

async function infoScraper(animeId) {
  if (!animeId) {
    const err = new Error("id query param is required");
    err.status = 400;
    throw err;
  }

  const slug = slugFromUrl(animeId);
  const html = await fetchPage(`/tv/${slug}/`);
  const $ = cheerio.load(html);

  const schema = parseJsonLd($) || {};

  const title =
    cleanText($("h1").first().text()) ||
    cleanText(schema.name) ||
    cleanText($("title").text().split("|")[0]) ||
    null;

  if (!title) {
    const err = new Error(`Anime "${slug}" not found on ${primary.baseUrl}`);
    err.status = 404;
    throw err;
  }

  // --- meta rows: label -> value -----------------------------------------
  const meta = {};
  $(".meta-row").each((_, el) => {
    const text = cleanText($(el).text());
    const match = text.match(/^([A-Za-z][A-Za-z\s]*?)\s+(.+)$/);
    if (match) meta[match[1].trim()] = match[2].trim();
  });

  // --- taxonomy badges: languages + genres -------------------------------
  const languages = [];
  const genresFromBadges = [];
  $(".tax-badge").each((_, el) => {
    const href = $(el).attr("href") || "";
    const label = cleanText($(el).text());
    if (href.includes("/audio/")) {
      if (label) languages.push(label);
    } else if (href.includes("/genre/")) {
      if (label) genresFromBadges.push(label);
    }
  });

  const genres =
    (Array.isArray(schema.genre) && schema.genre.length ? schema.genre : null) ||
    (genresFromBadges.length ? genresFromBadges : []);

  // --- poster: JSON-LD image (AniList CDN) or first content image --------
  let poster = null;
  if (schema.image) {
    poster = absoluteUrl(Array.isArray(schema.image) ? schema.image[0] : schema.image);
  }
  if (!poster) {
    const img = $(".overview-card img, .vid-box img, article img").first();
    poster = absoluteUrl(img.attr("src") || img.attr("data-src"));
  }

  const overview =
    cleanText($(".synopsis-text").first().text()) ||
    cleanText(schema.description) ||
    null;

  const totalEpisodes = parseInt(
    cleanText(schema.numberOfEpisodes) ||
      (meta["Total Episodes"] || "").replace(/\D/g, ""),
    10
  );

  return {
    title,
    slug,
    url: `${primary.baseUrl}/tv/${slug}/`,
    overview,
    poster,
    genres,
    languages: languages.length ? languages : undefined,
    totalEpisodes: isNaN(totalEpisodes) ? null : totalEpisodes,
    japaneseTitle: meta["Japanese"] || null,
    premiered: meta["Premiered"] || null,
    network: meta["Networks"] || null,
    type: schema["@type"] || null,
    year: meta["Premiered"]
      ? (cleanText(schema.dateModified).slice(0, 4) || null)
      : cleanText(schema.dateModified).slice(0, 4) || null,
  };
}

module.exports = infoScraper;
