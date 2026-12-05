const express = require("express");
const { getCarById, listCars } = require("../controllers/carController");

const router = express.Router();

// Match the car list before the car ID route.
router.get("/", listCars);

// The application mounts this router at /api/cars.
router.get("/:id", getCarById);

module.exports = router;
