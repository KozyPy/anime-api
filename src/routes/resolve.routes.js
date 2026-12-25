const resolveController = require("../controllers/resolve.controllers");
const express = require("express");

const resolveRoute = express.Router();

/**
 * @route   GET /api/resolve?url=<embed-url>
 * @desc    Resolve an embed URL through redirects to a direct media URL
 * @access  Public
 */
resolveRoute.get("/", resolveController);

module.exports = resolveRoute;
