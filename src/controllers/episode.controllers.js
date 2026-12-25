/**
 * GET /api/episode?id=<slug>&season=<n>
 *
 * Full episode list for a show, including the streaming servers embedded
 * in each episode tile.
 */
const episodeScraper = require("../scrapers/animesalt/episodes");
const { cached } = require("../utils/cache");

const CACHE_TTL = 1800; // 30 minutes

const episodeController = async (req, res, next) => {
  try {
    const id = req.query.id || req.query.slug;
    const season = req.query.season || 1;

    if (!id) {
      return res.status(400).json({
        success: false,
        message: "id query param is required (?id=<slug>)",
      });
    }

    const key = `episode:${String(id).trim().toLowerCase()}:${season}`;
    const { data, cached: fromCache } = await cached(key, CACHE_TTL, () =>
      episodeScraper(id, season)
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

module.exports = episodeController;
