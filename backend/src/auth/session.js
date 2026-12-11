const { createHash } = require("node:crypto");
const pool = require("../db");

async function getSession(request) {
  // Find the session cookie in the request header.
  const sessionCookie = (request.headers.cookie ?? "")
    .split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith("velora_session="));

  if (!sessionCookie) return null;

  const token = sessionCookie.slice("velora_session=".length);
  if (!/^[A-Za-z0-9_-]{43}$/.test(token)) return null;

  // Look up the token hash without storing or logging the raw token.
  const tokenHash = createHash("sha256").update(token).digest("hex");
  const [rows] = await pool.execute(
    `SELECT s.id AS session_id,
            u.id, u.full_name, u.email, u.phone, u.role, u.is_disabled
     FROM sessions AS s
     JOIN users AS u ON u.id = s.user_id
     WHERE s.session_token_hash = ?
       AND s.revoked_at IS NULL
       AND s.expires_at > UTC_TIMESTAMP()
       AND s.id = (
         SELECT MAX(active_session.id)
         FROM sessions AS active_session
         WHERE active_session.user_id = s.user_id
           AND active_session.revoked_at IS NULL
           AND active_session.expires_at > UTC_TIMESTAMP()
       )
       AND u.is_disabled = FALSE
     LIMIT 1`,
    [tokenHash],
  );

  return rows[0] ?? null;
}

async function revokeSession(sessionId) {
  const [rows] = await pool.execute(
    "SELECT user_id FROM sessions WHERE id = ? LIMIT 1",
    [sessionId],
  );
  if (!rows[0]) return;

  // Revoke all account sessions so older sessions cannot become active again.
  await pool.execute(
    `UPDATE sessions
         SET revoked_at = UTC_TIMESTAMP()
         WHERE user_id = ? AND revoked_at IS NULL`,
    [rows[0].user_id],
  );
}

async function createSession(userId, tokenHash) {
  const connection = await pool.getConnection();

  try {
    await connection.beginTransaction();

    // Serialize session creation for the same account.
    await connection.execute("SELECT id FROM users WHERE id = ? FOR UPDATE", [
      userId,
    ]);

    // Keep only the new active session for this account, regardless of device.
    await connection.execute(
      `UPDATE sessions
       SET revoked_at = UTC_TIMESTAMP()
       WHERE user_id = ?
         AND revoked_at IS NULL
         AND expires_at > UTC_TIMESTAMP()`,
      [userId],
    );

    // Create the new session in the same transaction.
    await connection.execute(
      `INSERT INTO sessions
         (user_id, session_token_hash, expires_at)
       VALUES (?, ?, DATE_ADD(UTC_TIMESTAMP(), INTERVAL 8 HOUR))`,
      [userId, tokenHash],
    );

    await connection.commit();
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

module.exports = { getSession, revokeSession, createSession };
