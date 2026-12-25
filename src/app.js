/**
 * anime-api — Express application.
 *
 * Structure:
 *   routes/       thin routers, one per resource
 *   controllers/  request validation + caching + response shaping
 *   scrapers/     source-specific HTML/GraphQL parsing (animesalt/, anilist)
 *   configs/      headers, sources, redis
 *   middlewares/  error + 404 handling
 *   utils/        cache helpers
 */
const express = require("express");
const cors = require("cors");

const homeRoutes = require("./routes/home.routes");
const searchRoutes = require("./routes/search.routes");
const newAddedRoutes = require("./routes/newAdded.routes");
const episodeRoutes = require("./routes/episode.routes");
const infoRoutes = require("./routes/info.routes");
const movieRoutes = require("./routes/movie.routes");
const moviesRoutes = require("./routes/movies.routes");
const seriesRoutes = require("./routes/series.routes");
const streamRoutes = require("./routes/stream.routes");
const genreRoutes = require("./routes/genre.routes");
const anilistRoutes = require("./routes/anilist.routes");
const resolveRoutes = require("./routes/resolve.routes");

const notFound = require("./middlewares/notFound");
const errorHandler = require("./middlewares/error");

const { cacheBackend } = require("./utils/cache");
const { primary } = require("./configs/sources");

const app = express();

app.use(cors());
app.use(express.json());

/**
 * @route  GET /
 * @desc   API index / documentation pointer
 */
app.get("/", (req, res) => {
  res.json({
    success: true,
    name: "anime-api",
    version: "2.0.0",
    source: primary.baseUrl,
    message: "Documentation: https://github.com/KozyPy/anime-api#endpoints",
    endpoints: [
      "/api",
      "/api/search?s=<keyword>",
      "/api/series?page=<n>",
      "/api/movies?page=<n>",
      "/api/newadded",
      "/api/info?id=<slug>[&anilist=true]",
      "/api/episode?id=<slug>&season=<n>",
      "/api/stream?id=<slug>&season=<n>&ep=<episode>",
      "/api/movie?id=<slug>",
      "/api/genre?id=<genre|audio>&page=<n>",
      "/api/anilist?q=<title> | ?id=<anilistId>",
      "/api/resolve?url=<embed-url>",
      "/api/health",
    ],
  });
});

/**
 * @route  GET /api/health
 * @desc   Health / readiness probe (used by uptime monitors and CI smoke tests)
 */
app.get("/api/health", (req, res) => {
  res.json({
    success: true,
    status: "ok",
    uptime: Math.round(process.uptime()),
    timestamp: new Date().toISOString(),
    cache: cacheBackend(),
    source: primary.baseUrl,
  });
});

/**
 * @desc  All API routes (Public)
 */
app.use("/api", homeRoutes);
app.use("/api/search", searchRoutes);
app.use("/api/series", seriesRoutes);
app.use("/api/movies", moviesRoutes);
app.use("/api/newadded", newAddedRoutes);
app.use("/api/info", infoRoutes);
app.use("/api/episode", episodeRoutes);
app.use("/api/stream", streamRoutes);
app.use("/api/movie", movieRoutes);
app.use("/api/genre", genreRoutes);
app.use("/api/anilist", anilistRoutes);
app.use("/api/resolve", resolveRoutes);

app.use(notFound);
app.use(errorHandler);

module.exports = app;
