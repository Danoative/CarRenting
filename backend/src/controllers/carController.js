const { findCarById, findCars } = require("../models/carModel");

async function getCarById(request, response, next) {
  try {
    const row = await findCarById(request.params.id);

    if (!row) {
      return response.status(404).json({
        error: "CAR_NOT_FOUND",
        message: "Car not found.",
      });
    }

    // Convert database column names to the existing API response shape.
    return response.status(200).json({
      id: row.id,
      model: row.model,
      type: row.car_type,
      plate: row.license_plate,
      area: row.parking_area,
      rate: Number(row.daily_rate),
      status: row.status,
      seats: row.seats,
      fuel: row.fuel,
      transmission: row.transmission,
    });
  } catch (error) {
    // Let the application error handler log the stack trace.
    next(error);
  }
}

async function listCars(request, response) {
  const status = request.query.status || "ALL";
  const area = request.query.area || "ALL";
  const type = request.query.type || "ALL";
  const search = request.query.search || "";
  const sort = request.query.sort ?? "id_asc";

  // Validate sorting before passing it to the model.
  if (
    typeof sort !== "string" ||
    !["id_asc", "price_asc", "price_desc"].includes(sort)
  ) {
    return response.status(400).json({
      error: "INVALID_SORT",
      message: "Sort must be id_asc, price_asc, or price_desc.",
    });
  }

  // Validate filter values before using them in the database query.
  if (
    typeof status !== "string" ||
    typeof area !== "string" ||
    typeof type !== "string" ||
    type.length > 50 ||
    typeof search !== "string" ||
    !["ALL", "AVAILABLE", "RENTED", "MAINTENANCE"].includes(status) ||
    !(area === "ALL" || /^A(?:[1-9]|1[0-9]|20)$/.test(area))
  ) {
    return response.status(400).json({
      error: "INVALID_FILTER",
      message: "Status, parking area, or car type is invalid.",
    });
  }

  try {
    const rows = await findCars({
      status,
      area,
      type: type.trim() || "ALL",
      search: search.trim(),
      sort,
    });

    // Keep the response fields consistent with the car detail API.
    const cars = rows.map((row) => ({
      id: row.id,
      model: row.model,
      type: row.car_type,
      plate: row.license_plate,
      area: row.parking_area,
      rate: Number(row.daily_rate),
      status: row.status,
      seats: row.seats,
      fuel: row.fuel,
      transmission: row.transmission,
    }));

    return response.status(200).json(cars);
  } catch (error) {
    console.error("Failed to load cars:", error);

    return response.status(500).json({
      error: "DATABASE_ERROR",
      message: "Could not load cars.",
    });
  }
}

module.exports = { getCarById, listCars };
