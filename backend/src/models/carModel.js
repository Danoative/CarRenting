const pool = require("../db");

async function findCarById(id, db = pool) {
  // Pass the car ID as a prepared-statement parameter.
  const [rows] = await db.execute(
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

async function findCars({ status, area, search, sort }) {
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
           AND (
              id LIKE CONCAT('%', ?, '%')
              OR model LIKE CONCAT('%', ?, '%')
              OR license_plate LIKE CONCAT('%', ?, '%')
              )
          ORDER BY ${orderBy}`,
    [status, status, area, area, search, search, search],
  );
  return rows;
}
async function insertCar(car) {
  // Use placeholders for all values supplied to the insert.
  await pool.execute(
    `INSERT INTO cars (
       id, model, car_type, license_plate, parking_area,
       daily_rate, status, seats, fuel, transmission
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      car.id,
      car.model,
      car.type,
      car.plate,
      car.area,
      car.rate,
      car.status,
      car.seats,
      car.fuel,
      car.transmission,
    ],
  );
}

// Map API fields to trusted SQL column names.
const carColumns = new Map([
  ["model", "model"],
  ["type", "car_type"],
  ["plate", "license_plate"],
  ["area", "parking_area"],
  ["rate", "daily_rate"],
  ["seats", "seats"],
  ["fuel", "fuel"],
  ["transmission", "transmission"],
  ["status", "status"],
]);

async function updateCarById(id, changes) {
  const connection = await pool.getConnection();

  try {
    await connection.beginTransaction();

    // Booking and editing must agree on the current car status.
    const [rows] = await connection.execute(
      "SELECT status FROM cars WHERE id = ? FOR UPDATE",
      [id],
    );

    if (rows.length === 0) {
      await connection.rollback();
      return { status: 404, error: "CAR_NOT_FOUND", message: "Car not found." };
    }

    if (Object.hasOwn(changes, "status") && rows[0].status === "RENTED") {
      await connection.rollback();
      return {
        status: 409,
        error: "CAR_IS_RENTED",
        message: "The status of a rented car cannot be changed.",
      };
    }

    // Only server-defined column names appear in SQL. Values use placeholders.
    const assignments = [];
    const values = [];

    for (const [field, column] of carColumns) {
      if (Object.hasOwn(changes, field)) {
        assignments.push(`${column} = ?`);
        values.push(changes[field]);
      }
    }

    await connection.execute(
      `UPDATE cars SET ${assignments.join(", ")} WHERE id = ?`,
      [...values, id],
    );

    const row = await findCarById(id, connection);
    await connection.commit();
    return { row };
  } catch (error) {
    // Roll back all changes, including updates rejected by a unique constraint.
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

async function deleteCarById(id) {
  const connection = await pool.getConnection();

  try {
    await connection.beginTransaction();

    // Lock the same car row used by the booking flow.
    const [rows] = await connection.execute(
      "SELECT status FROM cars WHERE id = ? FOR UPDATE",
      [id],
    );

    if (rows.length === 0) {
      await connection.rollback();
      return {
        status: 404,
        error: "CAR_NOT_FOUND",
        message: "Car not found.",
      };
    }

    if (rows[0].status === "RENTED") {
      await connection.rollback();
      return {
        status: 409,
        error: "CAR_IS_RENTED",
        message: "A rented car cannot be deleted.",
      };
    }

    // The foreign key protects all rental history, including cancelled rentals.
    await connection.execute("DELETE FROM cars WHERE id = ?", [id]);

    await connection.commit();
    return { status: 204 };
  } catch (error) {
    await connection.rollback();

    if (error.code === "ER_ROW_IS_REFERENCED_2") {
      return {
        status: 409,
        error: "CAR_HAS_RENTALS",
        message: "This car has rental history and cannot be deleted.",
      };
    }

    throw error;
  } finally {
    connection.release();
  }
}

module.exports = {
  findCarById,
  findCars,
  insertCar,
  updateCarById,
  deleteCarById,
};
