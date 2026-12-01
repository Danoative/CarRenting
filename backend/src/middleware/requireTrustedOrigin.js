function requireTrustedOrigin(clientOrigin) {
  return (request, response, next) => {
    // Safe requests can continue without changing server data.
    if (["GET", "HEAD", "OPTIONS"].includes(request.method)) {
      return next();
    }

    // Accept state-changing requests only from the configured frontend.
    if (request.get("Origin") !== clientOrigin) {
      return response.status(403).json({
        error: "UNTRUSTED_ORIGIN",
        message: "Request origin is not allowed.",
      });
    }

    next();
  };
}

module.exports = { requireTrustedOrigin };
