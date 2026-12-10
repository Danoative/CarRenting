const express = require("express");
const { requireSession } = require("../middleware/requireSession");
const { requireRole } = require("../middleware/requireRole");

const {
  getAdminSummary,
  getAdminUsers,
  getAdminRentals,
  getAdminTransactions,
} = require("../controllers/adminController");

// Load the handler for adding a car to the fleet.
const {
  createCar,
  patchCar,
  deleteCar,
} = require("../controllers/carController");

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

// The session and ADMIN middleware above protect this route.
router.post("/cars", createCar);

// The admin router checks the session and role before this handler.
router.patch("/cars/:id", patchCar);

// Only an authenticated admin can delete a car.
router.delete("/cars/:id", deleteCar);
module.exports = router;
