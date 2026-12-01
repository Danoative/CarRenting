const pool = require("../db");

async function findUserByEmail(email) {
  // Use a parameterized query to Look up the account
  const [rows] = await pool.execute(
    `SELECT id, full_name, email, phone, role, password_hash
        FROM users
        WHERE email = ?
        LIMIT 1`,
    [email],
  );

  return rows[0] ?? null;
}

async function createUser({ id, name, email, phone, passwordHash }) {
  // Store the password hash and assign the defauly customer role.
  await pool.execute(
    `INSERT INTO users (id, full_name, email, phone, role, password_hash)
        VALUES (?, ?, ? ,?, ?, ?)`,
    [id, name, email, phone, "USER", passwordHash],
  );
}

async function findAllUsersForAdmin() {
  // Read account fields without exposing password hashes.
  const [rows] = await pool.execute(`
    SELECT
      u.id,
      u.full_name,
      u.email,
      u.phone,
      u.role,
      u.created_at,
      EXISTS (
        SELECT 1
        FROM sessions AS s
        WHERE s.user_id = u.id
          AND s.revoked_at IS NULL
          AND s.expires_at > UTC_TIMESTAMP()
      ) AS is_online
    FROM users AS u
    ORDER BY u.created_at DESC, u.id ASC
  `);

  return rows;
}

module.exports = { findUserByEmail, createUser, findAllUsersForAdmin };
