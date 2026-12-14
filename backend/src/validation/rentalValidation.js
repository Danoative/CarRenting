function validateRentalWindow(start, end) {
  const parseDate = (value) => {
    if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
    const date = new Date(`${value}T00:00:00.000Z`);
    return Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value ? null : date;
  };
  const startDate = parseDate(start);
  const endDate = parseDate(end);
  if (!startDate || !endDate) return { error: "Pickup and return dates must use YYYY-MM-DD." };
  const durationDays = Math.round((endDate - startDate) / 86400000);
  if (durationDays < 1) return { error: "Return date must be after the pickup date." };
  return {
    startDate,
    endDate,
    billableDays: durationDays,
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
    return { error: "Drivers must be at least 18 years old." };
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
  if (body.paymentTiming !== "Pay in advance" && body.paymentMethod !== "Cash") {
    return { error: "Pay in person and pay after rent require Cash." };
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
