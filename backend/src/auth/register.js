const express = require("express");
const { randomBytes } = require("node:crypto");
const pool = require("../db");
const { hashPassword } = require("./password");

const router = express.Router();

router.post("/api/auth/register", async (request, response) => {});

module.exports = router;
