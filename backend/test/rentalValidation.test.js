const assert = require("node:assert/strict");
const { test } = require("node:test");
const {
  validateRentalPayload,
  validateRentalWindow,
} = require("../src/validation/rentalValidation");

test("pickup and return timestamps both require an explicit timezone", () => {
  const missingStartZone = validateRentalWindow(
    "2026-05-01T10:00",
    "2026-05-01T14:00:00Z",
  );
  const missingEndZone = validateRentalWindow(
    "2026-05-01T10:00:00+07:00",
    "2026-05-01T14:00",
  );

  assert.equal(
    missingStartZone.error,
    "Pickup and return times must include a timezone.",
  );
  assert.equal(
    missingEndZone.error,
    "Pickup and return times must include a timezone.",
  );
});

test("offset timestamps are normalized to the same UTC instants", () => {
  const rentalWindow = validateRentalWindow(
    "2026-05-01T10:00:00+07:00",
    "2026-05-01T14:00:00+07:00",
  );

  assert.equal(
    rentalWindow.startDate.toISOString(),
    "2026-05-01T03:00:00.000Z",
  );
  assert.equal(
    rentalWindow.endDate.toISOString(),
    "2026-05-01T07:00:00.000Z",
  );
});

test("underage drivers receive one clear age warning", () => {
  const result = validateRentalPayload(
    {
      driverLicenseId: "B2-884193",
      fullName: "Demo Customer",
      phone: "+84901234567",
      email: "driver@example.com",
      nationality: "Vietnamese",
      address: "District 3, Ho Chi Minh City",
      carId: "CAR-001",
      birthYear: new Date().getFullYear() - 17,
      driverClass: "B2",
      paymentMethod: "Mobile Banking",
      paymentTiming: "Pay in advance",
      start: "2026-12-13T10:00:00Z",
      end: "2026-12-13T15:00:00Z",
    },
    { id: "USR-1001", email: "driver@example.com" },
  );

  assert.equal(result.error, "Drivers must be at least 18 years old.");
});