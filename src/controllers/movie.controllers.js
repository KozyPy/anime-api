/**
 * GET /api/movie?id=<slug>
 *
 * Movie details + its stream links in one call (movies are single "episode"
 * titles on the source site).
 */
const infoScraper = require("../scrapers/animesalt/info");
const streamScraper = require("../scrapers/animesalt/streams");
const { cached } = require("../utils/cache");

const CACHE_TTL = 3600; // 1 hour

const movieController = async (req, res, next) => {
  try {
    const id = req.query.id || req.query.slug;

    if (!id) {
      return res.status(400).json({
        success: false,
        message: "id query param is required (?id=<slug>)",
      });
    }

    const slug = String(id).trim().toLowerCase();
    const key = `movie:${slug}`;
    const { data, cached: fromCache } = await cached(key, CACHE_TTL, async () => {
      const [info, streams] = await Promise.all([
        infoScraper(slug),
        streamScraper(slug, 1, 1).catch(() => null),
      ]);
      return {
        ...info,
        stream: streams && streams.servers ? streams.servers : [],
      };
    });

    res.json({
      success: true,
      cached: fromCache,
      results: data,
    });
  } catch (err) {
    next(err);
  }
};

module.exports = movieController;
