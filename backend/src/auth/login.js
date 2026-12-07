const express = require("express");
const { createHash, randomBytes } = require("node:crypto");
const pool = require("../db");
const { verifyPassword } = require("./password");
const { error } = require("node:console");

const router = express.Router();
const SESSION_AGE_SECONDS = 8 * 60 * 60;

router.post("/api/auth/login", async (request, response) => {

});

module.exports = router;
