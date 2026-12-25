/**
 * Shared HTTP client + parsing helpers for the animesalt source.
 *
 * Every animesalt scraper goes through `fetchPage` so headers, timeouts and
 * the base URL stay in one place, and card/episode parsing rules live here
 * instead of being copy-pasted across files.
 */
const axios = require("axios");
const cheerio = require("cheerio");
const headers = require("../../configs/headers");
const { primary } = require("../../configs/sources");

const client = axios.create({
  baseURL: primary.baseUrl,
  headers,
  timeout: 20000,
  // Don't let a 404 from the upstream site reject before we can inspect it.
  validateStatus: () => true,
});

/**
 * GET an HTML page from the primary source.
 * @param {string} path  e.g. "/tv/page/2/"
 * @param {object} [params] query params
 * @returns {Promise<string>} HTML
 */
async function fetchPage(path, params = {}) {
  const { data, status } = await client.get(path, { params });
  if (status >= 400) {
    const err = new Error(`Upstream returned HTTP ${status} for ${path}`);
    err.status = status;
    throw err;
  }
  return typeof data === "string" ? data : String(data);
}

/**
 * Extract a clean slug from any animesalt URL.
 * "https://animesalt.me/tv/firefly-wedding/"  -> "firefly-wedding"
 * "/movies/one-piece"                          -> "one-piece"
 */
function slugFromUrl(href) {
  if (!href) return null;
  let slug = String(href).trim();
  slug = slug.replace(/^https?:\/\/[^/]+/i, ""); // strip origin
  slug = slug.replace(/^\/(tv|movies|anime|series)\//i, "/"); // strip known prefixes
  slug = slug.replace(/^\/+|\/+$/g, ""); // strip slashes
  return slug || null;
}

/** Make a possibly-relative / protocol-relative URL absolute. */
function absoluteUrl(url, base = primary.baseUrl) {
  if (!url) return null;
  if (url.startsWith("//")) return "https:" + url;
  if (/^https?:\/\//i.test(url)) return url;
  return base.replace(/\/$/, "") + "/" + String(url).replace(/^\//, "");
}

/** Normalise a text blob: collapse whitespace, trim. */
function cleanText(text) {
  return String(text || "").replace(/\s+/g, " ").trim();
}

/**
 * Parse one `.anime-card` element from listing pages
 * (/tv/, /type/*, /genre/*) into a common card shape.
 */
function parseCard($, el) {
  const $el = $(el);
  const link = $el.find("a.card-link").first();
  const href = link.attr("href") || $el.find("a").first().attr("href");
  const img = $el.find("img").first();

  const title =
    cleanText($el.find(".card-details h3").text()) ||
    cleanText(link.text()) ||
    cleanText(img.attr("alt")) ||
    null;

  const epTag = cleanText($el.find(".ep-tag-v2").text()).replace(/^EP\s*/i, "");
  const typeTag = cleanText($el.find(".type-tag-v2").text());

  const languages = [];
  $el.find(".card-lang-list span").each((_, langEl) => {
    const lang = cleanText($(langEl).text());
    if (lang) languages.push(lang);
  });

  return {
    title: title || null,
    slug: slugFromUrl(href),
    url: href ? absoluteUrl(href) : null,
    poster: absoluteUrl(img.attr("src") || img.attr("data-src")),
    type: typeTag || null,
    episode: epTag || null,
    languages: languages.length ? languages : undefined,
  };
}

/** Parse every `.anime-card` on a listing page. */
function parseCards($, selector = ".anime-card") {
  const cards = [];
  $(selector).each((i, el) => {
    const card = parseCard($, el);
    if (card && card.slug && card.title) cards.push(card);
  });
  return cards;
}

/**
 * Parse a WordPress search-results page (`/?s=query`).
 * Results are standard `<article>` posts whose class attribute carries the
 * taxonomy: genre-*, audio-*, type-*, network-*.
 */
function parseSearchResults($) {
  const results = [];
  $("article").each((_, el) => {
    const $el = $(el);
    const link = $el.find("a[rel=bookmark]").first();
    if (!link.length) return;

    const href = link.attr("href");
    const classes = ($el.attr("class") || "").split(/\s+/);
    const pick = (prefix) =>
      classes
        .filter((c) => c.startsWith(prefix + "-"))
        .map((c) => c.slice(prefix.length + 1).replace(/-/g, " "));

    const img = $el.find("img").first();
    const title =
      cleanText($el.find("h2.entry-title").text()) ||
      cleanText(link.text()) ||
      cleanText(img.attr("alt")) ||
      null;

    if (!title || !href) return;

    // WordPress posts also carry their post-type slug (tv/post/page) in the
    // class list; prefer the more specific taxonomy terms.
    const genericPostTypes = ["tv", "post", "page", "movie"];
    const typeTerms = pick("type");
    const specificType = typeTerms.filter((t) => !genericPostTypes.includes(t));

    const overview = cleanText($el.find(".entry-summary p").first().text()) || null;

    results.push({
      title,
      slug: slugFromUrl(href),
      url: absoluteUrl(href),
      poster: absoluteUrl(img.attr("src") || img.attr("data-src")),
      overview: overview || undefined,
      type: (specificType[0] || typeTerms[0] || null),
      genres: pick("genre"),
      languages: pick("audio"),
    });
  });
  return results;
}

/**
 * Extract the first balanced JSON array/object that starts at or after the
 * first `[` or `{` found in `src`. Used to pull the `triggerEpisode([...])`
 * server payloads out of episode tile onclick attributes.
 */
function extractBalancedJson(src, openChar = "[", closeChar = "]") {
  if (!src) return null;
  const start = src.indexOf(openChar);
  if (start === -1) return null;

  let depth = 0;
  let inString = false;
  let escaped = false;

  for (let i = start; i < src.length; i++) {
    const ch = src[i];
    if (escaped) {
      escaped = false;
      continue;
    }
    if (ch === "\\") {
      escaped = true;
      continue;
    }
    if (ch === '"') {
      inString = !inString;
      continue;
    }
    if (inString) continue;

    if (ch === openChar) depth++;
    else if (ch === closeChar) {
      depth--;
      if (depth === 0) {
        try {
          return JSON.parse(src.slice(start, i + 1));
        } catch {
          return null;
        }
      }
    }
  }
  return null;
}

/**
 * Parse the `triggerEpisode(<servers>, "<epName>", "<epSlug>", this)`
 * payload embedded in an `.ep-tile` onclick attribute.
 * @returns {{servers: Array, episodeName: string|null, episodeSlug: string|null}}
 */
function parseEpisodeTile($, el) {
  const $el = $(el);
  const onclick = $el.attr("onclick") || "";

  const servers = extractBalancedJson(onclick, "[", "]") || [];
  // triggerEpisode(<servers>, "<episode name>", "<episode slug>", this)
  const nameMatch = onclick.match(/"([^"]+)"\s*,\s*"([^"]+)"\s*,\s*this\b/);
  const episodeName = nameMatch
    ? cleanText(nameMatch[1])
    : cleanText($el.text()) || null;
  const episodeSlug = nameMatch ? nameMatch[2] : $el.attr("data-slug") || null;

  return {
    episodeSlug,
    episodeName,
    dataSlug: $el.attr("data-slug") || null,
    servers: servers.map((s) => ({
      server: s.name || "unknown",
      embed: s.url || null,
      lang: s.lang || s.language_label || null,
    })),
  };
}

/**
 * Parse the rank-math / schema.org JSON-LD block of a detail page.
 * Handles both a bare object and a `@graph` array.
 */
function parseJsonLd($) {
  let schema = null;
  $('script[type="application/ld+json"]').each((_, el) => {
    if (schema) return;
    try {
      const parsed = JSON.parse($(el).contents().text() || $(el).html());
      const candidates = parsed["@graph"] || [parsed];
      schema =
        candidates.find(
          (c) =>
            c &&
            ["TVSeries", "Movie", "TVEpisode", "Series", "http://schema.org/Movie", "https://schema.org/Movie"].includes(
              c["@type"]
            )
        ) || candidates[0] || null;
    } catch {
      /* ignore malformed ld+json */
    }
  });
  return schema;
}

/**
 * Detect pagination on a listing page.
 *
 * animesalt.me paginates with numbered links *and* a "LOAD MORE" button,
 * so we look at both: numbered page links and any `/page/N/` href.
 * @returns {{totalPages: number, hasNextPage: boolean}}
 */
function detectPagination($, currentPage = 1) {
  let maxPage = currentPage;
  let hasNextPage = false;

  $(".page-link, .page-numbers, .nav-links a").each((_, el) => {
    const n = parseInt(cleanText($(el).text()), 10);
    if (!isNaN(n)) maxPage = Math.max(maxPage, n);
  });

  $("a[href]").each((_, el) => {
    const match = ($(el).attr("href") || "").match(/\/page\/(\d+)/);
    if (match) {
      const n = parseInt(match[1], 10);
      maxPage = Math.max(maxPage, n);
      if (n > currentPage) hasNextPage = true;
    }
  });

  if ($('a[rel="next"]').length) hasNextPage = true;

  return { totalPages: maxPage, hasNextPage };
}

module.exports = {
  client,
  fetchPage,
  slugFromUrl,
  absoluteUrl,
  cleanText,
  parseCard,
  parseCards,
  parseSearchResults,
  extractBalancedJson,
  parseEpisodeTile,
  parseJsonLd,
  detectPagination,
};
