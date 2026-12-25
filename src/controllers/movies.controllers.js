/**
 * GET /api/movies?page=<n> — paginated movie listing.
 */
const moviesScraper = require("../scrapers/animesalt/movies");
const { cached } = require("../utils/cache");

const CACHE_TTL = 1800; // 30 minutes

const moviesController = async (req, res, next) => {
  try {
    const page = req.query.page || 1;
    const key = `movies:${page}`;
    const { data, cached: fromCache } = await cached(key, CACHE_TTL, () =>
      moviesScraper(page)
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

module.exports = moviesController;
