const { randomBytes } = require("node:crypto");
const pool = require("../db");

const PAYMENT_METHODS = new Set(["Mobile Banking", "Credit Card", "Cash"]);
const PAYMENT_TIMINGS = new Set(["Pay in advance", "Pay in person", "Pay after rent"]);
const REQUIRED_FIELDS = [
  "driverLicenseId", "driverClass", "fullName", "phone", "email",
  "nationality", "address", "birthYear", "carId", "start", "end",
  "paymentMethod", "paymentTiming",
];

function newId(prefix) {
  // rentals.id and transactions.id are CHAR(12): 4-character prefix plus 8 hex chars.
  return `${prefix}${randomBytes(4).toString("hex").toUpperCase()}`;
}

function parseDate(value) {
  if (typeof value !== "string" || !value.trim()) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function asSqlDate(date) {
  return date.toISOString().slice(0, 19).replace("T", " ");
}

function invalid(message) {
  return { error: "VALIDATION_ERROR", message };
}

async function createRental(request, response, next) {
  const body = request.body ?? {};
  if (REQUIRED_FIELDS.some((field) => body[field] === undefined || body[field] === null || body[field] === "")) {
    return response.status(422).json(invalid("Complete all required reservation fields."));
  }

  const textLimits = { driverLicenseId: 40, fullName: 120, phone: 30, email: 190, nationality: 80, address: 255, carId: 12 };
  for (const [field, max] of Object.entries(textLimits)) {
    if (typeof body[field] !== "string" || !body[field].trim() || body[field].trim().length > max) {
      return response.status(422).json(invalid(`${field} is invalid.`));
    }
  }
  const email = body.email.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return response.status(422).json(invalid("Enter a valid email address."));
  if (!["B1", "B2"].includes(body.driverClass)) return response.status(422).json(invalid("Driver class must be B1 or B2."));
  const birthYear = Number(body.birthYear);
  if (!Number.isInteger(birthYear) || new Date().getFullYear() - birthYear < 18 || birthYear < 1900) return response.status(422).json(invalid("The driver must be at least 18 years old."));
  if (!PAYMENT_METHODS.has(body.paymentMethod)) return response.status(422).json(invalid("Select a supported payment method."));
  if (!PAYMENT_TIMINGS.has(body.paymentTiming)) return response.status(422).json(invalid("Select a supported payment timing."));

  const start = parseDate(body.start);
  const end = parseDate(body.end);
  if (!start || !end || end <= start) return response.status(422).json(invalid("Rental end must be after rental start."));
  if (end - start <= 2 * 60 * 60 * 1000) return response.status(422).json(invalid("Rental duration must be longer than two hours."));

  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    // Lock the car row so concurrent booking requests serialize before checking overlap.
    const [cars] = await connection.execute(
      "SELECT id, model, status, daily_rate FROM cars WHERE id = ? FOR UPDATE",
      [body.carId.trim()],
    );
    const car = cars[0];
    if (!car) {
      await connection.rollback();
      return response.status(404).json({ error: "CAR_NOT_FOUND", message: "Car not found." });
    }
    if (car.status !== "AVAILABLE") {
      await connection.rollback();
      return response.status(409).json({ error: "CAR_UNAVAILABLE", message: "That car is not available." });
    }

    const [overlaps] = await connection.execute(
      `SELECT id FROM rentals
       WHERE car_id = ? AND status = 'Confirmed'
         AND rental_start < ? AND rental_end > ?
       LIMIT 1 FOR UPDATE`,
      [car.id, asSqlDate(end), asSqlDate(start)],
    );
    if (overlaps.length) {
      await connection.rollback();
      return response.status(409).json({ error: "RENTAL_OVERLAP", message: "This car already has a reservation during that time." });
    }

    const [existingRentals] = await connection.execute(
      "SELECT id FROM rentals WHERE user_id = ? AND status = 'Confirmed' LIMIT 1 FOR UPDATE",
      [request.session.id],
    );
    if (existingRentals.length) {
      await connection.rollback();
      return response.status(409).json({ error: "ACTIVE_RENTAL_EXISTS", message: "You already have an active reservation." });
    }

    const durationDays = Math.ceil((end - start) / (24 * 60 * 60 * 1000));
    const total = durationDays * Number(car.daily_rate);
    const rentalId = newId("REN-");
    const transactionId = newId("TXN-");
    await connection.execute(
      `INSERT INTO rentals
       (id, transaction_id, user_id, car_id, driver_license_id, driver_class,
        full_name, phone, email, nationality, address, birth_year, rental_start,
        rental_end, payment_method, payment_timing, total_amount, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Confirmed')`,
      [rentalId, transactionId, request.session.id, car.id, body.driverLicenseId.trim(), body.driverClass,
        body.fullName.trim(), body.phone.trim(), email, body.nationality.trim(), body.address.trim(), birthYear,
        asSqlDate(start), asSqlDate(end), body.paymentMethod, body.paymentTiming, total],
    );
    await connection.execute(
      `INSERT INTO transactions (id, rental_id, user_id, amount, payment_method, status)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [transactionId, rentalId, request.session.id, total, body.paymentMethod, body.paymentTiming === "Pay in advance" || body.paymentMethod === "Credit Card" ? "Paid" : "Pending"],
    );
    await connection.execute("UPDATE cars SET status = 'RENTED' WHERE id = ?", [car.id]);
    await connection.commit();

    return response.status(201).json({
      id: rentalId, transactionId, userId: request.session.id,
      userName: request.session.full_name, carId: car.id, carModel: car.model,
      driverLicenseId: body.driverLicenseId.trim(), driverClass: body.driverClass,
      fullName: body.fullName.trim(), phone: body.phone.trim(), email,
      nationality: body.nationality.trim(), address: body.address.trim(), birthYear,
      start: start.toISOString(), end: end.toISOString(), paymentMethod: body.paymentMethod,
      paymentTiming: body.paymentTiming, total, status: "Confirmed", createdAt: new Date().toISOString(),
    });
  } catch (error) {
    await connection.rollback();
    return next(error);
  } finally {
    connection.release();
  }
}

async function getMyRental(request, response, next) {
  try {
    const [rows] = await pool.execute(
      `SELECT r.id, r.transaction_id, r.user_id, u.full_name AS user_name,
              r.car_id, c.model AS car_model, r.driver_license_id, r.driver_class,
              r.full_name, r.phone, r.email, r.nationality, r.address, r.birth_year,
              r.rental_start, r.rental_end, r.payment_method, r.payment_timing,
              r.total_amount, r.status, r.created_at, r.pickup_confirmed_at, r.returned_confirmed_at
       FROM rentals r JOIN users u ON u.id = r.user_id JOIN cars c ON c.id = r.car_id
       WHERE r.user_id = ? AND r.status = 'Confirmed'
       ORDER BY r.created_at DESC LIMIT 1`,
      [request.session.id],
    );
    const row = rows[0];
    if (!row) return response.status(200).json(null);
    return response.status(200).json({
      id: row.id, transactionId: row.transaction_id, userId: row.user_id,
      userName: row.user_name, carId: row.car_id, carModel: row.car_model,
      driverLicenseId: row.driver_license_id, driverClass: row.driver_class,
      fullName: row.full_name, phone: row.phone, email: row.email,
      nationality: row.nationality, address: row.address, birthYear: row.birth_year,
      start: row.rental_start, end: row.rental_end, paymentMethod: row.payment_method,
      paymentTiming: row.payment_timing, total: Number(row.total_amount), status: row.status,
      createdAt: row.created_at,
      pickupConfirmedAt: row.pickup_confirmed_at,
      returnedConfirmedAt: row.returned_confirmed_at,
    });
  } catch (error) { return next(error); }
}

async function cancelRental(request, response, next) {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const [rows] = await connection.execute(
      "SELECT id, car_id, user_id, status FROM rentals WHERE id = ? FOR UPDATE",
      [request.params.id],
    );
    const rental = rows[0];
    if (!rental || (rental.user_id !== request.session.id && !["ADMIN", "STAFF", "MANAGER"].includes(request.session.role))) {
      await connection.rollback();
      return response.status(404).json({ error: "RENTAL_NOT_FOUND", message: "Reservation not found." });
    }
    if (rental.status !== "Confirmed") {
      await connection.rollback();
      return response.status(409).json({ error: "RENTAL_NOT_ACTIVE", message: "Only active reservations can be cancelled." });
    }
    await connection.execute("UPDATE rentals SET status = 'Cancelled' WHERE id = ?", [rental.id]);
    await connection.execute("UPDATE cars SET status = 'AVAILABLE' WHERE id = ? AND status = 'RENTED'", [rental.car_id]);
    await connection.commit();
    return response.status(204).end();
  } catch (error) {
    await connection.rollback();
    return next(error);
  } finally { connection.release(); }
}

async function confirmRentalPickup(request, response, next) {
  try {
    const staffAction = ["ADMIN", "STAFF", "MANAGER"].includes(request.session.role);
    const [result] = await pool.execute(`UPDATE rentals SET pickup_confirmed_at = COALESCE(pickup_confirmed_at, UTC_TIMESTAMP()) WHERE id = ? ${staffAction ? "" : "AND user_id = ?"} AND status = 'Confirmed'`, staffAction ? [request.params.id] : [request.params.id, request.session.id]);
    if (!result.affectedRows) return response.status(409).json({ error: "PICKUP_NOT_AVAILABLE", message: "This active reservation could not be marked as picked up." });
    const [rows] = await pool.execute("SELECT pickup_confirmed_at FROM rentals WHERE id = ?", [request.params.id]);
    return response.status(200).json({ id: request.params.id, pickupConfirmedAt: rows[0].pickup_confirmed_at });
  } catch (error) { return next(error); }
}

async function confirmRentalReturn(request, response, next) {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const [rows] = await connection.execute("SELECT id, car_id, user_id, status, pickup_confirmed_at FROM rentals WHERE id = ? FOR UPDATE", [request.params.id]);
    const rental = rows[0];
    if (!rental || (rental.user_id !== request.session.id && !["ADMIN", "STAFF", "MANAGER"].includes(request.session.role))) { await connection.rollback(); return response.status(404).json({ error: "RENTAL_NOT_FOUND", message: "Reservation not found." }); }
    if (rental.status !== "Confirmed") { await connection.rollback(); return response.status(409).json({ error: "RENTAL_NOT_ACTIVE", message: "This reservation is already completed or cancelled." }); }
    if (!rental.pickup_confirmed_at) { await connection.rollback(); return response.status(409).json({ error: "PICKUP_NOT_CONFIRMED", message: "Confirm pickup before confirming return." }); }
    await connection.execute("UPDATE rentals SET status = 'Completed', returned_confirmed_at = UTC_TIMESTAMP() WHERE id = ?", [rental.id]);
    await connection.execute("UPDATE cars SET status = 'AVAILABLE' WHERE id = ? AND status = 'RENTED'", [rental.car_id]);
    await connection.commit();
    return response.status(200).json({ id: rental.id, status: "Completed" });
  } catch (error) { await connection.rollback(); return next(error); }
  finally { connection.release(); }
}

module.exports = { createRental, getMyRental, cancelRental, confirmRentalPickup, confirmRentalReturn };
