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

async function getRentals({ carId = "ALL", status = "ALL", carStatus = "ALL" } = {}) {
  const pool = require("../db");
  const [rows] = await pool.execute(
    `SELECT r.id, r.transaction_id, r.user_id, u.full_name AS user_name,
            r.car_id, c.model AS car_model, r.rental_start, r.rental_end,
            r.payment_method,
            CASE
              WHEN r.payment_timing = 'Pay in advance'
               AND r.payment_method IN ('Credit Card', 'Credit Card / Debit Card', 'Mobile Banking')
              THEN 'Paid'
              ELSE t.status
            END AS payment_status,
            r.total_amount, r.status
     FROM rentals AS r
     JOIN users AS u ON u.id = r.user_id
     JOIN cars AS c ON c.id = r.car_id
     LEFT JOIN transactions AS t ON t.rental_id = r.id
     WHERE (? = 'ALL' OR r.car_id = ?)
       AND (? = 'ALL' OR r.status = ?)
       AND (? = 'ALL' OR c.status = ?)
     ORDER BY r.created_at DESC`,
    [carId, carId, status, status, carStatus, carStatus],
  );
  return rows.map((row) => ({
    id: row.id, transactionId: row.transaction_id, userId: row.user_id,
    userName: row.user_name, carId: row.car_id, carModel: row.car_model,
    start: row.rental_start, end: row.rental_end,
    paymentMethod: row.payment_method, paymentStatus: row.payment_status, total: Number(row.total_amount), status: row.status,
  }));
}

async function getTransactions() {
  const pool = require("../db");
  const [rows] = await pool.execute(
    `SELECT t.id, t.rental_id, u.full_name AS user_name, t.amount,
            t.payment_method, r.payment_timing, t.status, t.created_at
     FROM transactions AS t
     JOIN users AS u ON u.id = t.user_id
     JOIN rentals AS r ON r.id = t.rental_id
     ORDER BY t.created_at DESC`,
  );
  return rows.map((row) => ({
    id: row.id, rentalId: row.rental_id, userName: row.user_name,
    amount: Number(row.amount), method: row.payment_method,
    status: row.status, paymentTiming: row.payment_timing, createdAt: row.created_at,
  }));
}

module.exports = { getSummary, getRentals, getTransactions };
