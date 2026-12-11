const assert = require("node:assert/strict");
const { test } = require("node:test");

const calls = [];
const results = [];
const pool = {
  async execute(sql, parameters) {
    calls.push({ sql, parameters });
    return results.shift();
  },
};

const dbPath = require.resolve("../src/db");
const rentalModelPath = require.resolve("../src/models/rentalModel");
const rentalControllerPath = require.resolve("../src/controllers/rentalController");
const originalDb = require.cache[dbPath];
const originalRentalModel = require.cache[rentalModelPath];
const originalRentalController = require.cache[rentalControllerPath];

require.cache[dbPath] = { id: dbPath, filename: dbPath, loaded: true, exports: pool };
delete require.cache[rentalModelPath];
const { findRentalHistoryByUserId } = require("../src/models/rentalModel");
const loadedRentalModel = require.cache[rentalModelPath];
delete require.cache[rentalControllerPath];
const { getMyRentalHistory } = require("../src/controllers/rentalController");

if (originalDb) require.cache[dbPath] = originalDb;
else delete require.cache[dbPath];
if (originalRentalModel) require.cache[rentalModelPath] = originalRentalModel;
else delete require.cache[rentalModelPath];
if (originalRentalController) require.cache[rentalControllerPath] = originalRentalController;
else delete require.cache[rentalControllerPath];

function makeResponse() {
  return {
    statusCode: 200,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    },
  };
}

test("reservation history selects all statuses for only the requested account", async () => {
  calls.length = 0;
  const rows = [{ id: "RES-00000001", status: "Completed" }, { id: "RES-00000002", status: "Cancelled" }];
  results.push([rows, []]);

  const history = await findRentalHistoryByUserId("USER-0001");

  assert.deepEqual(history, rows);
  assert.match(calls[0].sql, /WHERE r\.user_id = \?/);
  assert.match(calls[0].sql, /ORDER BY r\.created_at DESC, r\.id DESC/);
  assert.match(calls[0].sql, /LEFT JOIN cars/);
  assert.doesNotMatch(calls[0].sql, /r\.status\s*=\s*'Confirmed'/);
  assert.deepEqual(calls[0].parameters, ["USER-0001"]);
});

test("reservation history response uses the session account and rental API shape", async () => {
  calls.length = 0;
  results.push([[
    {
      id: "RES-00000003",
      transaction_id: "TXN-00000003",
      user_id: "USER-0002",
      car_id: "CAR-0001",
      car_model: "Toyota Corolla",
      rental_start: "2026-12-12T10:00:00.000Z",
      rental_end: "2026-12-13T10:00:00.000Z",
      total_amount: "1200000",
      status: "Completed",
    },
  ], []]);
  const response = makeResponse();

  await getMyRentalHistory({ session: { id: "USER-0002" } }, response, (error) => { throw error; });

  assert.deepEqual(calls[0].parameters, ["USER-0002"]);
  assert.equal(response.statusCode, 200);
  assert.equal(response.body[0].id, "RES-00000003");
  assert.equal(response.body[0].transactionId, "TXN-00000003");
  assert.equal(response.body[0].carModel, "Toyota Corolla");
  assert.equal(response.body[0].total, 1200000);
  assert.equal(response.body[0].status, "Completed");
});

if (loadedRentalModel && !originalRentalModel) delete require.cache[rentalModelPath];