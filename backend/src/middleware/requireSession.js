const { getSession } = require("../auth/session");

async function requireSession(request, response, next) {
  try {
    // Look up the active session from the request cookie.
    const session = await getSession(request);

    if (!session) {
      return response.status(401).json({
        error: "UNAUTHORIZED",
        message: "Please log in.",
      });
    }

    // Make the session available to the next handler.
    request.session = session;
    next();
  } catch (error) {
    next(error);
  }
}

module.exports = { requireSession };
