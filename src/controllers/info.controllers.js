/**
 * GET /api/info?id=<slug>[&anilist=true]
 *
 * Anime / movie details. With ?anilist=true the response also contains an
 * `anilist` field mapping the title to its AniList entry (issue #3).
 */
const infoScraper = require("../scrapers/animesalt/info");
const { matchByTitle } = require("../scrapers/anilist");
const { cached } = require("../utils/cache");

const CACHE_TTL = 3600; // 1 hour

const infoController = async (req, res, next) => {
  try {
    const id = req.query.id || req.query.slug;

    if (!id) {
      return res.status(400).json({
        success: false,
        message: "id query param is required (?id=<slug>)",
      });
    }

    const slug = String(id).trim().toLowerCase();
    const key = `info:${slug}`;
    const { data, cached: fromCache } = await cached(key, CACHE_TTL, () =>
      infoScraper(slug)
    );

    const results = { ...data };

    // Optional AniList mapping (adds a field, never fails the request).
    if (String(req.query.anilist) === "true") {
      try {
        const match = await matchByTitle(results.title);
        results.anilist = match
          ? {
              id: match.id,
              title: match.title,
              siteUrl: match.siteUrl,
              coverImage: match.coverImage,
              format: match.format,
              status: match.status,
              seasonYear: match.seasonYear,
            }
          : null;
      } catch (err) {
        console.warn("[info] AniList mapping failed:", err.message);
        results.anilist = null;
      }
    }

    res.json({
      success: true,
      cached: fromCache,
      results,
    });
  } catch (err) {
    next(err);
  }
};

module.exports = infoController;
