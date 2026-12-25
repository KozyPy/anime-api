/**
 * GET /api/series?page=<n> — paginated series listing.
 */
const seriesScraper = require("../scrapers/animesalt/series");
const { cached } = require("../utils/cache");

const CACHE_TTL = 1800; // 30 minutes

const seriesController = async (req, res, next) => {
  try {
    const page = req.query.page || 1;
    const key = `series:${page}`;
    const { data, cached: fromCache } = await cached(key, CACHE_TTL, () =>
      seriesScraper(page)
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

module.exports = seriesController;
