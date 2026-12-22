import "dotenv/config";

const required = (key) => {
  const value = process.env[key];
  if (!value || !value.trim()) {
    throw new Error(`Missing environment variable: ${key}`);
  }
  return value;
};

const integer = (key, fallback, min, max) => {
  const raw = process.env[key] ?? String(fallback);
  if (!/^\d+$/.test(raw)) {
    throw new Error(`Invalid ${key}: expected a whole number`);
  }

  const value = Number(raw);
  if (!Number.isSafeInteger(value) || value < min || value > max) {
    throw new Error(`Invalid ${key}: expected a number from ${min} to ${max}`);
  }
  return value;
};

const nodeEnv = process.env.NODE_ENV ?? "development";
if (!["development", "production", "test"].includes(nodeEnv)) {
  throw new Error("NODE_ENV must be development, production or test");
}

const mongoUri = required("MONGODB_URI");
if (!/^mongodb(?:\+srv)?:\/\//.test(mongoUri)) {
  throw new Error("MONGODB_URI must be a MongoDB connection URI");
}

const jwtAccessSecret = required("JWT_ACCESS_SECRET");
if (jwtAccessSecret.trim().length < 32) {
  throw new Error("JWT secret is too short");
}

// Use an origin, not a path or trailing slash, because both HTTP auth
// routes and the existing Socket.IO handshake compare the exact value.
const clientUrl = nodeEnv === "production"
  ? required("CLIENT_URL")
  : process.env.CLIENT_URL ?? "http://localhost:3000";

let clientOrigin;
try {
  clientOrigin = new URL(clientUrl);
} catch {
  throw new Error("CLIENT_URL must be a valid HTTP(S) origin");
}

if (!["http:", "https:"].includes(clientOrigin.protocol) ||
    clientOrigin.origin !== clientUrl ||
    clientOrigin.username ||
    clientOrigin.password) {
  throw new Error("CLIENT_URL must be an HTTP(S) origin without a trailing slash or path");
}
if (nodeEnv === "production" && clientOrigin.protocol !== "https:") {
  throw new Error("Production CLIENT_URL must use HTTPS");
}

// Explicit units prevent accidentally interpreting a bare string as milliseconds.
// Short-lived JWTs also keep Socket.IO's existing expiry timer in a safe range.
const jwtAccessExpiry = process.env.JWT_ACCESS_EXPIRY ?? "15m";
const duration = /^([1-9]\d*)([smhd])$/.exec(jwtAccessExpiry);
const seconds = duration
  ? Number(duration[1]) * { s: 1, m: 60, h: 3600, d: 86400 }[duration[2]]
  : NaN;
if (!Number.isSafeInteger(seconds) || seconds > 86400) {
  throw new Error("JWT_ACCESS_EXPIRY must specify 1s to 24h, e.g. 15m");
}

export const env = {
  port: integer("PORT", 5000, 1, 65535),
  nodeEnv,
  mongoUri,
  clientUrl,
  jwtAccessSecret,
  jwtAccessExpiry,
  refreshTokenDays: integer("REFRESH_TOKEN_DAYS", 7, 1, 365),
  trustProxyHops: integer("TRUST_PROXY_HOPS", 0, 0, 10),
};
