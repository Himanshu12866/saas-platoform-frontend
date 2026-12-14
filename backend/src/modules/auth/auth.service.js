import bcrypt from "bcryptjs";

import User from "../user/user.model.js";
import Session from "./session.model.js";

import ApiError from "../../utils/ApiError.js";
import { env } from "../../config/env.js";

import {
  generateAccessToken,
  generateRefreshToken,
  hashToken,
} from "../../utils/token.js";

const publicUser = (user) => ({
  id: user._id,
  name: user.name,
  email: user.email,
  avatar: user.avatar,
});

// Register user
export const registerUser = async ({
  name,
  email,
  password,
}) => {
  const existingUser = await User.findOne({ email });

  if (existingUser) {
    throw new ApiError(409, "Email already registered");
  }

  const passwordHash = await bcrypt.hash(password, 12);

  const user = await User.create({
    name,
    email,
    passwordHash,
  });

  return publicUser(user);
};

// Login user
export const loginUser = async ({ email, password }) => {
  const user = await User.findOne({ email })
    .select("+passwordHash");

  if (!user) {
    throw new ApiError(401, "Invalid email or password");
  }

  const isPasswordValid = await bcrypt.compare(
    password,
    user.passwordHash
  );

  if (!isPasswordValid) {
    throw new ApiError(401, "Invalid email or password");
  }

  const accessToken = generateAccessToken(user._id);

  const refreshToken = generateRefreshToken();

  const expiresAt = new Date(
    Date.now() +
      env.refreshTokenDays * 24 * 60 * 60 * 1000
  );

  await Session.create({
    userId: user._id,
    tokenHash: hashToken(refreshToken),
    expiresAt,
  });

  return {
    user: publicUser(user),
    accessToken,
    refreshToken,
    expiresAt,
  };
};

// Refresh authentication session
export const refreshSession = async (refreshToken) => {
  if (!refreshToken) {
    throw new ApiError(401, "Refresh token missing");
  }

  const newRefreshToken = generateRefreshToken();

  const session = await Session.findOneAndUpdate(
    {
      tokenHash: hashToken(refreshToken),
      expiresAt: { $gt: new Date() },
    },
    {
      $set: {
        tokenHash: hashToken(newRefreshToken),
      },
    },
    { new: true }
  );

  if (!session) {
    throw new ApiError(401, "Invalid or expired session");
  }

  const user = await User.findById(session.userId);

  if (!user) {
    await Session.deleteOne({ _id: session._id });

    throw new ApiError(401, "User no longer exists");
  }

  return {
    accessToken: generateAccessToken(user._id),
    refreshToken: newRefreshToken,
    expiresAt: session.expiresAt,
    user: publicUser(user),
  };
};

// Logout user
export const logoutUser = async (refreshToken) => {
  if (refreshToken) {
    await Session.deleteOne({
      tokenHash: hashToken(refreshToken),
    });
  }
};