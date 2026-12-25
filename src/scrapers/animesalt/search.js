/**
 * Search scraper: WordPress search on animesalt.me (/?s=query).
 * Tries `/page/{n}/?s=query` first, then falls back to `?s=query&paged={n}`
 * so both pagination styles work depending on the page count.
 */
const cheerio = require("cheerio");
const { fetchPage, parseSearchResults, cleanText, detectPagination } = require("./client");

async function searchScraper(keyword, page = 1) {
  if (!keyword || !cleanText(keyword)) {
    const err = new Error("Search keyword is required");
    err.status = 400;
    throw err;
  }

  const pageNum = Math.max(1, parseInt(page, 10) || 1);
  const q = cleanText(keyword);

  let html;
  try {
    html = await fetchPage(`/page/${pageNum}/`, { s: q });
  } catch (err) {
    if (pageNum === 1 || err.status !== 404) throw err;
    html = await fetchPage("/", { s: q, paged: pageNum });
  }

  const $ = cheerio.load(html);
  const results = parseSearchResults($);
  const { totalPages, hasNextPage } = detectPagination($, pageNum);

  return {
    keyword: q,
    currentPage: pageNum,
    totalPages,
    hasNextPage,
    count: results.length,
    results,
  };
}

module.exports = searchScraper;
