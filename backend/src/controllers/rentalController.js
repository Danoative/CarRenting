const {
  findActiveRentalByUserId,
  createRentalRecord,
  cancelRentalRecord,
} = require("../models/rentalModel");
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
    total: Number(row.total_amount),
    status: row.status,
    createdAt: row.created_at,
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

module.exports = { getMyRental, createRental, cancelRental };
