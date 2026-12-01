const express = require("express");
const { requireSession } = require("../middleware/requireSession");
const { requireRole } = require("../middleware/requireRole");

const {
  getAdminSummary,
  getAdminUsers,
} = require("../controllers/adminController");

const router = express.Router();

// Check the active session before checking the account role.
router.use(requireSession);
router.use(requireRole("ADMIN"));

// Return dashboard totals for an authenticated admin.
router.get("/summary", getAdminSummary);

// Return account records to authenticated admins.
router.get("/users", getAdminUsers);

module.exports = router;
