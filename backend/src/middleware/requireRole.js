function requireRole(...roles) {
  return (request, response, next) => {
    // The session middleware must run before the role check.
    if (!request.session) {
      return response.status(401).json({
        error: "UNAUTHORIZED",
        message: "Please log in.",
      });
    }

    // Allow access only when the stored account role matches.
    if (!roles.includes(request.session.role)) {
      return response.status(403).json({
        error: "FORBIDDEN",
        message: "You do not have permission to access this resource.",
      });
    }

    next();
  };
}

module.exports = { requireRole };
