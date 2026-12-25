/**
 * "Newly added episodes" scraper: the /tv/ listing on animesalt.me is
 * ordered by latest update, and every card carries its latest episode tag,
 * so the home listing doubles as the new-episodes feed.
 */
const cheerio = require("cheerio");
const { fetchPage, parseCards } = require("./client");

async function newAddedScraper() {
  const html = await fetchPage("/tv/");
  const $ = cheerio.load(html);
  const cards = parseCards($);

  return cards.map((card) => ({
    title: card.title,
    slug: card.slug,
    url: card.url,
    poster: card.poster,
    type: card.type,
    latestEpisode: card.episode,
    languages: card.languages,
  }));
}

module.exports = newAddedScraper;
