const episodeController = require("../controllers/episode.controllers");
const express = require("express");

const episodeRoute = express.Router();

/**
 * @route   GET /api/episode?id=<slug>&season=<n>
 * @desc    Episode list for a show (incl. embedded servers per episode)
 * @access  Public
 */
episodeRoute.get("/", episodeController);

module.exports = episodeRoute;
