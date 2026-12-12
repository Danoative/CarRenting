const assert = require("node:assert/strict");
const { test } = require("node:test");

const sessionPath = require.resolve("../src/auth/session");
const userModelPath = require.resolve("../src/models/userModel");
const passwordPath = require.resolve("../src/auth/password");
const controllerPath = require.resolve("../src/controllers/userController");
const createdUsers = [];

const originalModules = new Map(
  [sessionPath, userModelPath, passwordPath, controllerPath].map((path) => [
    path,
    require.cache[path],
  ]),
);

require.cache[sessionPath] = {
  id: sessionPath,
  filename: sessionPath,
  loaded: true,
  exports: {
    async createSession() {},
    async revokeSession() {},
  },
};
require.cache[userModelPath] = {
  id: userModelPath,
  filename: userModelPath,
  loaded: true,
  exports: {
    async createUser(user) {
      createdUsers.push(user);
      return "USR-00000001";
    },
    async findUserByEmail() {
      return {
        id: "USR-00000001",
        full_name: "Demo Customer",
        email: "demo@velora.test",
        phone: "123456789",
        role: "USER",
        password_hash: "password-hash",
        is_disabled: 0,
      };
    },
  },
};
require.cache[passwordPath] = {
  id: passwordPath,
  filename: passwordPath,
  loaded: true,
  exports: {
    async hashPassword(password) {
      return `hash:${password}`;
    },
    async verifyPassword() {
      return true;
    },
  },
};
delete require.cache[controllerPath];
const { login, register } = require(controllerPath);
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
    cookie() {
      return this;
    },
    clearCookie() {
      return this;
    },
  };
}

test("registration gives a clear error for passwords shorter than 8 characters", async () => {
  createdUsers.length = 0;
  const response = makeResponse();

  await register(
    {
      body: {
        name: "Demo Customer",
        email: "demo@velora.test",
        phone: "123456789",
        password: "short12",
      },
    },
    response,
  );

  assert.equal(response.statusCode, 400);
  assert.equal(response.body.error, "INVALID_PASSWORD");
  assert.match(response.body.message, /at least 8 characters/);
  assert.deepEqual(createdUsers, []);
});

test("registration accepts an 8-character password", async () => {
  createdUsers.length = 0;
  const response = makeResponse();

  await register(
    {
      body: {
        name: "Demo Customer",
        email: "demo@velora.test",
        phone: "123456789",
        password: "user1234",
      },
    },
    response,
  );

  assert.equal(response.statusCode, 201);
  assert.equal(createdUsers[0].passwordHash, "hash:user1234");
});

test("login remains compatible with existing passwords shorter than 8 characters", async () => {
  const response = makeResponse();

  await login(
    { body: { email: "demo@velora.test", password: "123456" } },
    response,
  );

  assert.equal(response.statusCode, 200);
});