const express = require("express");
const { randomBytes } = require("node:crypto");
const pool = require("../db");
const { hashPassword } = require("./password");

const router = express.Router();

router.post("/", async (request, response) => {
  const { name, email, phone, password } = request.body ?? {};

  // Validate the fields before using string methods or saving data.
  if (
    typeof name !== "string" ||
    typeof email !== "string" ||
    typeof phone !== "string" ||
    typeof password !== "string"
  ) {
    return response.status(400).json({
      error: "INVALID_INPUT",
      message: "Name, email, phone, and password are required.",
    });
  }

  const cleanName = name.trim();
  const cleanEmail = email.trim().toLowerCase();
  const cleanPhone = phone.trim();

  // Keep values within the limits of the users table and bcrypt.
  if (
    !cleanName ||
    cleanName.length > 120 ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail) ||
    cleanEmail.length > 190 ||
    !cleanPhone ||
    cleanPhone.length > 30 ||
    password.length < 8 ||
    Buffer.byteLength(password, "utf8") > 72
  ) {
    return response.status(400).json({
      error: "INVALID_INPUT",
      message: "Check your name, email, phone, and password.",
    });
  }

  try {
    // Generate an ID that fits the CHAR(12) column.
    const userId = `U${randomBytes(8).toString("base64url")}`;
    const passwordHash = await hashPassword(password);

    // Use placeholders to pass user input safely to MySQL.
    await pool.execute(
      `INSERT INTO users (id, full_name, email, phone, role, password_hash)
        VALUES (?, ? ,?, ? ,?, ?)`,
      [userId, cleanName, cleanEmail, cleanPhone, "USER", passwordHash],
    );

    // Return only the fields needed by the frontend
    return response.status(201).json({
      id: userId,
      name: cleanName,
      email: cleanEmail,
      phone: cleanPhone,
      role: "USER",
    });
  } catch (error) {
    if (error.code === "ER_DUP_ENTRY") {
      return response.status(409).json({
        error: "DUPLICATE_USER",
        message:
          "The account could not be created beacause a value is already in use.",
      });
    }

    console.error("Registration failed:", error.code || error.message);

    return response.status(500).json({
      error: "DATABASE_ERROR",
      message: "Could not create the accound.",
    });
  }
});

module.exports = router;
