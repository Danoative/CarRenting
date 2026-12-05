const express = require("express");
const {
  getMe,
  register,
  logout,
  login,
} = require("../controllers/userController");
const { requireSession } = require("../middleware/requireSession");

const { loginRateLimit } = require("../middleware/loginRateLimit");

const router = express.Router();

// The application mounts this router at /api
router.get("/me", requireSession, getMe);

router.post("/auth/register", register);
router.post("/auth/login", loginRateLimit, login);
router.post("/auth/logout", requireSession, logout);

module.exports = router;
