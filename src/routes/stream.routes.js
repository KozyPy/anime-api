const streamController = require("../controllers/stream.controllers");
const express = require("express");

const streamRoute = express.Router();

/**
 * @route   GET /api/stream?id=<slug>&season=<n>&ep=<episode>
 * @desc    Resolved embed URLs for one episode
 * @access  Public
 */
streamRoute.get("/", streamController);

module.exports = streamRoute;
