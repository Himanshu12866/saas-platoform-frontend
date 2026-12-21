import asyncHandler from "../../utils/asyncHandler.js";
import { env } from "../../config/env.js";

import {
  registerSchema,
  loginSchema,
  deleteAccountSchema,
} from "./auth.validation.js";

import {
  registerUser,
  loginUser,
  refreshSession,
  logoutUser,
  deleteAccount,
} from "./auth.service.js";

const cookieOptions = {
  httpOnly: true,
  secure: env.nodeEnv === "production",
  sameSite: "strict",
  path: "/api/v1/auth",
};

const setRefreshCookie = (res, token, expiresAt) => {
  res.cookie("refreshToken", token, {
    ...cookieOptions,
    maxAge: Math.max(0, expiresAt.getTime() - Date.now()),
  });
};

// Register
export const register = asyncHandler(async (req, res) => {
  const data = registerSchema.parse(req.body);

  const user = await registerUser(data);

  res.status(201).json({
    success: true,
    message: "User registered successfully",
    data: user,
  });
});

// Login
export const login = asyncHandler(async (req, res) => {
  const data = loginSchema.parse(req.body);

  const result = await loginUser(data);

  setRefreshCookie(
    res,
    result.refreshToken,
    result.expiresAt
  );

  res.status(200).json({
    success: true,
    message: "Login successful",
    data: {
      user: result.user,
      accessToken: result.accessToken,
    },
  });
});

// Refresh
export const refresh = asyncHandler(async (req, res) => {
  const result = await refreshSession(
    req.cookies.refreshToken
  );

  setRefreshCookie(
    res,
    result.refreshToken,
    result.expiresAt
  );

  res.status(200).json({
    success: true,
    data: {
      user: result.user,
      accessToken: result.accessToken,
    },
  });
});

// Logout
export const logout = asyncHandler(async (req, res) => {
  await logoutUser(req.cookies.refreshToken);

  res.clearCookie("refreshToken", cookieOptions);

  res.status(200).json({
    success: true,
    message: "Logged out successfully",
  });
});

// Current user
export const getMe = asyncHandler(async (req, res) => {
  res.status(200).json({
    success: true,
    data: req.user,
  });
});

export const removeAccount = asyncHandler(async (req, res) => {
  const { password, confirmation } = deleteAccountSchema.parse(req.body);

  const result = await deleteAccount({
    userId: req.user.id,
    password,
    confirmation,
  });

  res.clearCookie("refreshToken", cookieOptions);

  res.status(200).json({
    success: true,
    message: "Account permanently deleted",
    data: result,
  });
});
