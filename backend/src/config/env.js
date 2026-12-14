import "dotenv/config";

const requiredEnv = [
  "MONGODB_URI",
  "JWT_ACCESS_SECRET",
];

requiredEnv.forEach((key) => {
  if (!process.env[key]) {
    throw new Error(`Missing environment variable: ${key}`);
  }
});

if (process.env.JWT_ACCESS_SECRET.length < 32) {
  throw new Error("JWT secret is too short");
}

export const env = {
  port: Number(process.env.PORT || 5000),
  nodeEnv: process.env.NODE_ENV || "development",
  mongoUri: process.env.MONGODB_URI,

  clientUrl:
    process.env.CLIENT_URL || "http://localhost:3000",

  jwtAccessSecret: process.env.JWT_ACCESS_SECRET,

  jwtAccessExpiry:
    process.env.JWT_ACCESS_EXPIRY || "15m",

  refreshTokenDays:
    Number(process.env.REFRESH_TOKEN_DAYS || 7),
};