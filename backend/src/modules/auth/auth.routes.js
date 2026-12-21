import express from "express";
import { rateLimit } from "express-rate-limit";

import {
  register,
  login,
  refresh,
  logout,
  getMe,
  removeAccount,
} from "./auth.controller.js";

import { protect } from "../../middlewares/auth.middleware.js";
import ApiError from "../../utils/ApiError.js";
import { env } from "../../config/env.js";

const router = express.Router();

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: true,
  legacyHeaders: false,

  message: {
    success: false,
    message: "Too many attempts. Please try again later.",
  },
});

const verifyOrigin = (req, res, next) => {
  if (req.get("origin") !== env.clientUrl) {
    return next(new ApiError(403, "Invalid request origin"));
  }

  next();
};

router.use((req, res, next) => {
  res.set("Cache-Control", "no-store");
  next();
});

router.post("/register", verifyOrigin, authLimiter, register);

router.post("/login", verifyOrigin, authLimiter, login);

router.post("/refresh", verifyOrigin, refresh);

router.post("/logout", verifyOrigin, logout);

router.get("/me", protect, getMe);

// Password-protected account deletion over the authenticated API.
router.delete("/me", verifyOrigin, authLimiter, protect, removeAccount);

export default router;
