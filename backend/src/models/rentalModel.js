const pool = require("../db");

async function findActiveRentalByUserId(userId, db = pool) {
  // Find the user's most recent confirmed rental.
  const [rows] = await db.execute(
    `SELECT
       r.id,
       r.transaction_id,
       r.user_id,
       r.car_id,
       r.pickup_area,
       r.return_area,
       c.model AS car_model,
       r.driver_license_id,
       r.driver_class,
       r.full_name,
       r.phone,
       r.email,
       r.nationality,
       r.address,
       r.birth_year,
       r.rental_start,
       r.rental_end,
       r.payment_method,
       r.payment_timing,
       CASE
         WHEN r.payment_timing = 'Pay in advance'
          AND r.payment_method IN ('Credit Card', 'Credit Card / Debit Card', 'Mobile Banking')
         THEN 'Paid'
         ELSE t.status
       END AS payment_status,
       r.total_amount,
       r.status,
       r.created_at,
       r.pickup_confirmed_at,
       r.returned_confirmed_at
     FROM rentals AS r
     JOIN cars AS c ON c.id = r.car_id
     LEFT JOIN transactions AS t ON t.rental_id = r.id
     WHERE r.user_id = ?
       AND r.status IN ('Waiting', 'Picked up')
     ORDER BY r.created_at DESC, r.id DESC
     LIMIT 1`,
    [userId],
  );

  return rows[0] ?? null;
}

async function findRentalHistoryByUserId(userId, db = pool) {
  const [rows] = await db.execute(
    `SELECT
       r.id,
       r.transaction_id,
       r.user_id,
       r.car_id,
       r.pickup_area,
       r.return_area,
       c.model AS car_model,
       r.driver_license_id,
       r.driver_class,
       r.full_name,
       r.phone,
       r.email,
       r.nationality,
       r.address,
       r.birth_year,
       r.rental_start,
       r.rental_end,
       r.payment_method,
       r.payment_timing,
       CASE
         WHEN r.payment_timing = 'Pay in advance'
          AND r.payment_method IN ('Credit Card', 'Credit Card / Debit Card', 'Mobile Banking')
         THEN 'Paid'
         ELSE t.status
       END AS payment_status,
       r.total_amount,
       r.status,
       r.created_at,
       r.pickup_confirmed_at,
       r.returned_confirmed_at
     FROM rentals AS r
     LEFT JOIN cars AS c ON c.id = r.car_id
     LEFT JOIN transactions AS t ON t.rental_id = r.id
     WHERE r.user_id = ?
     ORDER BY r.created_at DESC, r.id DESC`,
    [userId],
  );

  return rows;
}

async function createRentalRecord(data) {
  const connection = await pool.getConnection();

  try {
    await connection.beginTransaction();

    // Lock the customer first so two requests cannot book different cars
    // for the same account at the same time.
    const [users] = await connection.execute(
      "SELECT id FROM users WHERE id = ? FOR UPDATE",
      [data.userId],
    );

    if (users.length === 0) {
      await connection.rollback();
      return { status: 401, error: "UNAUTHORIZED", message: "Please log in." };
    }

    // Lock the car before checking its status or reading its daily rate.
    const [cars] = await connection.execute(
      "SELECT status, daily_rate, parking_area FROM cars WHERE id = ? FOR UPDATE",
      [data.carId],
    );

    const car = cars[0];

    if (!car) {
      await connection.rollback();
      return { status: 404, error: "CAR_NOT_FOUND", message: "Car not found." };
    }

    if (car.status !== "AVAILABLE") {
      await connection.rollback();
      return {
        status: 409,
        error: "CAR_UNAVAILABLE",
        message: "This car is no longer available.",
      };
    }

    // Each customer may have only one confirmed reservation.
    const activeRental = await findActiveRentalByUserId(
      data.userId,
      connection,
    );

    if (activeRental) {
      await connection.rollback();
      return {
        status: 409,
        error: "ACTIVE_RENTAL_EXISTS",
        message: "You already have an active reservation.",
      };
    }

    // Two bookings overlap when each starts before the other one ends.
    const [overlaps] = await connection.execute(
      `SELECT id
       FROM rentals
       WHERE car_id = ? AND status IN ('Waiting', 'Picked up')
         AND rental_start < ? AND rental_end > ?
       LIMIT 1`,
      [data.carId, data.endDate, data.startDate],
    );

    if (overlaps.length > 0) {
      await connection.rollback();
      return {
        status: 409,
        error: "RENTAL_OVERLAP",
        message: "This car is already booked for that time.",
      };
    }

    // Use the database rate and the duration calculated by the validator.
    const total = Number(car.daily_rate) * data.billableDays;
    const [sequence] = await connection.execute(
      "INSERT INTO rental_id_sequence () VALUES ()",
    );
    const referenceNumber = String(sequence.insertId).padStart(8, "0");
    const rentalId = `RES-${referenceNumber}`;
    const transactionId = `TXN-${referenceNumber}`;

    // Insert the rental first because the transaction references its ID.
    await connection.execute(
      `INSERT INTO rentals (
         id, transaction_id, user_id, car_id, pickup_area, return_area,
         driver_license_id, driver_class,
         full_name, phone, email, nationality, address, birth_year,
         rental_start, rental_end, payment_method, payment_timing,
         total_amount, status
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Waiting')`,
      [
        rentalId,
        transactionId,
        data.userId,
        data.carId,
        car.parking_area,
        car.parking_area,
        data.driverLicenseId,
        data.driverClass,
        data.fullName,
        data.phone,
        data.email,
        data.nationality,
        data.address,
        data.birthYear,
        data.startDate.toISOString().slice(0, 10),
        data.endDate.toISOString().slice(0, 10),
        data.paymentMethod,
        data.paymentTiming,
        total,
      ],
    );

    // Record payments that are due later as pending until they are confirmed.
    await connection.execute(
      `INSERT INTO transactions
         (id, rental_id, user_id, amount, payment_method, status)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [
        transactionId,
        rentalId,
        data.userId,
        total,
        data.paymentMethod,
        data.paymentTiming === "Pay in advance" ? "Paid" : data.paymentTiming === "Pay after rent" ? "Unpaid" : "Pending",
      ],
    );

    await connection.execute("UPDATE cars SET status = 'RENTED' WHERE id = ?", [
      data.carId,
    ]);

    // Read the saved row using the same connection before committing.
    const row = await findActiveRentalByUserId(data.userId, connection);
    await connection.commit();
    return { row };
  } catch (error) {
    // Undo every database change if any query fails.
    await connection.rollback();
    throw error;
  } finally {
    // Return the connection to the pool on every exit path.
    connection.release();
  }
}

async function cancelRentalRecord(rentalId, actor) {
  const connection = await pool.getConnection();

  try {
    await connection.beginTransaction();

    // Lock the car so booking and cancellation cannot change it at the same time.
    await connection.execute(
      `SELECT id FROM cars
       WHERE id = (SELECT car_id FROM rentals WHERE id = ?)
       FOR UPDATE`,
      [rentalId],
    );

    // Read the current rental status after acquiring the car lock.
    const [rows] = await connection.execute(
      `SELECT user_id, car_id, status
       FROM rentals
       WHERE id = ?
       FOR UPDATE`,
      [rentalId],
    );

    const rental = rows[0];

    if (!rental) {
      await connection.rollback();
      return {
        status: 404,
        error: "RENTAL_NOT_FOUND",
        message: "Reservation not found.",
      };
    }

    // Only the owner or an authorized operations role may cancel this reservation.
    if (
      actor.id !== rental.user_id &&
      !["ADMIN", "STAFF", "MANAGER"].includes(actor.role)
    ) {
      await connection.rollback();
      return {
        status: 403,
        error: "FORBIDDEN",
        message: "You cannot cancel this reservation.",
      };
    }

    // A repeated cancellation must not change a car that was booked again.
    if (rental.status === "Cancelled") {
      await connection.commit();
      return { status: 204 };
    }

    if (!["Waiting", "Picked up"].includes(rental.status)) {
      await connection.rollback();
      return {
        status: 409,
        error: "RENTAL_NOT_CANCELLABLE",
        message: "Only a confirmed reservation can be cancelled.",
      };
    }

    await connection.execute(
      "UPDATE rentals SET status = 'Cancelled' WHERE id = ?",
      [rentalId],
    );

    // Release the car only if no confirmed reservation still needs it.
    // A car under maintenance must keep its current status.
    await connection.execute(
      `UPDATE cars
       SET status = 'AVAILABLE'
       WHERE id = ?
         AND status = 'RENTED'
         AND NOT EXISTS (
           SELECT 1 FROM rentals
           WHERE car_id = ? AND status IN ('Waiting', 'Picked up')
         )`,
      [rental.car_id, rental.car_id],
    );

    await connection.commit();
    return { status: 204 };
  } catch (error) {
    // Undo both changes if either database operation fails.
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

module.exports = {
  findActiveRentalByUserId,
  findRentalHistoryByUserId,
  createRentalRecord,
  cancelRentalRecord,
};
