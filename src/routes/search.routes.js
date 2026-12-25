const searchController = require("../controllers/search.controllers");
const express = require("express");

const searchRoute = express.Router();

/**
 * @route   GET /api/search?s=<keyword>&page=<n>
 * @desc    Search anime by keyword
 * @access  Public
 */
searchRoute.get("/", searchController);

module.exports = searchRoute;
