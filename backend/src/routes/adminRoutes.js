const express = require("express");
const { requireSession } = require("../middleware/requireSession");
const { requireRole } = require("../middleware/requireRole");

const {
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
} = require("../controllers/adminController");

const router = express.Router();

// Check the active session before checking the account role.
router.use(requireSession);
router.use(requireRole("ADMIN"));

// Return dashboard totals for an authenticated admin.
router.get("/summary", getAdminSummary);

// Return account records to authenticated admins.
router.get("/users", getAdminUsers);
router.post("/users", createAdminUser);
router.get("/rentals", getAdminRentals);
router.get("/transactions", getAdminTransactions);
router.patch("/users/:id", patchAdminUser);
router.delete("/users/:id", deleteAdminUser);
router.patch("/rentals/:id", updateAdminRental);
router.delete("/rentals/:id", cancelAdminRental);
router.post("/cars", createAdminCar);
router.patch("/cars/:id", patchAdminCar);
router.delete("/cars/:id", deleteAdminCar);
router.patch("/transactions/:id", patchAdminTransaction);

module.exports = router;
