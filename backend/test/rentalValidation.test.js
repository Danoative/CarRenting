const assert = require("node:assert/strict");
const { test } = require("node:test");
const { validateRentalWindow } = require("../src/validation/rentalValidation");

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