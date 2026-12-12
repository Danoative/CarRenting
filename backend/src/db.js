const path = require("node:path");
const mysql = require("mysql2/promise");
const dotenv = require("dotenv");

dotenv.config({ path: path.join(__dirname, "../.env") });

const pool = mysql.createPool({
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT || 3306),
  database: process.env.DB_NAME,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  timezone: "Z",
  ssl: process.env.DB_SSL === "true"
    ? { minVersion: "TLSv1.2", rejectUnauthorized: true }
    : undefined,
  // Needed by MySQL's caching_sha2_password authentication when TLS is not
  // configured (common for local development). Use TLS for remote databases.
  // The server's public key is used only to encrypt the password exchange.
  allowPublicKeyRetrieval: true,
});

module.exports = pool;
