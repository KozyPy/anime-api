/**
 * Stream scraper: resolves embed URLs for a specific episode of a show.
 *
 * The animesalt detail page embeds every server for every episode inline,
 * so this reuses the episode scraper and picks the requested episode.
 * Accepts `ep` as a number ("8"), an episode slug ("ep-8") or a title
 * ("Episode 8").
 */
const episodeScraper = require("./episodes");
const { cleanText } = require("./client");
const { resolveStream } = require("../resolver");

async function streamScraper(animeId, season = 1, ep = 1) {
  const data = await episodeScraper(animeId, season);
  if (!data.episodes.length) return [];

  const epKey = cleanText(String(ep)).toLowerCase();

  const match =
    data.episodes.find((e) => e.slug && cleanText(e.slug).toLowerCase() === epKey) ||
    data.episodes.find((e) => String(e.episode) === epKey) ||
    data.episodes.find((e) => cleanText(e.title).toLowerCase() === epKey) ||
    // "8x12"-style "seasonxepisode" input
    data.episodes.find((e) => `${e.season}x${e.episode}` === epKey) ||
    data.episodes[parseInt(epKey, 10) - 1] ||
    null;

  if (!match) return [];

  // Best-effort: resolve each server's embed through its redirect chain so
  // clients get a directly playable URL when one exists (`direct` field).
  // Failures degrade to the original embed URL — never block the response.
  const servers = await Promise.all(
    match.servers.map(async (server) => {
      if (!server.embed) return server;
      try {
        const resolved = await resolveStream(server.embed);
        return {
          ...server,
          finalUrl: resolved.finalUrl,
          direct: resolved.direct ? resolved.mediaUrl : null,
          provider: resolved.provider,
        };
      } catch {
        return server;
      }
    })
  );

  return {
    slug: data.slug,
    season: match.season,
    episode: match.episode,
    title: match.title,
    servers,
  };
}

module.exports = streamScraper;
