const express = require("express");
const { requireSession } = require("../middleware/requireSession");
const { requireRole } = require("../middleware/requireRole");

const {
  getAdminSummary,
  getAdminUsers,
  getAdminRentals,
  getAdminTransactions,
} = require("../controllers/adminController");

const router = express.Router();

// Check the active session before checking the account role.
router.use(requireSession);
router.use(requireRole("ADMIN"));

// Return dashboard totals for an authenticated admin.
router.get("/summary", getAdminSummary);

// Return account records to authenticated admins.
router.get("/users", getAdminUsers);

// List reservations for the authenticated administrator.
router.get("/rentals", getAdminRentals);

// List payment transactions for the authenticated administrator.
router.get("/transactions", getAdminTransactions);

module.exports = router;
