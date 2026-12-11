const pool = require("../db");

async function findCarById(id) {
  // Pass the car ID as a prepared-statement parameter.
  const [rows] = await pool.execute(
    `SELECT id, model, car_type, license_plate, parking_area,
            daily_rate, status, seats, fuel, transmission
     FROM cars
     WHERE id = ?`,
    [id],
  );

  return rows[0] ?? null;
}

const sortOptions = new Map([
  ["id_asc", "id ASC"],
  ["price_asc", "daily_rate ASC, id ASC"],
  ["price_desc", "daily_rate DESC, id ASC"],
]);

async function findCars({ status, area, type, search, sort }) {
  // Select SQL ordering only from server-controlled values.
  const orderBy = sortOptions.get(sort);
  if (!orderBy) {
    throw new RangeError("Unsupported car sort");
  }
  const [rows] = await pool.execute(
    `SELECT id, model, car_type, license_plate, parking_area,
                daily_rate, status, seats, fuel, transmission
         FROM cars
         WHERE (? = 'ALL' OR status = ?)
           AND (? = 'ALL' OR parking_area = ?)
           AND (? = 'ALL' OR car_type = ?)
           AND (
              id LIKE CONCAT('%', ?, '%')
              OR model LIKE CONCAT('%', ?, '%')
              OR license_plate LIKE CONCAT('%', ?, '%')
              )
          ORDER BY ${orderBy}`,
    [status, status, area, area, type, type, search, search, search],
  );
  return rows;
}

module.exports = { findCarById, findCars };
