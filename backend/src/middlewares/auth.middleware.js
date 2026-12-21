import jwt from "jsonwebtoken";

import User from "../modules/user/user.model.js";
import ApiError from "../utils/ApiError.js";
import asyncHandler from "../utils/asyncHandler.js";
import { env } from "../config/env.js";

export const protect = asyncHandler(async (req, res, next) => {
  const authHeader = req.headers.authorization;

  if (!authHeader?.startsWith("Bearer ")) {
    throw new ApiError(401, "Authentication required");
  }

  const token = authHeader.split(" ")[1];

  let decoded;

  try {
    decoded = jwt.verify(token, env.jwtAccessSecret, {
      algorithms: ["HS256"],
      issuer: "workforge",
      audience: "workforge-api",
    });
  } catch {
    throw new ApiError(401, "Invalid or expired access token");
  }

  const user = await User.findOne({ _id: decoded.sub, deletedAt: null })
    .select("_id name email avatar");

  if (!user) {
    throw new ApiError(401, "User not found");
  }

  req.user = {
    id: user._id,
    name: user.name,
    email: user.email,
    avatar: user.avatar,
  };

  next();
});
