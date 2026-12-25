const moviesController = require("../controllers/movies.controllers");
const express = require("express");

const moviesRoute = express.Router();

/**
 * @route   GET /api/movies?page=<n>
 * @desc    Paginated movie listing
 * @access  Public
 */
moviesRoute.get("/", moviesController);

module.exports = moviesRoute;
