const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const { URL } = require("node:url");
const PORT = Number(process.env.PORT || 5173);
const FRONTEND_ROOT = path.join(__dirname, "frontend");
const { authorizePage, requiredRolesForPage } = require("./pageAuthorization");
const { requestHandler: handleApiRequest } = require("./backend/src/server");

const MIME_TYPES = {
  ".css": "text/css; charset=utf-8",
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".ico": "image/x-icon"
};

const PROTECTED_PAGE_PATHS = Object.freeze({
  "/staff": "/staff.html",
  "/manager": "/manager.html",
  "/technician": "/technician.html",
});

function safeFilePath(requestPath) {
  const decoded = decodeURIComponent(requestPath);
  const requested = decoded === "/" ? "/index.html" : decoded;
  const candidate = path.normalize(path.join(FRONTEND_ROOT, requested));
  const relative = path.relative(FRONTEND_ROOT, candidate);
  return relative.startsWith("..") || path.isAbsolute(relative) ? null : candidate;
}

function sendFile(response, filePath, cacheControl = "no-cache") {
  fs.readFile(filePath, (error, data) => {
    if (error) {
      response.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
      response.end("Not found");
      return;
    }

    const extension = path.extname(filePath).toLowerCase();
    response.writeHead(200, {
      "Content-Type": MIME_TYPES[extension] || "application/octet-stream",
      "Cache-Control": cacheControl
    });
    response.end(data);
  });
}

const requestHandler = async (request, response) => {
  const requestUrl = new URL(request.url, `http://${request.headers.host || "localhost"}`);
  if (requestUrl.pathname === "/api" || requestUrl.pathname.startsWith("/api/")) {
    return handleApiRequest(request, response);
  }

  if (request.method !== "GET" && request.method !== "HEAD") {
    response.writeHead(405, { Allow: "GET, HEAD" });
    response.end();
    return;
  }

  const normalizedPath = requestUrl.pathname.toLowerCase().replace(/\/+$/, "") || "/";
  let filePath = safeFilePath(PROTECTED_PAGE_PATHS[normalizedPath] || requestUrl.pathname);

  if (!filePath) {
    response.writeHead(400, { "Content-Type": "text/plain; charset=utf-8" });
    response.end("Invalid path");
    return;
  }

  const relativePath = path.relative(FRONTEND_ROOT, filePath);
  const allowedRoles = requiredRolesForPage(relativePath);
  if (allowedRoles) {
    const access = await authorizePage(request.headers.cookie, allowedRoles);
    if (access !== "allowed") {
      if (access === "unavailable") {
        response.writeHead(503, {
          "Cache-Control": "no-store",
          "Content-Type": "text/plain; charset=utf-8",
        });
        response.end("Could not verify access to this page.");
        return;
      }

      response.writeHead(302, {
        "Cache-Control": "no-store",
        Location: access === "unauthenticated" ? "/login" : "/homepage",
      });
      response.end();
      return;
    }
  }

  if (!path.extname(filePath)) {
    filePath = path.join(FRONTEND_ROOT, "index.html");
  }

  if (request.method === "HEAD") {
    fs.stat(filePath, (error, stats) => {
      if (error || !stats.isFile()) {
        response.writeHead(404);
        response.end();
        return;
      }
      response.writeHead(200, {
        "Content-Type": MIME_TYPES[path.extname(filePath).toLowerCase()] || "application/octet-stream",
        "Cache-Control": allowedRoles ? "no-store" : "no-cache"
      });
      response.end();
    });
    return;
  }

  fs.stat(filePath, (error, stats) => {
    if (!error && stats.isFile()) {
      sendFile(response, filePath, allowedRoles ? "no-store" : "no-cache");
      return;
    }

    // History API fallback keeps /login, /rentalform, and other product routes usable.
    sendFile(response, path.join(FRONTEND_ROOT, "index.html"));
  });
};

function createServer() {
  return http.createServer(requestHandler);
}

if (require.main === module) {
  const server = createServer();
  server.listen(PORT, () => {
    console.log(`Velora app running at http://localhost:${PORT}`);
  });
}

module.exports = { createServer };
