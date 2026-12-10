const http = require("node:http");

const pool = require("./db");

const express = require("express");

// Load the function that looks up a user from the session cookie.
const { getSession } = require("./auth/session");

const carRoutes = require("./routes/carRoutes");
const authRoutes = require("./routes/userRoutes");
const adminRoutes = require("./routes/adminRoutes");
const rentalRoutes = require("./routes/rentalRoutes");

const { requireTrustedOrigin } = require("./middleware/requireTrustedOrigin");

const { error } = require("node:console");

const PORT = Number(process.env.PORT || 4000);
const CLIENT_ORIGIN = process.env.CLIENT_ORIGIN || "http://localhost:5173";

const routes = {
  "GET /api/health": {
    status: 200,
    body: { status: "ok", service: "velora-api", phase: "skeleton" },
  },
  "GET /api/cars": {
    status: 501,
    body: {
      error: "NOT_IMPLEMENTED",
      message: "Connect this route to the cars table. See BACKEND_GUIDE.md.",
    },
  },
  "POST /api/auth/register": {
    status: 501,
    body: {
      error: "NOT_IMPLEMENTED",
      message: "Implement password hashing and user creation here.",
    },
  },
  "POST /api/auth/login": {
    status: 501,
    body: {
      error: "NOT_IMPLEMENTED",
      message:
        "Implement credential validation and session cookie creation here.",
    },
  },
  "POST /api/auth/logout": {
    status: 501,
    body: {
      error: "NOT_IMPLEMENTED",
      message: "Implement session revocation here.",
    },
  },
  "GET /api/me": {
    status: 501,
    body: {
      error: "NOT_IMPLEMENTED",
      message: "Return the authenticated user from the session cookie.",
    },
  },
  "POST /api/rentals": {
    status: 501,
    body: {
      error: "NOT_IMPLEMENTED",
      message: "Validate the rental window and create a reservation.",
    },
  },
  "GET /api/rentals/me": {
    status: 501,
    body: {
      error: "NOT_IMPLEMENTED",
      message: "Return the current user's active reservation.",
    },
  },
  "DELETE /api/rentals/:id": {
    status: 501,
    body: {
      error: "NOT_IMPLEMENTED",
      message: "Cancel an owned reservation and release the car.",
    },
  },
  "GET /api/admin/summary": {
    status: 501,
    body: {
      error: "NOT_IMPLEMENTED",
      message: "Protect this route with the ADMIN role.",
    },
  },
  "GET /api/admin/users": {
    status: 501,
    body: {
      error: "NOT_IMPLEMENTED",
      message: "Return account management records for admins.",
    },
  },
  "GET /api/admin/rentals": {
    status: 501,
    body: {
      error: "NOT_IMPLEMENTED",
      message: "Return filtered rental records for admins.",
    },
  },
  "GET /api/admin/transactions": {
    status: 501,
    body: {
      error: "NOT_IMPLEMENTED",
      message: "Return transaction records for admins.",
    },
  },
};

function sendJson(response, status, body) {
  response.writeHead(status, {
    "Access-Control-Allow-Origin": CLIENT_ORIGIN,
    "Access-Control-Allow-Credentials": "true",
    "Access-Control-Allow-Headers": "Content-Type",
    "Access-Control-Allow-Methods": "GET, POST, PATCH, DELETE, OPTIONS",
    "Content-Type": "application/json; charset=utf-8",
  });
  response.end(JSON.stringify(body));
}

// Create the Express application used by the registration route.
const authApp = express();

// Check the origin before processing state-changing requests.
authApp.use(requireTrustedOrigin(CLIENT_ORIGIN));

// Parse JSON request bodies before passing them to the registration route.
authApp.use(express.json({ limit: "16kb" }));

// Register the car router before the Express error handler.
authApp.use("/api/cars", carRoutes);

authApp.use("/api", authRoutes);

// Mount protected dashboard routes.
authApp.use("/api/admin", adminRoutes);

// Mount customer rental routes.
authApp.use("/api/rentals", rentalRoutes);

// Return a JSON error when the request body cannot be parsed.
authApp.use((error, request, response, next) => {
  if (error.type === "entity.parse.failed") {
    return response.status(400).json({
      error: "INVALID_JSON",
      message: "The request body must contain valid JSON.",
    });
  }

  if (error.type === "entity.too.large") {
    return response.status(413).json({
      error: "BODY_TOO_LARGE",
      message: "The request body is too large.",
    });
  }

  console.error("Request failed:", error.message);
  return response.status(500).json({
    error: "SERVER_ERROR",
    message: "Could not process the request.",
  });
});

const server = http.createServer(async (request, response) => {
  if (request.method === "OPTIONS") {
    sendJson(response, 204, {});
    return;
  }

  // Forward authentication POST requests to the Express application
  if (
    request.method === "POST" &&
    [
      "/api/auth/register",
      "/api/auth/login",
      "/api/auth/logout",
      "/api/rentals",
      "/api/admin/cars",
    ].includes(request.url.split("?")[0])
  ) {
    response.setHeader("Access-Control-Allow-Origin", CLIENT_ORIGIN);
    response.setHeader("Access-Control-Allow-Credentials", "true");

    authApp(request, response);
    return;
  }

  if (request.method === "GET" && request.url.split("?")[0] === "/api/cars") {
    // Forward the car list request to the Express router.
    response.setHeader("Access-Control-Allow-Origin", CLIENT_ORIGIN);
    response.setHeader("Access-Control-Allow-Credentials", "true");

    authApp(request, response);
    return;
  }

  // Match a request for one car, such as GET /api/cars/CAR-001.
  const carDetailMatch = request.url
    .split("?")[0]
    .match(/^\/api\/cars\/([^/]+)$/);

  if (request.method === "GET" && carDetailMatch) {
    // Set CORS headers before forwarding the request to Express.
    response.setHeader("Access-Control-Allow-Origin", CLIENT_ORIGIN);
    response.setHeader("Access-Control-Allow-Credentials", "true");

    authApp(request, response);
    return;
  }

  // Return the user associated with a valid session cookie.
  if (request.method === "GET" && request.url.split("?")[0] === "/api/me") {
    // Forward the current-user request to the Express router.
    response.setHeader("Access-Control-Allow-Origin", CLIENT_ORIGIN);
    response.setHeader("Access-Control-Allow-Credentials", "true");

    authApp(request, response);
    return;
  }

  if (
    request.method === "GET" &&
    [
      "/api/admin/summary",
      "/api/admin/users",
      "/api/admin/rentals",
      "/api/admin/transactions",
    ].includes(request.url.split("?")[0])
  ) {
    // Forward implemented dashboard routes to the protected router.
    response.setHeader("Access-Control-Allow-Origin", CLIENT_ORIGIN);
    response.setHeader("Access-Control-Allow-Credentials", "true");

    authApp(request, response);
    return;
  }

  if (
    request.method === "GET" &&
    request.url.split("?")[0] === "/api/rentals/me"
  ) {
    // Forward the current user's rental request to Express.
    response.setHeader("Access-Control-Allow-Origin", CLIENT_ORIGIN);
    response.setHeader("Access-Control-Allow-Credentials", "true");

    authApp(request, response);
    return;
  }
  const pathname = request.url.split("?")[0];

  // Forward admin requests that update or delete a specific car.
  if (
    ["PATCH", "DELETE"].includes(request.method) &&
    /^\/api\/admin\/cars\/[^/]+$/.test(pathname)
  ) {
    response.setHeader("Access-Control-Allow-Origin", CLIENT_ORIGIN);
    response.setHeader("Access-Control-Allow-Credentials", "true");
    authApp(request, response);
    return;
  }

  // Forward rental cancellation requests to the rental router.
  if (request.method === "DELETE" && /^\/api\/rentals\/[^/]+$/.test(pathname)) {
    response.setHeader("Access-Control-Allow-Origin", CLIENT_ORIGIN);
    response.setHeader("Access-Control-Allow-Credentials", "true");
    authApp(request, response);
    return;
  }

  const exactKey = `${request.method} ${request.url}`;
  const dynamicKey = request.url?.startsWith("/api/rentals/")
    ? `${request.method} /api/rentals/:id`
    : exactKey;
  const route = routes[exactKey] || routes[dynamicKey];
  if (!route) {
    sendJson(response, 404, {
      error: "NOT_FOUND",
      message: "No backend skeleton route matches this request.",
    });
    return;
  }
  sendJson(response, route.status, route.body);
});

server.listen(PORT, () => {
  console.log(`Velora backend skeleton listening at http://localhost:${PORT}`);
  console.log(
    "Implement the TODO routes described in BACKEND_GUIDE.md before connecting production data.",
  );
});
