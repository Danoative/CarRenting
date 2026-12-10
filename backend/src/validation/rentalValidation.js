const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;

function validateRentalWindow(start, end) {
  // Require a timezone so the browser and server agree on the pickup time.
  const hasTimezone = (value) =>
    typeof value === "string" && /(?:Z|[+-]\d{2}:\d{2})$/i.test(value);

  if (!hasTimezone(start) || !hasTimezone(end)) {
    return { error: "Pickup and return times must include a timezone." };
  }

  const startMs = Date.parse(start);
  const endMs = Date.parse(end);

  if (!Number.isFinite(startMs) || !Number.isFinite(endMs)) {
    return { error: "Pickup and return times must be valid dates." };
  }

  // A rental lasting exactly two hours is too short.
  const durationMs = endMs - startMs;
  if (durationMs <= 2 * HOUR_MS) {
    return { error: "The rental must last longer than two hours." };
  }

  // Charge each started 24-hour period as one rental day.
  return {
    startDate: new Date(startMs),
    endDate: new Date(endMs),
    billableDays: Math.ceil(durationMs / DAY_MS),
  };
}

function validateRentalPayload(body, user) {
  // Reject a missing body, an array, or a primitive JSON value.
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return { error: "The request body must be a JSON object." };
  }

  // Match the maximum lengths defined in the database schema.
  const textLimits = {
    driverLicenseId: 40,
    fullName: 120,
    phone: 30,
    email: 190,
    nationality: 80,
    address: 255,
    carId: 12,
  };

  const value = {};

  for (const [field, maxLength] of Object.entries(textLimits)) {
    const input = body[field];

    if (typeof input !== "string" || input.trim() === "") {
      return { error: `${field} is required.` };
    }

    const trimmed = input.trim();
    if (trimmed.length > maxLength) {
      return { error: `${field} must be at most ${maxLength} characters.` };
    }

    value[field] = trimmed;
  }

  // Compare normalized emails so capitalization does not cause a mismatch.
  value.email = value.email.toLowerCase();

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.email)) {
    return { error: "Enter a valid email address." };
  }

  if (value.email !== user.email.trim().toLowerCase()) {
    return { error: "Use the email address of your signed-in account." };
  }

  // Accept common phone formatting and preserve the optional country prefix.
  const phone = value.phone.replace(/[\s().-]/g, "");
  if (!/^\+?\d{8,15}$/.test(phone)) {
    return { error: "Enter a phone number with 8 to 15 digits." };
  }
  value.phone = phone;

  // HTML forms may send the birth year as a string.
  const birthYearText = String(body.birthYear ?? "").trim();
  if (!/^\d{4}$/.test(birthYearText)) {
    return { error: "Enter a four-digit birth year." };
  }

  const birthYear = Number(birthYearText);
  const currentYear = new Date().getFullYear();

  if (birthYear < 1900 || birthYear > currentYear - 18) {
    return { error: "Enter a valid birth year. Drivers must be at least 18." };
  }

  if (!["B1", "B2"].includes(body.driverClass)) {
    return { error: "Driver class must be B1 or B2." };
  }

  // Accept both the current booking form values and the administrator's legacy values.
  const paymentMethods = [
    "Credit Card / Debit Card",
    "Credit Card",
    "Mobile Banking",
    "Cash",
  ];
  const paymentTimings = ["Pay in advance", "Pay in person", "Pay after rent"];

  if (!paymentMethods.includes(body.paymentMethod)) {
    return { error: "Choose a supported payment method." };
  }

  if (!paymentTimings.includes(body.paymentTiming)) {
    return { error: "Choose a supported payment timing." };
  }

  // Reuse the pickup, return, and duration checks from step 1.
  const rentalWindow = validateRentalWindow(body.start, body.end);
  if (rentalWindow.error) {
    return { error: rentalWindow.error };
  }

  // Only pass validated fields to the model. The model calculates the price.
  return {
    value: {
      ...value,
      userId: user.id,
      birthYear,
      driverClass: body.driverClass,
      paymentMethod: body.paymentMethod,
      paymentTiming: body.paymentTiming,
      startDate: rentalWindow.startDate,
      endDate: rentalWindow.endDate,
      billableDays: rentalWindow.billableDays,
    },
  };
}

module.exports = { validateRentalWindow, validateRentalPayload };
