const express = require("express");
const { requireSession } = require("../middleware/requireSession");
const { requireRole } = require("../middleware/requireRole");
// Load the handlers for reading and creating reservations.
const {
  getMyRental,
  getMyRentalHistory,
  createRental,
  cancelRental,
  confirmRentalPickup,
  confirmRentalReturn,
} = require("../controllers/rentalController");
const router = express.Router();

// Let any signed-in account read only its own rental.
router.get("/me", requireSession, getMyRental);
router.get("/history", requireSession, requireRole("USER"), getMyRentalHistory);
router.post("/", requireSession, createRental);
// The model checks whether the signed-in account owns the rental or is an admin.
router.delete("/:id", requireSession, cancelRental);
router.post(
  "/:id/pickup",
  requireSession,
  requireRole("STAFF", "MANAGER", "ADMIN"),
  confirmRentalPickup,
);
router.post(
  "/:id/return",
  requireSession,
  requireRole("STAFF", "MANAGER", "ADMIN"),
  confirmRentalReturn,
);

module.exports = router;
