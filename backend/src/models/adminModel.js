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
async function findRentalsForAdmin({ carId, status, carStatus }) {
  const conditions = [];
  const values = [];

  // Add only the filters supplied by the admin.
  if (carId) {
    conditions.push("r.car_id = ?");
    values.push(carId);
  }

  if (status) {
    conditions.push("r.status = ?");
    values.push(status);
  }

  if (carStatus) {
    conditions.push("c.status = ?");
    values.push(carStatus);
  }

  // Filter values are passed separately as query parameters.
  const where = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";

  const [rows] = await pool.execute(
    `SELECT
       r.id,
       r.transaction_id AS transactionId,
       u.full_name AS userName,
       r.car_id AS carId,
       c.model AS carModel,
       r.rental_start AS startAt,
       r.rental_end AS endAt,
       r.total_amount AS total,
       r.payment_method AS paymentMethod,
       r.status
     FROM rentals AS r
     JOIN users AS u ON u.id = r.user_id
     JOIN cars AS c ON c.id = r.car_id
     ${where}
     ORDER BY r.created_at DESC, r.id DESC`,
    values,
  );

  return rows;
}
async function findTransactionsForAdmin() {
  // Include the account holder's name for the dashboard's Customer column.
  const [rows] = await pool.execute(`
    SELECT
      t.id,
      t.rental_id AS rentalId,
      u.full_name AS userName,
      t.payment_method AS method,
      t.amount,
      t.status,
      t.created_at AS createdAt
    FROM transactions AS t
    JOIN users AS u ON u.id = t.user_id
    ORDER BY t.created_at DESC, t.id DESC
  `);

  return rows;
}

module.exports = { getSummary, findRentalsForAdmin, findTransactionsForAdmin };
