const http = require("node:http");

const pool = require("./db");

const express = require("express");
const registerRouter = require("./auth/register");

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
    "Access-Control-Allow-Methods": "GET, POST, DELETE, OPTIONS",
    "Content-Type": "application/json; charset=utf-8",
  });
  response.end(JSON.stringify(body));
}

// Create the Express application used by the registration route.
const authApp = express();

// Parse JSON request bodies before passing them to the registration route.
authApp.use(express.json({ limit: "16kb" }));
authApp.use("/api/auth/register", registerRouter);

const server = http.createServer(async (request, response) => {
  if (request.method === "OPTIONS") {
    sendJson(response, 204, {});
    return;
  }

  //Send registration requests to Express.
  if (
    request.method === "POST" &&
    request.url.split("?")[0] === "/api/auth/register"
  ) {
    response.setHeader("Access-Control-Allow-Origin", CLIENT_ORIGIN);
    response.setHeader("Access-Control-Allow-Credentials", "true");

    authApp(request, response);
    return;
  }

  if (request.method === "GET" && request.url.split("?")[0] === "/api/cars") {
    try {
      const [rows] = await pool.query(
        `SELECT id, model, car_type, license_plate, parking_area, daily_rate, status, seats, fuel, transmission
         FROM cars`,
      );

      const cars = rows.map((row) => ({
        id: row.id,
        model: row.model,
        type: row.car_type,
        plate: row.license_plate,
        area: row.parking_area,
        rate: Number(row.daily_rate),
        status: row.status,
        seats: row.seats,
        fuel: row.fuel,
        transmission: row.transmission,
      }));

      sendJson(response, 200, cars);
    } catch (error) {
      console.error("Failed to load cars:", error.code || error.message);

      sendJson(response, 500, {
        error: "DATABASE_ERROR",
        message: "Could not load cars.",
      });
    }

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
