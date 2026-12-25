/**
 * GET /api/stream?id=<slug>&season=<n>&ep=<episode>
 *
 * Resolves the embeddable stream URLs for one episode.
 * `ep` accepts numbers ("8"), slugs ("ep-8") or titles ("Episode 8").
 * `season` is optional (defaults to 1).
 */
const streamScraper = require("../scrapers/animesalt/streams");
const { cached } = require("../utils/cache");

const CACHE_TTL = 3600; // 1 hour

const streamController = async (req, res, next) => {
  try {
    const { id, season = 1, ep } = req.query;

    if (!id || !ep) {
      return res.status(400).json({
        success: false,
        message: "Missing required query parameters (id, ep)",
      });
    }

    const key = `stream:${String(id).trim().toLowerCase()}:${season}:${ep}`;
    const { data, cached: fromCache } = await cached(key, CACHE_TTL, () =>
      streamScraper(id, season, ep)
    );

    if (!data || !data.servers || !data.servers.length) {
      return res.status(404).json({
        success: false,
        message: `No streams found for ${id} episode ${ep}`,
        results: [],
      });
    }

    res.json({
      success: true,
      cached: fromCache,
      results: data,
    });
  } catch (err) {
    next(err);
  }
};

module.exports = streamController;
