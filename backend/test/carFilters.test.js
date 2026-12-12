const assert = require("node:assert/strict");
const { test } = require("node:test");

const calls = [];
const pool = {
  async execute(sql, parameters) {
    calls.push({ sql, parameters });
    return [[{
      id: "CAR-005",
      model: "VinFast VF 8",
      car_type: "Electric SUV",
      license_plate: "50LD-086.20",
      parking_area: "A1",
      daily_rate: 1450000,
      status: "AVAILABLE",
      seats: 5,
      fuel: "Electric",
      transmission: "Automatic",
    }], []];
  },
};

const dbPath = require.resolve("../src/db");
const carModelPath = require.resolve("../src/models/carModel");
const controllerPath = require.resolve("../src/controllers/carController");
const originalDb = require.cache[dbPath];
const originalCarModel = require.cache[carModelPath];
const originalController = require.cache[controllerPath];
require.cache[dbPath] = {
  id: dbPath,
  filename: dbPath,
  loaded: true,
  exports: pool,
};
delete require.cache[carModelPath];
delete require.cache[controllerPath];
const { listCars } = require(controllerPath);
if (originalDb) require.cache[dbPath] = originalDb;
else delete require.cache[dbPath];
if (originalCarModel) require.cache[carModelPath] = originalCarModel;
else delete require.cache[carModelPath];
if (originalController) require.cache[controllerPath] = originalController;
else delete require.cache[controllerPath];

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

test("car listing filters by car type and parking area", async () => {
  calls.length = 0;
  const response = makeResponse();

  await listCars({
    query: {
      status: "AVAILABLE",
      area: "A1",
      type: "Electric SUV",
      search: "VinFast",
      sort: "id_asc",
    },
  }, response);

  assert.equal(response.statusCode, 200);
  assert.deepEqual(response.body.map((car) => [car.type, car.area]), [["Electric SUV", "A1"]]);
  assert.match(calls[0].sql, /car_type\s*=\s*\?/);
  assert.deepEqual(calls[0].parameters, [
    "AVAILABLE", "AVAILABLE", "A1", "A1", "Electric SUV", "Electric SUV",
    "VinFast", "VinFast", "VinFast",
  ]);
});