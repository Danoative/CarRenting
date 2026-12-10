const express = require("express");
const { requireSession } = require("../middleware/requireSession");
const { requireRole } = require("../middleware/requireRole");
// Load the handlers for reading and creating reservations.
const {
  getMyRental,
  createRental,
  cancelRental,
  confirmRentalPickup,
  confirmRentalReturn,
} = require("../controllers/rentalController");
const router = express.Router();

// Allow an authenticated customer to read their rental.
router.get("/me", requireSession, requireRole("USER"), getMyRental);
router.post("/", requireSession, requireRole("USER"), createRental);
// The model checks whether the signed-in account owns the rental or is an admin.
router.delete("/:id", requireSession, cancelRental);
router.post("/:id/pickup", requireSession, confirmRentalPickup);
router.post("/:id/return", requireSession, confirmRentalReturn);

module.exports = router;
