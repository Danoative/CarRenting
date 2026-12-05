const bcrypt = require("bcrypt");

const SALT_ROUNDS = 12;

//Create a password hash to store in the database.

async function hashPassword(password) {
  return bcrypt.hash(password, SALT_ROUNDS);
}

//Check a Login password against the stored hash.
async function verifyPassword(password, passwordHash) {
  return bcrypt.compare(password, passwordHash);
}

module.exports = {
  hashPassword,
  verifyPassword,
};
