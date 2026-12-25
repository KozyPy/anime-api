/**
 * GET /api — home payload (latest series, movies, cartoons, new arrivals).
 */
const homeScraper = require("../scrapers/animesalt/home");
const { cached } = require("../utils/cache");

const CACHE_KEY = "home";
const CACHE_TTL = 600; // 10 minutes

const homeController = async (req, res, next) => {
  try {
    const { data, cached: fromCache } = await cached(CACHE_KEY, CACHE_TTL, homeScraper);
    res.json({
      success: true,
      cached: fromCache,
      results: data,
    });
  } catch (err) {
    next(err);
  }
};

module.exports = homeController;
