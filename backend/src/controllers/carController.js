const {
  findCarById,
  findCars,
  insertCar,
  updateCarById,
  deleteCarById,
} = require("../models/carModel");
const {
  validateNewCar,
  validateCarPatch,
} = require("../validation/carValidation");

function toCarResponse(row) {
  // Keep the same response format for car details and updates.
  return {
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
  };
}

async function getCarById(request, response, next) {
  try {
    const row = await findCarById(request.params.id);

    if (!row) {
      return response.status(404).json({
        error: "CAR_NOT_FOUND",
        message: "Car not found.",
      });
    }

    return response.status(200).json(toCarResponse(row));
  } catch (error) {
    // Let the application error handler log the stack trace.
    next(error);
  }
}

async function listCars(request, response) {
  const status = request.query.status || "ALL";
  const area = request.query.area || "ALL";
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
    typeof search !== "string" ||
    !["ALL", "AVAILABLE", "RENTED", "MAINTENANCE"].includes(status) ||
    !["ALL", "A1", "B1"].includes(area)
  ) {
    return response.status(400).json({
      error: "INVALID_FILTER",
      message: "Status or parking area is invalid.",
    });
  }

  try {
    const rows = await findCars({
      status,
      area,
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

async function createCar(request, response, next) {
  try {
    // Return a validation error before writing to MySQL.
    const result = validateNewCar(request.body);
    if (result.error) {
      return response.status(422).json({
        error: "INVALID_CAR",
        message: result.error,
      });
    }

    const car = result.value;
    await insertCar(car);

    // Point the client to the existing public car detail endpoint.
    return response.location(`/api/cars/${car.id}`).status(201).json(car);
  } catch (error) {
    // Both the car ID and the license plate must be unique.
    if (error.code === "ER_DUP_ENTRY") {
      return response.status(409).json({
        error: "CAR_ALREADY_EXISTS",
        message: "A car with this ID or license plate already exists.",
      });
    }

    next(error);
  }
}

async function patchCar(request, response, next) {
  try {
    // Reject invalid or empty patches before writing to MySQL.
    const validation = validateCarPatch(request.body);
    if (validation.error) {
      return response.status(422).json({
        error: "INVALID_CAR_UPDATE",
        message: validation.error,
      });
    }

    const result = await updateCarById(request.params.id, validation.value);
    if (result.error) {
      return response.status(result.status).json({
        error: result.error,
        message: result.message,
      });
    }

    return response.status(200).json(toCarResponse(result.row));
  } catch (error) {
    // The license plate must remain unique across the fleet.
    if (error.code === "ER_DUP_ENTRY") {
      return response.status(409).json({
        error: "PLATE_ALREADY_EXISTS",
        message: "Another car already uses this license plate.",
      });
    }
    next(error);
  }
}

async function deleteCar(request, response, next) {
  try {
    // Read the car ID from the URL after the admin middleware has run.
    const result = await deleteCarById(request.params.id);

    if (result.error) {
      return response.status(result.status).json({
        error: result.error,
        message: result.message,
      });
    }

    // A successful DELETE returns an empty response body.
    return response.status(204).end();
  } catch (error) {
    next(error);
  }
}

module.exports = { getCarById, listCars, createCar, patchCar, deleteCar };
