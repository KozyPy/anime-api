/**
 * GET /api/resolve?url=<embed-url>
 *
 * Follows the embed's redirect chain and returns the best directly
 * playable media URL (fixes stream-redirect bounce pages).
 */
const { resolveStream } = require("../scrapers/resolver");
const { cached } = require("../utils/cache");

const CACHE_TTL = 3600; // resolved streams stay valid for an hour

const resolveController = async (req, res, next) => {
  try {
    const url = req.query.url;
    if (!url) {
      return res.status(400).json({
        success: false,
        message: "url query param is required (?url=<embed url>)",
      });
    }

    const key = `resolve:${url}`;
    const { data, cached: fromCache } = await cached(key, CACHE_TTL, () =>
      resolveStream(url)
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

module.exports = resolveController;
