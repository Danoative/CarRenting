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
const originalDbModule = require.cache[dbPath];
require.cache[dbPath] = {
  id: dbPath,
  filename: dbPath,
  loaded: true,
  exports: pool,
};
const { updateMaintenanceReport } = require("../src/controllers/staffController");
if (originalDbModule) require.cache[dbPath] = originalDbModule;
else delete require.cache[dbPath];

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

test("manager can advance an approved maintenance report to In progress", async () => {
  calls.length = 0;
  results.length = 0;
  results.push([[{ car_id: "CAR-001", status: "Needs inspection" }], []], [{ affectedRows: 1 }, []]);
  const response = makeResponse();

  await updateMaintenanceReport(
    { params: { id: "12" }, session: { role: "MANAGER" }, body: { status: "In progress" } },
    response,
    (error) => { throw error; },
  );

  assert.equal(response.statusCode, 200);
  assert.deepEqual(response.body, { id: 12, status: "In progress" });
  assert.match(calls[1].sql, /UPDATE maintenance_reports SET status=\?/);
  assert.deepEqual(calls[1].parameters, ["In progress", "12"]);
});

test("manager approval and rejection remain limited to pending reports", async () => {
  calls.length = 0;
  results.length = 0;
  results.push([[{ car_id: "CAR-001", status: "Needs inspection" }], []]);
  const response = makeResponse();

  await updateMaintenanceReport(
    { params: { id: "12" }, session: { role: "MANAGER" }, body: { status: "Rejected" } },
    response,
    (error) => { throw error; },
  );

  assert.equal(response.statusCode, 409);
  assert.equal(response.body.error, "REPORT_ALREADY_REVIEWED");
  assert.equal(calls.length, 1);
});

test("technicians cannot start work on reports awaiting manager approval", async () => {
  calls.length = 0;
  results.length = 0;
  results.push([[{ car_id: "CAR-001", status: "Pending manager approval" }], []]);
  const response = makeResponse();

  await updateMaintenanceReport(
    { params: { id: "12" }, session: { role: "TECHNICIAN" }, body: { status: "In progress" } },
    response,
    (error) => { throw error; },
  );

  assert.equal(response.statusCode, 409);
  assert.equal(response.body.error, "REPORT_NOT_APPROVED");
  assert.equal(calls.length, 1);
});

test("manager work-status updates on pending reports are not treated as approval decisions", async () => {
  calls.length = 0;
  results.length = 0;
  results.push([[{ car_id: "CAR-001", status: "Pending manager approval" }], []]);
  const response = makeResponse();

  await updateMaintenanceReport(
    { params: { id: "12" }, session: { role: "MANAGER" }, body: { status: "In progress" } },
    response,
    (error) => { throw error; },
  );

  assert.equal(response.statusCode, 409);
  assert.equal(response.body.error, "REPORT_NOT_APPROVED");
  assert.equal(calls.length, 1);
});