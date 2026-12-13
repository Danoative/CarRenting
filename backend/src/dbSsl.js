const fs = require("node:fs");
const path = require("node:path");

function createDatabaseSslOptions(
  env = process.env,
  { backendDirectory = path.resolve(__dirname, ".."), readFileSync = fs.readFileSync } = {},
) {
  if (env.DB_SSL !== "true") return undefined;

  const options = { minVersion: "TLSv1.2", rejectUnauthorized: true };
  if (env.DB_SSL_CA) {
    options.ca = readFileSync(path.resolve(backendDirectory, env.DB_SSL_CA));
  }
  return options;
}

module.exports = { createDatabaseSslOptions };