const pool = require("../db");

async function findUserByEmail(email) {
  // Use a parameterized query to Look up the account
  const [rows] = await pool.execute(
    `SELECT id, full_name, email, phone, role, password_hash, is_disabled
        FROM users
        WHERE email = ?
        LIMIT 1`,
    [email],
  );

  return rows[0] ?? null;
}

async function createUser({ name, email, phone, passwordHash }) {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const [sequence] = await connection.execute("INSERT INTO user_id_sequence () VALUES ()");
    const id = `USR-${String(sequence.insertId).padStart(8, "0")}`;
    if (id.length > 12) throw new RangeError("The user ID sequence exceeded the supported ID length.");
    await connection.execute(
      `INSERT INTO users (id, full_name, email, phone, role, password_hash)
       VALUES (?, ?, ?, ?, 'USER', ?)`,
      [id, name, email, phone, passwordHash],
    );
    await connection.commit();
    return id;
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally { connection.release(); }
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
      u.is_disabled,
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

async function updateUserForAdmin(id, { name, email, phone, role }) {
  await pool.execute("UPDATE users SET full_name = ?, email = ?, phone = ?, role = ? WHERE id = ?", [name, email, phone, role, id]);
}

async function createUserForAdmin({ name, email, phone, passwordHash, role }) {
  const prefixes = { USER: "USR", STAFF: "STF", TECHNICIAN: "TEC", MANAGER: "MGR" };
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const [sequence] = await connection.execute("INSERT INTO user_id_sequence () VALUES ()");
    const id = `${prefixes[role]}-${String(sequence.insertId).padStart(8, "0")}`;
    if (id.length > 12) throw new RangeError("The account ID sequence exceeded the supported ID length.");
    await connection.execute("INSERT INTO users (id, full_name, email, phone, role, password_hash) VALUES (?, ?, ?, ?, ?, ?)", [id, name, email, phone, role, passwordHash]);
    await connection.commit();
    return id;
  } catch (error) { await connection.rollback(); throw error; }
  finally { connection.release(); }
}

async function setUserDisabled(id, disabled, actingAdminId) {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const [rows] = await connection.execute("SELECT id, role FROM users WHERE id = ? FOR UPDATE", [id]);
    if (!rows.length) { await connection.rollback(); return "NOT_FOUND"; }
    if (rows[0].id === actingAdminId && disabled) { await connection.rollback(); return "SELF"; }
    await connection.execute("UPDATE users SET is_disabled = ? WHERE id = ?", [disabled, id]);
    if (disabled) await connection.execute("UPDATE sessions SET revoked_at = UTC_TIMESTAMP() WHERE user_id = ? AND revoked_at IS NULL", [id]);
    await connection.commit();
    return "OK";
  } catch (error) { await connection.rollback(); throw error; }
  finally { connection.release(); }
}

async function setUserPasswordForAdmin(id, passwordHash) {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const [rows] = await connection.execute("SELECT id FROM users WHERE id = ? FOR UPDATE", [id]);
    if (!rows.length) { await connection.rollback(); return "NOT_FOUND"; }
    await connection.execute("UPDATE users SET password_hash = ? WHERE id = ?", [passwordHash, id]);
    await connection.execute("UPDATE sessions SET revoked_at = UTC_TIMESTAMP() WHERE user_id = ? AND revoked_at IS NULL", [id]);
    await connection.commit();
    return "OK";
  } catch (error) { await connection.rollback(); throw error; }
  finally { connection.release(); }
}

module.exports = { findUserByEmail, createUser, createUserForAdmin, findAllUsersForAdmin, updateUserForAdmin, setUserDisabled, setUserPasswordForAdmin };
