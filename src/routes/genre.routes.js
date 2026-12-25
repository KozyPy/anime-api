const genreController = require("../controllers/genre.controllers");
const express = require("express");

const genreRoute = express.Router();

/**
 * @route   GET /api/genre?id=<genre|audio>&page=<n>
 * @desc    Browse by genre or audio language (e.g. action, hindi, tamil)
 * @access  Public
 */
genreRoute.get("/", genreController);

module.exports = genreRoute;
