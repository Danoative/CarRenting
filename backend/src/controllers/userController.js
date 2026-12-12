const { createSession, revokeSession } = require("../auth/session");
const { createHash, randomBytes } = require("node:crypto");

const { findUserByEmail, createUser } = require("../models/userModel");
const { hashPassword, verifyPassword } = require("../auth/password");

const SESSION_AGE_SECONDS = 8 * 60 * 60;

function sessionCookieOptions(path) {
  return {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path,
  };
}

function setSessionCookie(response, token) {
  response.clearCookie("velora_session", sessionCookieOptions("/api"));
  response.cookie("velora_session", token, {
    ...sessionCookieOptions("/"),
    maxAge: SESSION_AGE_SECONDS * 1000,
  });
}

function clearSessionCookies(response) {
  response.clearCookie("velora_session", sessionCookieOptions("/"));
  response.clearCookie("velora_session", sessionCookieOptions("/api"));
}

async function getMe(request, response) {
  try {
    const session = request.session;

    // Return only the account fields needed by the frontend.
    return response.status(200).json({
      id: session.id,
      name: session.full_name,
      email: session.email,
      phone: session.phone,
      role: session.role,
    });
  } catch (error) {
    console.error("Could not load session:", error);

    return response.status(500).json({
      error: "DATABASE_ERROR",
      message: "Could not load the session.",
    });
  }
}

async function register(request, response) {
  const { name, email, phone, password } = request.body ?? {};

  // Validate the fields before using string methods or saving data.
  if (
    typeof name !== "string" ||
    typeof email !== "string" ||
    typeof phone !== "string" ||
    typeof password !== "string"
  ) {
    return response.status(400).json({
      error: "INVALID_INPUT",
      message: "Name, email, phone, and password are required.",
    });
  }

  const cleanName = name.trim();
  const cleanEmail = email.trim().toLowerCase();
  const cleanPhone = phone.trim();

  if (password.length < 8 || Buffer.byteLength(password, "utf8") > 72) {
    return response.status(400).json({
      error: "INVALID_PASSWORD",
      message: "Password must be at least 8 characters and no more than 72 bytes.",
    });
  }

  // Keep values within the limits of the users table and bcrypt.
  if (
    !cleanName ||
    cleanName.length > 120 ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail) ||
    cleanEmail.length > 190 ||
    !cleanPhone ||
    cleanPhone.length > 30
  ) {
    return response.status(400).json({
      error: "INVALID_INPUT",
      message: "Check your name, email, phone, and password.",
    });
  }

  try {
    const passwordHash = await hashPassword(password);

    const userId = await createUser({
      name: cleanName,
      email: cleanEmail,
      phone: cleanPhone,
      passwordHash,
    });

    const token = randomBytes(32).toString("base64url");
    const tokenHash = createHash("sha256").update(token).digest("hex");
    await createSession(userId, tokenHash);
    setSessionCookie(response, token);

    // Return only the fields needed by the frontend
    return response.status(201).json({
      id: userId,
      name: cleanName,
      email: cleanEmail,
      phone: cleanPhone,
      role: "USER",
    });
  } catch (error) {
    if (error.code === "ER_DUP_ENTRY") {
      return response.status(409).json({
        error: "DUPLICATE_USER",
        message:
          "The account could not be created beacause a value is already in use.",
      });
    }

    console.error("Registration failed:", error.code || error.message);

    return response.status(500).json({
      error: "DATABASE_ERROR",
      message: "Could not create the accound.",
    });
  }
}

async function login(request, response) {
  const { email, password } = request.body ?? {};

  // Reject missing or unsupported credential values.
  if (typeof email !== "string" || typeof password !== "string") {
    return response.status(400).json({
      error: "INVALID_INPUT",
      message: "Email and password are required.",
    });
  }

  const cleanEmail = email.trim().toLowerCase();

  // Keep input within the limits used during registration.
  if (
    !cleanEmail ||
    cleanEmail.length > 190 ||
    !password ||
    Buffer.byteLength(password, "utf8") > 72
  ) {
    return response.status(400).json({
      error: "INVALID_INPUT",
      message: "Check your email and password",
    });
  }

  try {
    const user = await findUserByEmail(cleanEmail);

    // Return the same error for an unknown email and an incorrect password.
    if (!user || !(await verifyPassword(password, user.password_hash))) {
      return response.status(401).json({
        error: "INVALID_CREDENTIALS",
        message: "Invalid email or password.",
      });
    }
    if (user.is_disabled) {
      return response.status(403).json({ error: "ACCOUNT_DISABLED", message: "This account has been disabled. Contact an administrator." });
    }

    const token = randomBytes(32).toString("base64url");
    const tokenHash = createHash("sha256").update(token).digest("hex");

    await createSession(user.id, tokenHash);
    setSessionCookie(response, token);

    // Return account fields without the password hash.
    return response.status(200).json({
      id: user.id,
      name: user.full_name,
      email: user.email,
      phone: user.phone,
      role: user.role,
    });
  } catch (error) {
    console.error("Login failed: ", error.code || error.message);

    return response.status(500).json({
      error: "DATABASE_ERROR",
      message: "Could not log in",
    });
  }
}

async function logout(request, response, next) {
  try {
    const session = request.session;

    await revokeSession(session.session_id);

    // Clear the login cookie using its original name and path.
    clearSessionCookies(response);

    return response.status(204).end();
  } catch (error) {
    next(error);
  }
}

module.exports = {
  getMe,
  logout,
  login,
  register,
};
