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
       AND u.is_disabled = FALSE
     LIMIT 1`,
    [tokenHash],
  );

  return rows[0] ?? null;
}

async function revokeSession(sessionId) {
  // Revoke only the session used by this request.
  await pool.execute(
    `UPDATE sessions
         SET revoked_at = UTC_TIMESTAMP()
         WHERE id = ? AND revoked_at IS NULL`,
    [sessionId],
  );
}

async function createSession(userId, tokenHash, deviceHash) {
  const connection = await pool.getConnection();

  try {
    await connection.beginTransaction();

    // Serialize session creation for the same account.
    await connection.execute("SELECT id FROM users WHERE id = ? FOR UPDATE", [
      userId,
    ]);

    // Revoke active sessions for this account and device.
    await connection.execute(
      `UPDATE sessions
       SET revoked_at = UTC_TIMESTAMP()
       WHERE user_id = ?
         AND device_fingerprint_hash = ?
         AND revoked_at IS NULL
         AND expires_at > UTC_TIMESTAMP()`,
      [userId, deviceHash],
    );

    // Create the new session in the same transaction.
    await connection.execute(
      `INSERT INTO sessions
         (user_id, session_token_hash, device_fingerprint_hash, expires_at)
       VALUES (?, ?, ?, DATE_ADD(UTC_TIMESTAMP(), INTERVAL 8 HOUR))`,
      [userId, tokenHash, deviceHash],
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
