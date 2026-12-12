const assert = require("node:assert/strict");
const { test } = require("node:test");

const middlewarePath = require.resolve("../src/middleware/requireSession");
const controllerPath = require.resolve("../src/controllers/rentalController");
const routesPath = require.resolve("../src/routes/rentalRoutes");
const originalMiddleware = require.cache[middlewarePath];
const originalController = require.cache[controllerPath];
const originalRoutes = require.cache[routesPath];

require.cache[middlewarePath] = {
  id: middlewarePath,
  filename: middlewarePath,
  loaded: true,
  exports: { requireSession: (_request, _response, next) => next() },
};
require.cache[controllerPath] = {
  id: controllerPath,
  filename: controllerPath,
  loaded: true,
  exports: {
    getMyRental() {},
    getMyRentalHistory() {},
    createRental() {},
    cancelRental() {},
    confirmRentalPickup() {},
    confirmRentalReturn() {},
  },
};
delete require.cache[routesPath];
const router = require(routesPath);
if (originalMiddleware) require.cache[middlewarePath] = originalMiddleware;
else delete require.cache[middlewarePath];
if (originalController) require.cache[controllerPath] = originalController;
else delete require.cache[controllerPath];
if (originalRoutes) require.cache[routesPath] = originalRoutes;
else delete require.cache[routesPath];

function roleGuard(path) {
  const layer = router.stack.find((item) => item.route?.path === path);
  assert.ok(layer, `Expected a route for ${path}`);
  return layer.route.stack[1].handle;
}

function invoke(guard, role) {
  const response = {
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
  let continued = false;
  guard({ session: { role } }, response, () => { continued = true; });
  return { response, continued };
}

test("only staff, managers, and admins can confirm reservation pickup or return", () => {
  for (const path of ["/:id/pickup", "/:id/return"]) {
    const guard = roleGuard(path);
    const customer = invoke(guard, "USER");
    assert.equal(customer.response.statusCode, 403);
    assert.equal(customer.response.body.error, "FORBIDDEN");
    assert.equal(customer.continued, false);

    for (const role of ["STAFF", "MANAGER", "ADMIN"]) {
      const staff = invoke(guard, role);
      assert.equal(staff.response.statusCode, 200);
      assert.equal(staff.continued, true);
    }
  }
});

test("only customer accounts can access their reservation history route", () => {
  const guard = roleGuard("/history");
  const customer = invoke(guard, "USER");
  assert.equal(customer.response.statusCode, 200);
  assert.equal(customer.continued, true);

  for (const role of ["STAFF", "TECHNICIAN", "MANAGER", "ADMIN"]) {
    const otherRole = invoke(guard, role);
    assert.equal(otherRole.response.statusCode, 403);
    assert.equal(otherRole.response.body.error, "FORBIDDEN");
    assert.equal(otherRole.continued, false);
  }
});