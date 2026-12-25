/**
 * Movies listing scraper: GET /type/anime-movies/page/{n}/ on animesalt.me
 */
const cheerio = require("cheerio");
const { fetchPage, parseCards, detectPagination } = require("./client");

async function moviesScraper(page = 1) {
  const pageNum = Math.max(1, parseInt(page, 10) || 1);
  const html = await fetchPage(`/type/anime-movies/page/${pageNum}/`);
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

module.exports = moviesScraper;
