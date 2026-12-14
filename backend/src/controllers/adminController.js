const {
  getSummary,
  getRentals,
  getTransactions,
} = require("../models/adminModel");
const {
  findAllUsersForAdmin,
  updateUserForAdmin,
  setUserDisabled,
  createUserForAdmin,
  setUserPasswordForAdmin,
} = require("../models/userModel");
const pool = require("../db");
const { hashPassword } = require("../auth/password");
const { validateRentalWindow } = require("../validation/rentalValidation");

async function getAdminSummary(request, response, next) {
  try {
    const summary = await getSummary();

    // Return the fields used by the dashboard.
    return response.status(200).json(summary);
  } catch (error) {
    next(error);
  }
}

async function getAdminUsers(request, response, next) {
  try {
    const rows = await findAllUsersForAdmin();

    // Convert database field names to the frontend format.
    const users = rows.map((row) => ({
      id: row.id,
      name: row.full_name,
      email: row.email,
      phone: row.phone,
      role: row.role,
      status: row.is_online ? "Online" : "Offline",
      disabled: Boolean(row.is_disabled),
      createdAt: row.created_at,
    }));

    return response.status(200).json(users);
  } catch (error) {
    next(error);
  }
}

async function patchAdminUser(request, response, next) {
  const { name, email, phone, role, disabled, password } = request.body ?? {};
  const hasPassword = Object.prototype.hasOwnProperty.call(request.body ?? {}, "password");
  const id = request.params.id;
  try {
    if (hasPassword && password !== "" && (
      typeof password !== "string" ||
      password.length < 8 ||
      Buffer.byteLength(password, "utf8") > 72
    )) {
      return response.status(422).json({
        error: "INVALID_PASSWORD",
        message: "A new password must be at least 8 characters and no more than 72 bytes.",
      });
    }
    if (disabled !== undefined) {
      if (typeof disabled !== "boolean")
        return response
          .status(422)
          .json({
            error: "INVALID_INPUT",
            message: "disabled must be true or false.",
          });
      const result = await setUserDisabled(id, disabled, request.session.id);
      if (result === "NOT_FOUND")
        return response
          .status(404)
          .json({ error: "USER_NOT_FOUND", message: "Account not found." });
      if (result === "SELF")
        return response
          .status(422)
          .json({
            error: "SELF_DISABLE",
            message: "You cannot disable your own admin account.",
          });
    }
    if (name !== undefined || email !== undefined || phone !== undefined || role !== undefined) {
      const [existingRows] = await pool.execute("SELECT role FROM users WHERE id = ?", [id]);
      if (!existingRows.length) return response.status(404).json({ error: "USER_NOT_FOUND", message: "Account not found." });
      const clean = {
        name: typeof name === "string" ? name.trim() : "",
        email: typeof email === "string" ? email.trim().toLowerCase() : "",
        phone: typeof phone === "string" ? phone.trim() : "",
        role: typeof role === "string" ? role : existingRows[0].role,
      };
      if (
        !clean.name ||
        clean.name.length > 120 ||
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean.email) ||
        clean.email.length > 190 ||
        !clean.phone ||
        clean.phone.length > 30 ||
        !["USER", "STAFF", "TECHNICIAN", "MANAGER", "ADMIN"].includes(clean.role) ||
        (clean.role === "ADMIN" && existingRows[0].role !== "ADMIN")
      )
        return response
          .status(422)
          .json({
            error: "INVALID_INPUT",
            message: "Provide a valid name, email, and phone.",
          });
      await updateUserForAdmin(id, clean);
    }
    if (hasPassword && password !== "") {
      const result = await setUserPasswordForAdmin(id, await hashPassword(password));
      if (result === "NOT_FOUND")
        return response.status(404).json({ error: "USER_NOT_FOUND", message: "Account not found." });
    }
    const [rows] = await pool.execute(
      "SELECT id, full_name, email, phone, role, is_disabled FROM users WHERE id = ?",
      [id],
    );
    if (!rows.length)
      return response
        .status(404)
        .json({ error: "USER_NOT_FOUND", message: "Account not found." });
    const user = rows[0];
    return response
      .status(200)
      .json({
        id: user.id,
        name: user.full_name,
        email: user.email,
        phone: user.phone,
        role: user.role,
        disabled: Boolean(user.is_disabled),
      });
  } catch (error) {
    if (error.code === "ER_DUP_ENTRY")
      return response
        .status(409)
        .json({
          error: "EMAIL_IN_USE",
          message: "That email is already in use.",
        });
    next(error);
  }
}

async function createAdminUser(request, response, next) {
  const { name, email, phone, password, role } = request.body ?? {};
  const clean = {
    name: typeof name === "string" ? name.trim() : "",
    email: typeof email === "string" ? email.trim().toLowerCase() : "",
    phone: typeof phone === "string" ? phone.trim() : "",
  };
  if (!clean.name || clean.name.length > 120 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean.email) || clean.email.length > 190 || !clean.phone || clean.phone.length > 30 || typeof password !== "string" || password.length < 8 || Buffer.byteLength(password, "utf8") > 72 || !["USER", "STAFF", "TECHNICIAN", "MANAGER"].includes(role)) {
    return response.status(422).json({ error: "INVALID_ACCOUNT", message: "Enter valid account details, a password of at least 8 characters, and a supported non-admin role." });
  }
  try {
    const id = await createUserForAdmin({ ...clean, role, passwordHash: await hashPassword(password) });
    return response.status(201).json({ id, ...clean, role, disabled: false });
  } catch (error) {
    if (error.code === "ER_DUP_ENTRY") return response.status(409).json({ error: "EMAIL_IN_USE", message: "That email is already in use." });
    return next(error);
  }
}

async function deleteAdminUser(request, response, next) {
  try {
    const result = await setUserDisabled(request.params.id, true, request.session.id);
    if (result === "NOT_FOUND") return response.status(404).json({ error: "USER_NOT_FOUND", message: "Account not found." });
    if (result === "SELF") return response.status(422).json({ error: "SELF_DISABLE", message: "You cannot delete your own admin account." });
    return response.status(204).end();
  } catch (error) { return next(error); }
}

async function updateAdminRental(request, response, next) {
  const { carId, start, end } = request.body ?? {};
  const rentalWindow = validateRentalWindow(start, end);
  const startDate = rentalWindow.error ? null : rentalWindow.startDate;
  const endDate = rentalWindow.error ? null : rentalWindow.endDate;
  if (
    !carId ||
    !startDate ||
    !endDate
  )
    return response
      .status(422)
      .json({
        error: "INVALID_RENTAL_WINDOW",
        message:
          rentalWindow.error ||
          "Select a car and a rental window longer than two hours.",
      });
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const [rentals] = await connection.execute(
      "SELECT id, car_id, status FROM rentals WHERE id = ? FOR UPDATE",
      [request.params.id],
    );
    const rental = rentals[0];
    if (!rental) {
      await connection.rollback();
      return response
        .status(404)
        .json({ error: "RENTAL_NOT_FOUND", message: "Reservation not found." });
    }
    if (!["Waiting", "Picked up"].includes(rental.status)) {
      await connection.rollback();
      return response
        .status(409)
        .json({
          error: "RENTAL_NOT_ACTIVE",
          message: "Only active reservations can be edited.",
        });
    }
    const [cars] = await connection.execute(
      "SELECT id, model, daily_rate, parking_area, status FROM cars WHERE id = ? FOR UPDATE",
      [carId],
    );
    const car = cars[0];
    if (!car || car.status === "MAINTENANCE") {
      await connection.rollback();
      return response
        .status(409)
        .json({
          error: "CAR_UNAVAILABLE",
          message: "Choose an existing car that is not in maintenance.",
        });
    }
    const sqlStart = startDate.toISOString().slice(0, 19).replace("T", " ");
    const sqlEnd = endDate.toISOString().slice(0, 19).replace("T", " ");
    const [conflicts] = await connection.execute(
      "SELECT id FROM rentals WHERE car_id = ? AND id <> ? AND status IN ('Waiting', 'Picked up') AND rental_start < ? AND rental_end > ? LIMIT 1 FOR UPDATE",
      [carId, rental.id, sqlEnd, sqlStart],
    );
    if (conflicts.length) {
      await connection.rollback();
      return response
        .status(409)
        .json({
          error: "RENTAL_OVERLAP",
          message: "That car already has a reservation during this time.",
        });
    }
    const [oldCars] = await connection.execute(
      "SELECT id FROM cars WHERE id = ? FOR UPDATE",
      [rental.car_id],
    );
    await connection.execute(
      "UPDATE rentals SET car_id = ?, pickup_area = ?, return_area = ?, rental_start = ?, rental_end = ?, total_amount = ? WHERE id = ?",
      [
        carId,
        car.parking_area,
        car.parking_area,
        sqlStart,
        sqlEnd,
        Math.ceil((endDate - startDate) / 86400000) * Number(car.daily_rate),
        rental.id,
      ],
    );
    await connection.execute(
      "UPDATE transactions SET amount = ? WHERE rental_id = ?",
      [
        Math.ceil((endDate - startDate) / 86400000) * Number(car.daily_rate),
        rental.id,
      ],
    );
    if (rental.car_id !== carId)
      await connection.execute(
        "UPDATE cars SET status = 'AVAILABLE' WHERE id = ? AND status = 'RENTED'",
        [rental.car_id],
      );
    if (car.status !== "RENTED")
      await connection.execute(
        "UPDATE cars SET status = 'RENTED' WHERE id = ?",
        [carId],
      );
    await connection.commit();
    return response
      .status(200)
      .json({
        id: rental.id,
        carId,
        start: startDate.toISOString(),
        end: endDate.toISOString(),
      });
  } catch (error) {
    await connection.rollback();
    next(error);
  } finally {
    connection.release();
  }
}

async function cancelAdminRental(request, response, next) {
  try {
    const [result] = await pool.execute(
      "UPDATE rentals SET status = 'Cancelled' WHERE id = ? AND status IN ('Waiting', 'Picked up')",
      [request.params.id],
    );
    if (!result.affectedRows)
      return response
        .status(404)
        .json({
          error: "RENTAL_NOT_FOUND",
          message: "Active reservation not found.",
        });
    await pool.execute(
      "UPDATE cars SET status = 'AVAILABLE' WHERE id = (SELECT car_id FROM rentals WHERE id = ?) AND status = 'RENTED'",
      [request.params.id],
    );
    return response.status(204).end();
  } catch (error) {
    next(error);
  }
}

async function createAdminCar(request, response, next) {
  const {
    id,
    model,
    type,
    plate,
    area,
    rate,
    status = "AVAILABLE",
    seats,
    fuel,
    transmission,
  } = request.body ?? {};
  if (
    ![id, model, type, plate, area, fuel, transmission].every(
      (value) => typeof value === "string" && value.trim(),
    ) ||
    !/^A(?:[1-9]|1[0-9]|20)$/.test(area) ||
    !["AVAILABLE", "RENTED", "MAINTENANCE"].includes(status) ||
    !Number.isInteger(Number(seats)) ||
    Number(seats) < 1 ||
    Number(seats) > 255 ||
    !Number.isFinite(Number(rate)) ||
    Number(rate) <= 0 ||
    id.length > 12 ||
    model.length > 120 ||
    type.length > 50 ||
    plate.length > 20 ||
    fuel.length > 30 ||
    transmission.length > 30
  ) {
    return response
      .status(422)
      .json({
        error: "INVALID_CAR",
        message:
          "Check the car fields, parking area, status, rate, and seat count.",
      });
  }
  try {
    await pool.execute(
      "INSERT INTO cars (id, model, car_type, license_plate, parking_area, status, daily_rate, seats, fuel, transmission) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
      [
        id.trim(),
        model.trim(),
        type.trim(),
        plate.trim(),
        area,
        status,
        Number(rate),
        Number(seats),
        fuel.trim(),
        transmission.trim(),
      ],
    );
    return response
      .status(201)
      .json({
        id: id.trim(),
        model: model.trim(),
        type: type.trim(),
        plate: plate.trim(),
        area,
        status,
        rate: Number(rate),
        seats: Number(seats),
        fuel: fuel.trim(),
        transmission: transmission.trim(),
      });
  } catch (error) {
    if (error.code === "ER_DUP_ENTRY")
      return response
        .status(409)
        .json({
          error: "CAR_EXISTS",
          message: "That car ID or license plate is already in use.",
        });
    next(error);
  }
}

async function patchAdminCar(request, response, next) {
  const { model, type, plate, area, status, rate, seats, fuel, transmission } =
    request.body ?? {};
  if (
    ![model, type, plate, area, status, fuel, transmission].every(
      (value) => typeof value === "string" && value.trim(),
    ) ||
    !/^A(?:[1-9]|1[0-9]|20)$/.test(area) ||
    !["AVAILABLE", "RENTED", "MAINTENANCE"].includes(status) ||
    !Number.isInteger(Number(seats)) ||
    Number(seats) < 1 ||
    !Number.isFinite(Number(rate)) ||
    Number(rate) <= 0
  )
    return response
      .status(422)
      .json({
        error: "INVALID_CAR",
        message: "Check all car details and status.",
      });
  try {
    const [active] = await pool.execute(
      "SELECT id FROM rentals WHERE car_id = ? AND status IN ('Waiting', 'Picked up') LIMIT 1",
      [request.params.id],
    );
    if (status !== "RENTED" && active.length)
      return response
        .status(409)
        .json({
          error: "ACTIVE_RENTAL",
          message:
            "This car has an active reservation; cancel or change the reservation first.",
        });
    const [result] = await pool.execute(
      "UPDATE cars SET model = ?, car_type = ?, license_plate = ?, parking_area = ?, status = ?, daily_rate = ?, seats = ?, fuel = ?, transmission = ? WHERE id = ?",
      [
        model.trim(),
        type.trim(),
        plate.trim(),
        area,
        status,
        Number(rate),
        Number(seats),
        fuel.trim(),
        transmission.trim(),
        request.params.id,
      ],
    );
    if (!result.affectedRows) {
      const [exists] = await pool.execute("SELECT id FROM cars WHERE id = ?", [
        request.params.id,
      ]);
      if (!exists.length)
        return response
          .status(404)
          .json({ error: "CAR_NOT_FOUND", message: "Car not found." });
    }
    return response
      .status(200)
      .json({
        id: request.params.id,
        model,
        type,
        plate,
        area,
        status,
        rate: Number(rate),
        seats: Number(seats),
        fuel,
        transmission,
      });
  } catch (error) {
    if (error.code === "ER_DUP_ENTRY")
      return response
        .status(409)
        .json({
          error: "PLATE_EXISTS",
          message: "That license plate is already in use.",
        });
    next(error);
  }
}

async function deleteAdminCar(request, response, next) {
  try {
    const [result] = await pool.execute(
      "DELETE FROM cars WHERE id = ? AND NOT EXISTS (SELECT 1 FROM rentals WHERE car_id = ?)",
      [request.params.id, request.params.id],
    );
    if (!result.affectedRows) {
      const [exists] = await pool.execute("SELECT id FROM cars WHERE id = ?", [
        request.params.id,
      ]);
      if (!exists.length)
        return response
          .status(404)
          .json({ error: "CAR_NOT_FOUND", message: "Car not found." });
      return response
        .status(409)
        .json({
          error: "CAR_HAS_HISTORY",
          message:
            "Cars with reservation history cannot be deleted. Set the car to maintenance instead.",
        });
    }
    return response.status(204).end();
  } catch (error) {
    next(error);
  }
}

async function patchAdminTransaction(request, response, next) {
  const { method, amount, status } = request.body ?? {};
  if (status === "Paid" && method === undefined && amount === undefined) {
    try {
      const [result] = await pool.execute(
        `UPDATE transactions t JOIN rentals r ON r.id = t.rental_id SET t.status = 'Paid' WHERE t.id = ? AND t.status IN ('Pending', 'Unpaid') AND r.payment_timing IN ('Pay in person', 'Pay after rent')`,
        [request.params.id],
      );
      if (!result.affectedRows)
        return response
          .status(409)
          .json({
            error: "PAYMENT_NOT_CONFIRMABLE",
            message: "Only pending or unpaid deferred payments can be confirmed.",
          });
      return response
        .status(200)
        .json({ id: request.params.id, status: "Paid" });
    } catch (error) {
      return next(error);
    }
  }
  if (
    !new Set(["Mobile Banking", "Credit Card", "Credit Card / Debit Card", "Cash"]).has(method) ||
    !Number.isFinite(Number(amount)) ||
    Number(amount) <= 0 ||
    Number(amount) > 999999999999
  )
    return response
      .status(422)
      .json({
        error: "INVALID_TRANSACTION",
        message: "Choose a supported payment method and a positive amount.",
      });
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const [rows] = await connection.execute(
      "SELECT rental_id FROM transactions WHERE id = ? FOR UPDATE",
      [request.params.id],
    );
    if (!rows.length) {
      await connection.rollback();
      return response
        .status(404)
        .json({
          error: "TRANSACTION_NOT_FOUND",
          message: "Transaction not found.",
        });
    }
    await connection.execute(
      "UPDATE transactions SET payment_method = ?, amount = ? WHERE id = ?",
      [method, Number(amount), request.params.id],
    );
    await connection.execute(
      "UPDATE rentals SET payment_method = ?, total_amount = ? WHERE id = ?",
      [method, Number(amount), rows[0].rental_id],
    );
    await connection.commit();
    return response
      .status(200)
      .json({
        id: request.params.id,
        method,
        amount: Number(amount),
        rentalId: rows[0].rental_id,
      });
  } catch (error) {
    await connection.rollback();
    next(error);
  } finally {
    connection.release();
  }
}

async function getAdminRentals(request, response, next) {
  try {
    const carId = request.query.carId || "ALL";
    const status = request.query.status || "ALL";
    const carStatus = request.query.carStatus || "ALL";
    if (
      typeof carId !== "string" ||
      (carId !== "ALL" && (!carId.trim() || carId.trim().length > 12)) ||
      typeof status !== "string" ||
      !["ALL", "Waiting", "Picked up", "Finished", "Cancelled"].includes(status) ||
      typeof carStatus !== "string" ||
      !["ALL", "AVAILABLE", "RENTED", "MAINTENANCE"].includes(carStatus)
    ) {
      return response
        .status(422)
        .json({
          error: "INVALID_FILTER",
          message: "Rental filters are invalid.",
        });
    }
    return response.status(200).json(await getRentals({ carId: carId.trim(), status, carStatus }));
  } catch (error) {
    next(error);
  }
}

async function getAdminTransactions(request, response, next) {
  try {
    return response.status(200).json(await getTransactions());
  } catch (error) {
    next(error);
  }
}

module.exports = {
  getAdminSummary,
  getAdminUsers,
  createAdminUser,
  deleteAdminUser,
  getAdminRentals,
  getAdminTransactions,
  patchAdminUser,
  updateAdminRental,
  cancelAdminRental,
  createAdminCar,
  patchAdminCar,
  deleteAdminCar,
  patchAdminTransaction,
};
