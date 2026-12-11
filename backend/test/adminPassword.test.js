const assert = require("node:assert/strict");
const { test } = require("node:test");

const dbPath = require.resolve("../src/db");
const passwordPath = require.resolve("../src/auth/password");
const userModelPath = require.resolve("../src/models/userModel");
const adminModelPath = require.resolve("../src/models/adminModel");
const controllerPath = require.resolve("../src/controllers/adminController");
const databaseCalls = [];
const hashCalls = [];
const account = {
  id: "USR-00000001",
  full_name: "Test user",
  email: "test@example.com",
  phone: "123456789",
  role: "USER",
  is_disabled: 0,
};

const connection = {
  async beginTransaction() {
    databaseCalls.push({ type: "begin" });
  },
  async execute(sql, parameters) {
    databaseCalls.push({ type: "connectionExecute", sql, parameters });
    if (sql.startsWith("SELECT id FROM users")) return [[{ id: account.id }], []];
    return [{ affectedRows: 1 }, []];
  },
  async commit() {
    databaseCalls.push({ type: "commit" });
  },
  async rollback() {
    databaseCalls.push({ type: "rollback" });
  },
  release() {
    databaseCalls.push({ type: "release" });
  },
};

const pool = {
  async getConnection() {
    databaseCalls.push({ type: "getConnection" });
    return connection;
  },
  async execute(sql, parameters) {
    databaseCalls.push({ type: "poolExecute", sql, parameters });
    if (sql.startsWith("SELECT id, full_name")) return [[account], []];
    return [[], []];
  },
};

const originalModules = new Map(
  [dbPath, passwordPath, userModelPath, adminModelPath, controllerPath].map((path) => [
    path,
    require.cache[path],
  ]),
);
require.cache[dbPath] = { id: dbPath, filename: dbPath, loaded: true, exports: pool };
require.cache[passwordPath] = {
  id: passwordPath,
  filename: passwordPath,
  loaded: true,
  exports: {
    async hashPassword(password) {
      hashCalls.push(password);
      return `bcrypt-hash:${password}`;
    },
  },
};
delete require.cache[userModelPath];
delete require.cache[adminModelPath];
delete require.cache[controllerPath];
const { patchAdminUser } = require("../src/controllers/adminController");
for (const [path, originalModule] of originalModules) {
  if (originalModule) require.cache[path] = originalModule;
  else delete require.cache[path];
}

function makeResponse() {
  return {
    statusCode: null,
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

test("admin password changes hash the new password and revoke every session", async () => {
  databaseCalls.length = 0;
  hashCalls.length = 0;
  const response = makeResponse();

  await patchAdminUser(
    { params: { id: account.id }, body: { password: "newPassword123" } },
    response,
    (error) => {
      throw error;
    },
  );

  assert.equal(response.statusCode, 200);
  assert.deepEqual(hashCalls, ["newPassword123"]);
  const passwordUpdate = databaseCalls.find((call) => call.sql?.startsWith("UPDATE users SET password_hash"));
  assert.deepEqual(passwordUpdate.parameters, [`bcrypt-hash:newPassword123`, account.id]);
  const sessionRevoke = databaseCalls.find((call) => call.sql?.startsWith("UPDATE sessions SET revoked_at"));
  assert.match(sessionRevoke.sql, /WHERE user_id = \? AND revoked_at IS NULL/);
  assert.deepEqual(sessionRevoke.parameters, [account.id]);
  assert.deepEqual(databaseCalls.map((call) => call.type), [
    "getConnection",
    "begin",
    "connectionExecute",
    "connectionExecute",
    "connectionExecute",
    "commit",
    "release",
    "poolExecute",
  ]);
});

test("admin password changes reject weak or bcrypt-oversized passwords", async () => {
  for (const password of ["short", "é".repeat(37)]) {
    databaseCalls.length = 0;
    hashCalls.length = 0;
    const response = makeResponse();

    await patchAdminUser(
      { params: { id: account.id }, body: { password } },
      response,
      (error) => {
        throw error;
      },
    );

    assert.equal(response.statusCode, 422);
    assert.equal(response.body.error, "INVALID_PASSWORD");
    assert.deepEqual(hashCalls, []);
    assert.deepEqual(databaseCalls, []);
  }
});

test("an empty optional password leaves the existing password unchanged", async () => {
  databaseCalls.length = 0;
  hashCalls.length = 0;
  const response = makeResponse();

  await patchAdminUser(
    { params: { id: account.id }, body: { password: "" } },
    response,
    (error) => {
      throw error;
    },
  );

  assert.equal(response.statusCode, 200);
  assert.deepEqual(hashCalls, []);
  assert.equal(databaseCalls.some((call) => call.sql?.startsWith("UPDATE users SET password_hash")), false);
});