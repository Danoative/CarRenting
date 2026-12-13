const assert = require("node:assert/strict");
const { once } = require("node:events");
const http = require("node:http");
const test = require("node:test");

const { createServer } = require("../../server");
const { apiBaseUrl } = require("../../pageAuthorization");

test("serves the frontend and API from the same origin", async (t) => {
  const server = createServer();
  server.listen(0, "127.0.0.1");
  await once(server, "listening");

  t.after(() => new Promise((resolve, reject) => {
    server.close((error) => error ? reject(error) : resolve());
  }));

  const baseUrl = `http://127.0.0.1:${server.address().port}`;
  const response = await fetch(`${baseUrl}/api/health`);

  assert.equal(response.status, 200);
  assert.match(response.headers.get("content-type"), /application\/json/);
  assert.deepEqual(await response.json(), {
    status: "ok",
    service: "velora-api",
    phase: "skeleton",
  });

  const pageResponse = await fetch(baseUrl);
  assert.equal(pageResponse.status, 200);
  assert.match(pageResponse.headers.get("content-type"), /text\/html/);
});

test("protects clean and legacy workflow page URLs", async (t) => {
  const server = createServer();
  server.listen(0, "127.0.0.1");
  await once(server, "listening");

  t.after(() => new Promise((resolve, reject) => {
    server.close((error) => error ? reject(error) : resolve());
  }));

  const baseUrl = `http://127.0.0.1:${server.address().port}`;
  for (const route of [
    "/staff",
    "/manager",
    "/technician",
    "/staff.html",
    "/manager.html",
    "/technician.html",
  ]) {
    const response = await fetch(`${baseUrl}${route}`, { redirect: "manual" });

    assert.equal(response.status, 302, `${route} should require authorization`);
    assert.equal(response.headers.get("location"), "/login");
    assert.equal(response.headers.get("cache-control"), "no-store");
  }
});

test("lets admins load clean and legacy workflow page URLs", async (t) => {
  const server = createServer();
  server.listen(0, "127.0.0.1");
  await once(server, "listening");

  const originalFetch = global.fetch;
  const originalApiBaseUrl = process.env.VELORA_API_BASE_URL;
  process.env.VELORA_API_BASE_URL = "https://old-api.example.test/api";
  const requestedUrls = [];
  global.fetch = async (url, options) => {
    requestedUrls.push(url);
    assert.equal(options.headers.cookie, "velora_session=admin-session");
    return new Response(JSON.stringify({ role: "ADMIN" }), {
      status: 200,
      headers: { "content-type": "application/json" },
    });
  };

  t.after(async () => {
    global.fetch = originalFetch;
    if (originalApiBaseUrl === undefined) delete process.env.VELORA_API_BASE_URL;
    else process.env.VELORA_API_BASE_URL = originalApiBaseUrl;
    await new Promise((resolve, reject) => {
      server.close((error) => error ? reject(error) : resolve());
    });
  });

  const baseUrl = `http://127.0.0.1:${server.address().port}`;
  for (const route of [
    "/staff",
    "/manager",
    "/technician",
    "/staff.html",
    "/manager.html",
    "/technician.html",
  ]) {
    const response = await new Promise((resolve, reject) => {
      http.get(`${baseUrl}${route}`, {
        headers: { cookie: "velora_session=admin-session" },
      }, (pageResponse) => {
        pageResponse.resume();
        pageResponse.on("end", () => resolve(pageResponse));
      }).on("error", reject);
    });

    assert.equal(response.statusCode, 200, `${route} should allow admins`);
    assert.match(response.headers["content-type"], /text\/html/);
    assert.equal(response.headers["cache-control"], "no-store");
  }

  assert.equal(requestedUrls.length, 6);
  assert.ok(requestedUrls.every((url) => new URL(url).origin === new URL(apiBaseUrl()).origin));
  assert.equal(new URL(requestedUrls[0]).pathname, "/api/me");
});