/**
 * GET /api/search?s=<keyword>&page=<n>
 */
const searchScraper = require("../scrapers/animesalt/search");
const { cached } = require("../utils/cache");

const CACHE_TTL = 300; // 5 minutes

const searchController = async (req, res, next) => {
  try {
    const keyword = req.query.s || req.query.q;
    const page = req.query.page || 1;

    if (!keyword || !String(keyword).trim()) {
      return res.status(400).json({
        success: false,
        message: "Search keyword is required (?s=<keyword>)",
      });
    }

    const key = `search:${String(keyword).trim().toLowerCase()}:${page}`;
    const { data, cached: fromCache } = await cached(key, CACHE_TTL, () =>
      searchScraper(keyword, page)
    );

    res.json({
      success: true,
      cached: fromCache,
      results: data,
    });
  } catch (err) {
    next(err);
  }
};

module.exports = searchController;
