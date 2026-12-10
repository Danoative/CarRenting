const textLimits = {
  model: 120,
  type: 50,
  plate: 20,
  fuel: 30,
  transmission: 30,
};

const editableFields = [
  ...Object.keys(textLimits),
  "area",
  "rate",
  "seats",
  "status",
];

function validateCarFields(body, partial) {
  // POST requires all car details. PATCH validates only supplied fields.
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return { error: "The request body must be a JSON object." };
  }

  if (partial) {
    const fields = Object.keys(body);
    if (fields.length === 0) {
      return { error: "Provide at least one field to update." };
    }

    const unknown = fields.find((field) => !editableFields.includes(field));
    if (unknown !== undefined) {
      return { error: `This field cannot be updated: ${unknown}.` };
    }
  }

  const value = {};
  for (const [field, limit] of Object.entries(textLimits)) {
    if (partial && !Object.hasOwn(body, field)) continue;

    const input = body[field];
    if (typeof input !== "string" || !input.trim()) {
      return { error: `${field} is required.` };
    }

    const text = input.trim();
    value[field] = field === "plate" ? text.toUpperCase() : text;

    // Check the length after normalizing the license plate.
    if (value[field].length > limit) {
      return { error: `${field} must be at most ${limit} characters.` };
    }
  }

  if (!partial || Object.hasOwn(body, "area")) {
    if (!["A1", "B1"].includes(body.area)) {
      return { error: "Parking area must be A1 or B1." };
    }
    value.area = body.area;
  }

  if (!partial || Object.hasOwn(body, "rate")) {
    if (
      !Number.isInteger(body.rate) ||
      body.rate < 1 ||
      body.rate > 999999999999
    ) {
      return {
        error: "Daily rate must be a positive integer of up to 12 digits.",
      };
    }
    value.rate = body.rate;
  }

  if (!partial || Object.hasOwn(body, "seats")) {
    if (!Number.isInteger(body.seats) || body.seats < 1 || body.seats > 255) {
      return { error: "Seats must be an integer between 1 and 255." };
    }
    value.seats = body.seats;
  }

  if (partial && Object.hasOwn(body, "status")) {
    // Rental operations control the RENTED status.
    if (!["AVAILABLE", "MAINTENANCE"].includes(body.status)) {
      return {
        error: "Admin status changes must use AVAILABLE or MAINTENANCE.",
      };
    }
    value.status = body.status;
  }

  return { value };
}

function validateNewCar(body) {
  const result = validateCarFields(body, false);
  if (result.error) return result;

  // Keep the existing creation rules for the car ID and initial status.
  const id = typeof body.id === "string" ? body.id.trim().toUpperCase() : "";
  if (!/^[A-Z0-9-]{1,12}$/.test(id)) {
    return {
      error: "Car ID must contain 1 to 12 letters, numbers, or hyphens.",
    };
  }
  return { value: { ...result.value, id, status: "AVAILABLE" } };
}

function validateCarPatch(body) {
  return validateCarFields(body, true);
}

module.exports = { validateNewCar, validateCarPatch };
