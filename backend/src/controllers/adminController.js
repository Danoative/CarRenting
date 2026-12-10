const {
  getSummary,
  findRentalsForAdmin,
  findTransactionsForAdmin,
} = require("../models/adminModel");
const { findAllUsersForAdmin } = require("../models/userModel");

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
      createdAt: row.created_at,
    }));

    return response.status(200).json(users);
  } catch (error) {
    next(error);
  }
}

async function getAdminRentals(request, response, next) {
  try {
    const { carId, status, carStatus } = request.query;
    const rentalStatuses = ["Confirmed", "Cancelled", "Completed"];
    const carStatuses = ["AVAILABLE", "RENTED", "MAINTENANCE"];

    // Validate each filter before sending it to the model.
    if (
      carId !== undefined &&
      (typeof carId !== "string" || !carId.trim() || carId.trim().length > 12)
    ) {
      return response.status(400).json({
        error: "INVALID_FILTER",
        message: "Enter a valid car ID.",
      });
    }

    if (status !== undefined && !rentalStatuses.includes(status)) {
      return response.status(400).json({
        error: "INVALID_FILTER",
        message: "Unknown rental status.",
      });
    }

    if (carStatus !== undefined && !carStatuses.includes(carStatus)) {
      return response.status(400).json({
        error: "INVALID_FILTER",
        message: "Unknown car status.",
      });
    }

    const rows = await findRentalsForAdmin({
      carId: carId?.trim(),
      status,
      carStatus,
    });

    // Match the field names and numeric total used by the dashboard.
    const rentals = rows.map(({ startAt, endAt, total, ...fields }) => ({
      ...fields,
      start: startAt,
      end: endAt,
      total: Number(total),
    }));

    return response.status(200).json(rentals);
  } catch (error) {
    next(error);
  }
}

async function getAdminTransactions(request, response, next) {
  try {
    const rows = await findTransactionsForAdmin();

    // MySQL DECIMAL values can arrive as strings. The dashboard expects a number.
    const transactions = rows.map((row) => ({
      ...row,
      amount: Number(row.amount),
    }));

    return response.status(200).json(transactions);
  } catch (error) {
    next(error);
  }
}

module.exports = {
  getAdminSummary,
  getAdminUsers,
  getAdminRentals,
  getAdminTransactions,
};
