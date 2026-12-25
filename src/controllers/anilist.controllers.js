/**
 * GET /api/anilist — AniList mapping endpoints (issue #3).
 *
 *   ?q=<title>[&page=<n>]  -> search AniList for matching anime
 *   ?id=<anilistId>        -> fetch one AniList anime by id
 */
const { searchAnilist, getAnilistById } = require("../scrapers/anilist");
const { cached } = require("../utils/cache");

const CACHE_TTL = 86400; // AniList data is stable: cache for a day

const anilistController = async (req, res, next) => {
  try {
    const { q, id, page = 1 } = req.query;

    if (id) {
      const key = `anilist:id:${id}`;
      const { data, cached: fromCache } = await cached(key, CACHE_TTL, () =>
        getAnilistById(id)
      );
      return res.json({ success: true, cached: fromCache, results: data });
    }

    if (!q || !String(q).trim()) {
      return res.status(400).json({
        success: false,
        message: "Provide ?q=<search term> or ?id=<anilist id>",
      });
    }

    const key = `anilist:search:${String(q).trim().toLowerCase()}:${page}`;
    const { data, cached: fromCache } = await cached(key, CACHE_TTL, () =>
      searchAnilist(q, page)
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

module.exports = anilistController;
