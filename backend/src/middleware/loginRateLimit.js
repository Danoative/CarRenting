const WINDOW_MS = 15 * 60 * 1000; // 15 minutes
const MAX_ATTEMPTS = 10;

// Store the attempt count and window expiry for each IP address.
const attemptsByIp = new Map();

function loginRateLimit(request, response, next) {
  const now = Date.now();
  const ip = request.ip;

  // Remove expired entries so they do not accumulate indefinitely.
  for (const [storedIp, entry] of attemptsByIp) {
    if (entry.expiresAt <= now) {
      attemptsByIp.delete(storedIp);
    }
  }

  let entry = attemptsByIp.get(ip);

  if (!entry) {
    entry = { count: 0, expiresAt: now + WINDOW_MS };
    attemptsByIp.set(ip, entry);
  }

  if (entry.count >= MAX_ATTEMPTS) {
    // Tell the client how many seconds remain until the window resets.
    const retryAfter = Math.ceil((entry.expiresAt - now) / 1000);
    response.setHeader("Retry-After", retryAfter);

    return response.status(429).json({
      error: "TOO_MANY_REQUESTS",
      message: `Too many login attempts. Please try again in ${retryAfter} seconds.`,
    });
  }

  entry.count += 1;
  next();
}

module.exports = { loginRateLimit };
