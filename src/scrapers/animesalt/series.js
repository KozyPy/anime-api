/**
 * Series listing scraper: GET /tv/page/{n}/ on animesalt.me
 */
const cheerio = require("cheerio");
const { fetchPage, parseCards, detectPagination } = require("./client");

async function seriesScraper(page = 1) {
  const pageNum = Math.max(1, parseInt(page, 10) || 1);
  const html = await fetchPage(`/tv/page/${pageNum}/`);
  const $ = cheerio.load(html);
  const results = parseCards($);
  const { totalPages, hasNextPage } = detectPagination($, pageNum);

  return {
    currentPage: pageNum,
    totalPages,
    hasNextPage,
    count: results.length,
    results,
  };
}

module.exports = seriesScraper;
