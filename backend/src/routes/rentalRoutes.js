const express = require("express");
const { requireSession } = require("../middleware/requireSession");
// Load the handlers for reading and creating reservations.
const {
  getMyRental,
  createRental,
  cancelRental,
  confirmRentalPickup,
  confirmRentalReturn,
} = require("../controllers/rentalController");
const router = express.Router();

// Let any signed-in account read only its own rental.
router.get("/me", requireSession, getMyRental);
router.post("/", requireSession, createRental);
// The model checks whether the signed-in account owns the rental or is an admin.
router.delete("/:id", requireSession, cancelRental);
router.post("/:id/pickup", requireSession, confirmRentalPickup);
router.post("/:id/return", requireSession, confirmRentalReturn);

module.exports = router;
