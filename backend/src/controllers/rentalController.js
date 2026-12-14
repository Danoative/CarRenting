const {
  findActiveRentalByUserId,
  findRentalHistoryByUserId,
  createRentalRecord,
  cancelRentalRecord,
} = require("../models/rentalModel");
const pool = require("../db");
// Load the validator used when a customer submits a booking.
const { validateRentalPayload } = require("../validation/rentalValidation");

function toRentalResponse(row) {
  // Map database columns to the reservation fields used by the frontend.
  return {
    id: row.id,
    transactionId: row.transaction_id,
    userId: row.user_id,
    userName: row.full_name,
    carId: row.car_id,
    pickupArea: row.pickup_area,
    returnArea: row.return_area,
    carModel: row.car_model,
    driverLicenseId: row.driver_license_id,
    driverClass: row.driver_class,
    fullName: row.full_name,
    phone: row.phone,
    email: row.email,
    nationality: row.nationality,
    address: row.address,
    birthYear: row.birth_year,
    start: row.rental_start,
    end: row.rental_end,
    paymentMethod: row.payment_method,
    paymentTiming: row.payment_timing,
    paymentStatus: row.payment_status,
    total: Number(row.total_amount),
    status: row.status,
    createdAt: row.created_at,
    pickupConfirmedAt: row.pickup_confirmed_at,
    returnedConfirmedAt: row.returned_confirmed_at,
  };
}

async function getMyRental(request, response, next) {
  try {
    // Use the authenticated user ID from the session.
    const row = await findActiveRentalByUserId(request.session.id);

    if (!row) {
      return response.status(200).json(null);
    }
    // Return the reservation in the same format as the POST endpoint.
    return response.status(200).json(toRentalResponse(row));
  } catch (error) {
    next(error);
  }
}

async function getMyRentalHistory(request, response, next) {
  try {
    const rows = await findRentalHistoryByUserId(request.session.id);
    return response.status(200).json(rows.map(toRentalResponse));
  } catch (error) {
    return next(error);
  }
}

async function createRental(request, response, next) {
  try {
    // Validate the booking against the signed-in customer's account.
    const validation = validateRentalPayload(request.body, request.session);

    if (validation.error) {
      return response.status(422).json({
        error: "INVALID_RENTAL",
        message: validation.error,
      });
    }

    // Save the rental, payment record, and car status in one transaction.
    const result = await createRentalRecord(validation.value);

    if (result.error) {
      return response.status(result.status).json({
        error: result.error,
        message: result.message,
      });
    }

    // Return the saved reservation using the same format as GET /rentals/me.
    return response.status(201).json(toRentalResponse(result.row));
  } catch (error) {
    next(error);
  }
}
async function cancelRental(request, response, next) {
  try {
    // Read the rental ID from the URL and the account from the session.
    const result = await cancelRentalRecord(request.params.id, request.session);

    if (result.error) {
      return response.status(result.status).json({
        error: result.error,
        message: result.message,
      });
    }

    // A successful cancellation returns an empty response body.
    return response.status(204).end();
  } catch (error) {
    next(error);
  }
}

async function confirmRentalPickup(request, response, next) {
  try {
    const staffAction = ["ADMIN", "STAFF", "MANAGER"].includes(
      request.session.role,
    );
    const [result] = await pool.execute(
      `UPDATE rentals
       SET pickup_confirmed_at = COALESCE(pickup_confirmed_at, UTC_TIMESTAMP()), status = 'Picked up'
       WHERE id = ? AND status = 'Waiting'
         ${staffAction ? "" : "AND user_id = ?"}`,
      staffAction
        ? [request.params.id]
        : [request.params.id, request.session.id],
    );

    if (!result.affectedRows) {
      const [rows] = await pool.execute(
        `SELECT pickup_confirmed_at FROM rentals
         WHERE id = ? AND status IN ('Waiting', 'Picked up')
           ${staffAction ? "" : "AND user_id = ?"}`,
        staffAction
          ? [request.params.id]
          : [request.params.id, request.session.id],
      );
      if (!rows.length) {
        return response.status(409).json({
          error: "PICKUP_NOT_AVAILABLE",
          message: "This active reservation could not be marked as picked up.",
        });
      }
      return response.status(200).json({
        id: request.params.id,
        pickupConfirmedAt: rows[0].pickup_confirmed_at,
      });
    }

    const [rows] = await pool.execute(
      "SELECT pickup_confirmed_at FROM rentals WHERE id = ?",
      [request.params.id],
    );
    return response.status(200).json({
      id: request.params.id,
      pickupConfirmedAt: rows[0].pickup_confirmed_at,
    });
  } catch (error) {
    next(error);
  }
}

async function confirmRentalReturn(request, response, next) {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const [rows] = await connection.execute(
      `SELECT id, car_id, user_id, status, pickup_confirmed_at
       FROM rentals WHERE id = ? FOR UPDATE`,
      [request.params.id],
    );
    const rental = rows[0];
    const staffAction = ["ADMIN", "STAFF", "MANAGER"].includes(
      request.session.role,
    );

    if (!rental || (rental.user_id !== request.session.id && !staffAction)) {
      await connection.rollback();
      return response.status(404).json({
        error: "RENTAL_NOT_FOUND",
        message: "Reservation not found.",
      });
    }

    if (!['Picked up'].includes(rental.status)) {
      await connection.rollback();
      return response.status(409).json({
        error: "RENTAL_NOT_ACTIVE",
        message: "This reservation is already completed or cancelled.",
      });
    }

    if (!rental.pickup_confirmed_at) {
      await connection.rollback();
      return response.status(409).json({
        error: "PICKUP_NOT_CONFIRMED",
        message: "Confirm pickup before confirming return.",
      });
    }

    await connection.execute(
      `UPDATE rentals
       SET status = 'Finished', returned_confirmed_at = UTC_TIMESTAMP()
       WHERE id = ?`,
      [rental.id],
    );
    await connection.execute(
      `UPDATE cars
       SET status = 'AVAILABLE'
       WHERE id = ? AND status = 'RENTED'
         AND NOT EXISTS (
           SELECT 1 FROM rentals
           WHERE car_id = ? AND status IN ('Waiting', 'Picked up')
         )`,
      [rental.car_id, rental.car_id],
    );
    await connection.commit();
    return response.status(200).json({ id: rental.id, status: "Finished" });
  } catch (error) {
    await connection.rollback();
    return next(error);
  } finally {
    connection.release();
  }
}

module.exports = {
  getMyRental,
  getMyRentalHistory,
  createRental,
  cancelRental,
  confirmRentalPickup,
  confirmRentalReturn,
};
