const anilistController = require("../controllers/anilist.controllers");
const express = require("express");

const anilistRoute = express.Router();

/**
 * @route   GET /api/anilist?q=<title>[&page=<n>]  |  ?id=<anilistId>
 * @desc    Map titles to AniList ids (issue #3)
 * @access  Public
 */
anilistRoute.get("/", anilistController);

module.exports = anilistRoute;
