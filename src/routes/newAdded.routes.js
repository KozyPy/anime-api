const newAddedController = require("../controllers/newAdded.controllers");
const express = require("express");

const newAddedRoute = express.Router();

/**
 * @route   GET /api/newadded
 * @desc    Recently updated anime with latest episode
 * @access  Public
 */
newAddedRoute.get("/", newAddedController);

module.exports = newAddedRoute;
