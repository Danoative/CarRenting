const assert = require("node:assert/strict");
const { test } = require("node:test");
const {
  authorizePage,
  requiredRolesForPage,
} = require("../../pageAuthorization");

const dbPath = require.resolve("../src/db");
const originalDbModule = require.cache[dbPath];
const sessionCalls = [];
const connection = {
  async beginTransaction() {
    sessionCalls.push({ type: "begin" });
  },
  async execute(sql, parameters) {
    sessionCalls.push({ type: "execute", sql, parameters });
    return [[], []];
  },
  async commit() {
    sessionCalls.push({ type: "commit" });
  },
  async rollback() {
    sessionCalls.push({ type: "rollback" });
  },
  release() {
    sessionCalls.push({ type: "release" });
  },
};
const pool = {
  async getConnection() {
    return connection;
  },
  async execute(sql, parameters) {
    sessionCalls.push({ type: "poolExecute", sql, parameters });
    return [[{ user_id: "USER-0001" }], []];
  },
};

require.cache[dbPath] = {
  id: dbPath,
  filename: dbPath,
  loaded: true,
  exports: pool,
};
const { createSession, getSession, revokeSession } = require("../src/auth/session");
if (originalDbModule) require.cache[dbPath] = originalDbModule;
else delete require.cache[dbPath];

test("new account login revokes its previous active database sessions", async () => {
  sessionCalls.length = 0;

  await createSession("USER-0001", "a".repeat(64));

  const operations = sessionCalls.map((call) => call.type);
  assert.deepEqual(operations, [
    "begin",
    "execute",
    "execute",
    "execute",
    "commit",
    "release",
  ]);

  const lock = sessionCalls[1];
  assert.match(lock.sql, /SELECT id FROM users WHERE id = \? FOR UPDATE/);
  assert.deepEqual(lock.parameters, ["USER-0001"]);

  const revoke = sessionCalls[2];
  assert.match(revoke.sql, /UPDATE sessions/);
  assert.match(revoke.sql, /WHERE user_id = \?/);
  assert.doesNotMatch(revoke.sql, /device_fingerprint_hash/);
  assert.deepEqual(revoke.parameters, ["USER-0001"]);

  const insert = sessionCalls[3];
  assert.match(insert.sql, /INSERT INTO sessions/);
  assert.deepEqual(insert.parameters, ["USER-0001", "a".repeat(64)]);
});

test("only the newest active session is accepted, including legacy duplicates", async () => {
  sessionCalls.length = 0;
  pool.execute = async (sql, parameters) => {
    sessionCalls.push({ type: "poolExecute", sql, parameters });
    return [[{ session_id: 8, role: "ADMIN" }], []];
  };

  const session = await getSession({
    headers: { cookie: `velora_session=${"b".repeat(43)}` },
  });

  assert.equal(session.role, "ADMIN");
  assert.match(sessionCalls[0].sql, /SELECT MAX\(active_session\.id\)/);
  assert.match(sessionCalls[0].sql, /active_session\.revoked_at IS NULL/);
});

test("logout revokes all sessions belonging to the account", async () => {
  sessionCalls.length = 0;
  pool.execute = async (sql, parameters) => {
    sessionCalls.push({ type: "poolExecute", sql, parameters });
    return [[{ user_id: "USER-0001" }], []];
  };

  await revokeSession(8);

  assert.equal(sessionCalls.length, 2);
  assert.match(sessionCalls[0].sql, /SELECT user_id FROM sessions/);
  assert.match(sessionCalls[1].sql, /UPDATE sessions/);
  assert.match(sessionCalls[1].sql, /WHERE user_id = \?/);
  assert.deepEqual(sessionCalls[1].parameters, ["USER-0001"]);
});

test("role pages allow only their designated employee roles", () => {
  assert.deepEqual(requiredRolesForPage("STAFF.html"), [
    "STAFF",
    "MANAGER",
    "ADMIN",
  ]);
  assert.deepEqual(requiredRolesForPage("technician.html"), [
    "TECHNICIAN",
    "MANAGER",
    "ADMIN",
  ]);
  assert.deepEqual(requiredRolesForPage("manager.html"), [
    "MANAGER",
    "ADMIN",
  ]);
  assert.equal(requiredRolesForPage("homepage"), null);
});

test("customer sessions are forbidden from staff pages", async () => {
  const result = await authorizePage(
    "velora_session=session-token",
    requiredRolesForPage("staff.html"),
    async () => ({
      status: 200,
      ok: true,
      async json() {
        return { role: "USER" };
      },
    }),
  );

  assert.equal(result, "forbidden");
});

test("page authorization fails closed if the backend cannot verify a session", async () => {
  const result = await authorizePage(
    "velora_session=session-token",
    requiredRolesForPage("manager.html"),
    async () => {
      throw new Error("Backend unavailable");
    },
  );

  assert.equal(result, "unavailable");
});