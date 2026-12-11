function requireTrustedOrigin(clientOrigin) {
  const allowedOrigins = Array.isArray(clientOrigin) ? clientOrigin : [clientOrigin];
  return (request, response, next) => {
    // Safe requests can continue without changing server data.
    if (["GET", "HEAD", "OPTIONS"].includes(request.method)) {
      return next();
    }

    // Accept state-changing requests only from the configured frontend.
    if (!allowedOrigins.includes(request.get("Origin"))) {
      return response.status(403).json({
        error: "UNTRUSTED_ORIGIN",
        message: "Request origin is not allowed.",
      });
    }

    next();
  };
}

module.exports = { requireTrustedOrigin };
