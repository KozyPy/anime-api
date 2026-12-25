const seriesController = require("../controllers/series.controllers");
const express = require("express");

const seriesRoute = express.Router();

/**
 * @route   GET /api/series?page=<n>
 * @desc    Paginated series listing
 * @access  Public
 */
seriesRoute.get("/", seriesController);

module.exports = seriesRoute;
