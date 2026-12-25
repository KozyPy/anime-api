/**
 * AniList integration (GitHub issue #3: "can u map it to anilist").
 *
 * Uses the public AniList GraphQL API (https://graphql.anilist.co) — no
 * account or API key required. Provides:
 *   - searchAnilist(query, page)  -> paginated media search
 *   - getAnilistById(id)          -> single media by AniList id
 *   - matchByTitle(title)         -> best-effort title -> AniList mapping
 *
 * The mapping lets API consumers key everything off a stable AniList id
 * instead of scraper slugs (which change whenever the source site moves).
 */
const axios = require("axios");

const ANILIST_ENDPOINT = "https://graphql.anilist.co";

const MEDIA_FIELDS = `
  id
  title { romaji english native }
  description(asHtml: false)
  format
  status
  episodes
  duration
  averageScore
  popularity
  season
  seasonYear
  genres
  bannerImage
  coverImage { extraLarge large medium color }
  siteUrl
  isAdult
`;

const SEARCH_QUERY = `
  query ($search: String, $page: Int) {
    Page(page: $page, perPage: 20) {
      pageInfo { total currentPage lastPage hasNextPage }
      media(search: $search, type: ANIME, sort: SEARCH_MATCH) {
        ${MEDIA_FIELDS}
      }
    }
  }
`;

const BY_ID_QUERY = `
  query ($id: Int) {
    Media(id: $id, type: ANIME) {
      ${MEDIA_FIELDS}
    }
  }
`;

const client = axios.create({
  timeout: 15000,
  headers: { "Content-Type": "application/json", Accept: "application/json" },
});

async function anilistRequest(query, variables) {
  try {
    const { data } = await client.post(ANILIST_ENDPOINT, { query, variables });
    if (data.errors) {
      const err = new Error(data.errors[0].message || "AniList GraphQL error");
      err.status = 502;
      throw err;
    }
    return data.data;
  } catch (err) {
    if (err.response) {
      const e = new Error(`AniList API responded HTTP ${err.response.status}`);
      e.status = 502;
      throw e;
    }
    throw err;
  }
}

/** Search AniList for anime matching `query`. */
async function searchAnilist(query, page = 1) {
  if (!query || !String(query).trim()) {
    const err = new Error("q query param is required (e.g. ?q=one piece)");
    err.status = 400;
    throw err;
  }
  const data = await anilistRequest(SEARCH_QUERY, {
    search: String(query).trim(),
    page: Math.max(1, parseInt(page, 10) || 1),
  });
  const pageInfo = data.Page.pageInfo;
  return {
    keyword: String(query).trim(),
    currentPage: pageInfo.currentPage,
    total: pageInfo.total,
    lastPage: pageInfo.lastPage,
    hasNextPage: pageInfo.hasNextPage,
    results: data.Page.media,
  };
}

/** Fetch one AniList media entry by its numeric id. */
async function getAnilistById(id) {
  const numericId = parseInt(id, 10);
  if (!numericId || numericId < 1) {
    const err = new Error("id must be a positive integer (AniList anime id)");
    err.status = 400;
    throw err;
  }
  const data = await anilistRequest(BY_ID_QUERY, { id: numericId });
  if (!data.Media) {
    const err = new Error(`No anime found on AniList for id ${numericId}`);
    err.status = 404;
    throw err;
  }
  return data.Media;
}

/** Normalise a title for fuzzy comparison. */
function normalizeTitle(title) {
  return String(title || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

/**
 * Best-effort mapping of a local title to an AniList entry.
 * Returns the closest match or null when nothing is confident enough.
 */
async function matchByTitle(title) {
  if (!title) return null;
  const { results } = await searchAnilist(title, 1);
  if (!results || !results.length) return null;

  const target = normalizeTitle(title);
  let best = null;
  let bestScore = 0;

  for (const media of results) {
    const candidates = [media.title.romaji, media.title.english, media.title.native]
      .filter(Boolean)
      .map(normalizeTitle);

    let score = 0;
    for (const candidate of candidates) {
      if (candidate === target) score = Math.max(score, 100);
      else if (candidate.startsWith(target) || target.startsWith(candidate))
        score = Math.max(score, 80);
      else if (candidate.includes(target) || target.includes(candidate))
        score = Math.max(score, 60);
      else {
        // token overlap
        const a = new Set(candidate.split(" "));
        const b = new Set(target.split(" "));
        const overlap = [...b].filter((t) => a.has(t)).length;
        const overlapScore = b.size ? Math.round((overlap / b.size) * 50) : 0;
        score = Math.max(score, overlapScore);
      }
    }

    if (score > bestScore) {
      bestScore = score;
      best = media;
    }
  }

  // Require a reasonably confident match.
  return bestScore >= 50 ? best : null;
}

module.exports = { searchAnilist, getAnilistById, matchByTitle, normalizeTitle };
