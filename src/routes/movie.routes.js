const movieController = require("../controllers/movie.controllers");
const express = require("express");

const movieRoute = express.Router();

/**
 * @route   GET /api/movie?id=<slug>
 * @desc    Movie details + stream links in one call
 * @access  Public
 */
movieRoute.get("/", movieController);

module.exports = movieRoute;
