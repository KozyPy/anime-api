const homeController = require("../controllers/home.controllers");
const express = require("express");

const homeRoute = express.Router();

/**
 * @route   GET /api
 * @desc    Home payload: latest series, movies, cartoons, new arrivals
 * @access  Public
 */
homeRoute.get("/", homeController);

module.exports = homeRoute;
