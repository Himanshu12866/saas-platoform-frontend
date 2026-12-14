import jwt from "jsonwebtoken";
import crypto from "node:crypto";
import { env } from "../config/env.js";

export const generateAccessToken = (userId) => {
  return jwt.sign(
    {},
    env.jwtAccessSecret,
    {
      subject: userId.toString(),
      expiresIn: env.jwtAccessExpiry,
      algorithm: "HS256",
      issuer: "workforge",
      audience: "workforge-api",
    }
  );
};

export const generateRefreshToken = () => {
  return crypto.randomBytes(48).toString("base64url");
};

export const hashToken = (token) => {
  return crypto
    .createHash("sha256")
    .update(token)
    .digest("hex");
};