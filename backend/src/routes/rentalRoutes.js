const express = require("express");
const { requireSession } = require("../middleware/requireSession");
const { requireRole } = require("../middleware/requireRole");
const { createRental, getMyRental, cancelRental, confirmRentalPickup, confirmRentalReturn } = require("../controllers/rentalController");

const router = express.Router();
router.post("/", requireSession, createRental);
router.get("/me", requireSession, getMyRental);
router.delete("/:id", requireSession, cancelRental);
router.post("/:id/return", requireSession, confirmRentalReturn);
router.post("/:id/pickup", requireSession, confirmRentalPickup);

module.exports = router;
