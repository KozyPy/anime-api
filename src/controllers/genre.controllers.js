/**
 * GET /api/genre?id=<genre|audio>&page=<n>
 *
 * Examples: ?id=action  ?id=comedy  ?id=hindi  ?id=audio:tamil
 */
const genreScraper = require("../scrapers/animesalt/genre");
const { cached } = require("../utils/cache");

const CACHE_TTL = 1800; // 30 minutes

const genreController = async (req, res, next) => {
  try {
    const id = req.query.id;
    const page = req.query.page || 1;

    if (!id) {
      return res.status(400).json({
        success: false,
        message: "id query param is required (?id=action)",
      });
    }

    const key = `genre:${String(id).trim().toLowerCase()}:${page}`;
    const { data, cached: fromCache } = await cached(key, CACHE_TTL, () =>
      genreScraper(id, page)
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

module.exports = genreController;
