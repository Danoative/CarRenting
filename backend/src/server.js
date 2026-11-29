const http = require("node:http");

const PORT = Number(process.env.PORT || 4000);
const CLIENT_ORIGIN = process.env.CLIENT_ORIGIN || "http://localhost:5173";

const routes = {
  "GET /api/health": { status: 200, body: { status: "ok", service: "velora-api", phase: "skeleton" } },
  "GET /api/cars": { status: 501, body: { error: "NOT_IMPLEMENTED", message: "Connect this route to the cars table. See BACKEND_GUIDE.md." } },
  "POST /api/auth/register": { status: 501, body: { error: "NOT_IMPLEMENTED", message: "Implement password hashing and user creation here." } },
  "POST /api/auth/login": { status: 501, body: { error: "NOT_IMPLEMENTED", message: "Implement credential validation and session cookie creation here." } },
  "POST /api/auth/logout": { status: 501, body: { error: "NOT_IMPLEMENTED", message: "Implement session revocation here." } },
  "GET /api/me": { status: 501, body: { error: "NOT_IMPLEMENTED", message: "Return the authenticated user from the session cookie." } },
  "POST /api/rentals": { status: 501, body: { error: "NOT_IMPLEMENTED", message: "Validate the rental window and create a reservation." } },
  "GET /api/rentals/me": { status: 501, body: { error: "NOT_IMPLEMENTED", message: "Return the current user's active reservation." } },
  "DELETE /api/rentals/:id": { status: 501, body: { error: "NOT_IMPLEMENTED", message: "Cancel an owned reservation and release the car." } },
  "GET /api/admin/summary": { status: 501, body: { error: "NOT_IMPLEMENTED", message: "Protect this route with the ADMIN role." } },
  "GET /api/admin/users": { status: 501, body: { error: "NOT_IMPLEMENTED", message: "Return account management records for admins." } },
  "GET /api/admin/rentals": { status: 501, body: { error: "NOT_IMPLEMENTED", message: "Return filtered rental records for admins." } },
  "GET /api/admin/transactions": { status: 501, body: { error: "NOT_IMPLEMENTED", message: "Return transaction records for admins." } }
};

function sendJson(response, status, body) {
  response.writeHead(status, {
    "Access-Control-Allow-Origin": CLIENT_ORIGIN,
    "Access-Control-Allow-Credentials": "true",
    "Access-Control-Allow-Headers": "Content-Type",
    "Access-Control-Allow-Methods": "GET, POST, DELETE, OPTIONS",
    "Content-Type": "application/json; charset=utf-8"
  });
  response.end(JSON.stringify(body));
}

const server = http.createServer((request, response) => {
  if (request.method === "OPTIONS") {
    sendJson(response, 204, {});
    return;
  }

  const exactKey = `${request.method} ${request.url}`;
  const dynamicKey = request.url?.startsWith("/api/rentals/") ? `${request.method} /api/rentals/:id` : exactKey;
  const route = routes[exactKey] || routes[dynamicKey];
  if (!route) {
    sendJson(response, 404, { error: "NOT_FOUND", message: "No backend skeleton route matches this request." });
    return;
  }
  sendJson(response, route.status, route.body);
});

server.listen(PORT, () => {
  console.log(`Velora backend skeleton listening at http://localhost:${PORT}`);
  console.log("Implement the TODO routes described in BACKEND_GUIDE.md before connecting production data.");
});
