const { getSummary } = require("../models/adminModel");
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

module.exports = { getAdminSummary, getAdminUsers };
