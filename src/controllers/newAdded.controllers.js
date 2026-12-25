/**
 * GET /api/newadded — recently updated anime with their latest episode.
 */
const newAddedScraper = require("../scrapers/animesalt/newAdded");
const { cached } = require("../utils/cache");

const CACHE_TTL = 600; // 10 minutes

const newAddedController = async (req, res, next) => {
  try {
    const { data, cached: fromCache } = await cached("newadded", CACHE_TTL, newAddedScraper);

    res.json({
      success: true,
      cached: fromCache,
      count: data.length,
      results: data,
    });
  } catch (err) {
    next(err);
  }
};

module.exports = newAddedController;
