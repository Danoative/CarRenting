const assert = require("node:assert/strict");
const { test } = require("node:test");

const calls = [];
let nextSequenceId = 1;
const connection = {
  async beginTransaction() {},
  async commit() {},
  async rollback() {},
  release() {},
  async execute(sql, parameters = []) {
    calls.push({ sql, parameters });
    if (sql.includes("SELECT id FROM users")) {
      return [[{ id: parameters[0] }], []];
    }
    if (sql.includes("SELECT status, daily_rate, parking_area FROM cars")) {
      return [[{ status: "AVAILABLE", daily_rate: 100, parking_area: "A7" }], []];
    }
    if (sql.includes("FROM rentals AS r")) return [[], []];
    if (sql.includes("FROM rentals\n       WHERE car_id")) return [[], []];
    if (sql.includes("INSERT INTO rental_id_sequence")) {
      return [{ insertId: nextSequenceId++ }, []];
    }
    return [{ affectedRows: 1 }, []];
  },
};
const pool = {
  async getConnection() {
    return connection;
  },
  execute: (...args) => connection.execute(...args),
};

const dbPath = require.resolve("../src/db");
const modelPath = require.resolve("../src/models/rentalModel");
const originalDbModule = require.cache[dbPath];
const originalModelModule = require.cache[modelPath];
delete require.cache[modelPath];
require.cache[dbPath] = {
  id: dbPath,
  filename: dbPath,
  loaded: true,
  exports: pool,
};
const { createRentalRecord } = require(modelPath);
if (originalDbModule) require.cache[dbPath] = originalDbModule;
else delete require.cache[dbPath];
if (originalModelModule) require.cache[modelPath] = originalModelModule;
else delete require.cache[modelPath];

function bookingData(userId, carId) {
  return {
    userId,
    carId,
    startDate: "2026-12-12 09:00:00",
    endDate: "2026-12-13 09:00:00",
    billableDays: 1,
    driverLicenseId: "B2-884193",
    driverClass: "B2",
    fullName: "Demo Customer",
    phone: "+84 901 234 567",
    email: "demo@example.com",
    nationality: "Vietnamese",
    address: "District 3, Ho Chi Minh City",
    birthYear: 1998,
    paymentMethod: "Mobile Banking",
    paymentTiming: "Pay in advance",
  };
}

test("fresh reservation IDs are readable and increase with each booking", async () => {
  calls.length = 0;
  nextSequenceId = 1;

  await createRentalRecord(bookingData("USR-1001", "CAR-001"));
  await createRentalRecord(bookingData("USR-1002", "CAR-002"));

  const rentalInserts = calls.filter(({ sql }) => sql.includes("INSERT INTO rentals"));
  assert.deepEqual(
    rentalInserts.map(({ parameters }) => parameters.slice(0, 2)),
    [
      ["RES-00000001", "TXN-00000001"],
      ["RES-00000002", "TXN-00000002"],
    ],
  );
  assert.deepEqual(
    rentalInserts.map(({ parameters }) => parameters.slice(4, 6)),
    [
      ["A7", "A7"],
      ["A7", "A7"],
    ],
  );
  assert.equal(
    calls.filter(({ sql }) => sql.includes("INSERT INTO rental_id_sequence")).length,
    2,
  );
});