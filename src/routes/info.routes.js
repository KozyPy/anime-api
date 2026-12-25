const infoController = require("../controllers/info.controllers");
const express = require("express");

const infoRoute = express.Router();

/**
 * @route   GET /api/info?id=<slug>[&anilist=true]
 * @desc    Anime / movie details (optionally mapped to AniList)
 * @access  Public
 */
infoRoute.get("/", infoController);

module.exports = infoRoute;
