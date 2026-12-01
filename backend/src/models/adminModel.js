const pool = require("../db");

async function getSummary() {
  // Count customer accounts and customers with an active session.
  const [[users]] = await pool.execute(`
    SELECT
      COUNT(*) AS totalUsers,
      SUM(role = 'ADMIN') AS totalAdmins,
      SUM(
        role = 'USER' AND EXISTS (
          SELECT 1
          FROM sessions
          WHERE sessions.user_id = users.id
            AND sessions.revoked_at IS NULL
            AND sessions.expires_at > UTC_TIMESTAMP()
        )
      ) AS onlineUsers
    FROM users
    WHERE role IN ('USER', 'ADMIN')
  `);

  // Count cars by their current status.
  const [[cars]] = await pool.execute(`
    SELECT
      COUNT(*) AS totalCars,
      SUM(status = 'RENTED') AS rentedCars,
      SUM(status = 'MAINTENANCE') AS maintenanceCars
    FROM cars
  `);

  return {
    totalUsers: Number(users.totalUsers) - Number(users.totalAdmins || 0),
    onlineUsers: Number(users.onlineUsers || 0),
    totalCars: Number(cars.totalCars),
    rentedCars: Number(cars.rentedCars || 0),
    maintenanceCars: Number(cars.maintenanceCars || 0),
    totalAdmins: Number(users.totalAdmins || 0),
  };
}

module.exports = { getSummary };
