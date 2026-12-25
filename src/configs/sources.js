/**
 * Central source configuration for all scrapers.
 *
 * The upstream anime sites change domains frequently. Keep every scraper
 * pointing at `primary` (via the shared client) so a domain change is a
 * one-line fix here instead of a hunt through every scraper file.
 */
module.exports = {
  /** Primary scraping source: Hindi/Tamil/Telugu dubbed anime. */
  primary: {
    name: "animesalt",
    baseUrl: "https://animesalt.me",
  },

  /**
   * Known mirrors / historical domains. Documented for reference and used
   * as fallbacks by `fetchWithFallback` when the primary is unreachable.
   */
  knownMirrors: [
    "https://animesalt.me",
    "https://animesalt.ac",
    "https://multishows.top",
    "https://gokuhd.com",
    "https://desidubanime.me",
    "https://toonstream.us",
  ],
};
