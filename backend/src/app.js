import express from "express";
import cors from "cors";
import helmet from "helmet";
import mongoose from "mongoose";
import cookieParser from "cookie-parser";

import { env } from "./config/env.js";
import authRoutes from "./modules/auth/auth.routes.js";

import { errorHandler } from "./middlewares/error.middleware.js";
import workspaceRoutes from "./modules/workspace/workspace.routes.js";
import invitationRoutes from "./modules/invitation/invitation.routes.js";
import projectRoutes from "./modules/project/project.routes.js";
import taskRoutes from "./modules/task/task.routes.js";
const app = express();

// Only trust a proxy count verified for the actual deployment topology.
app.set("trust proxy", env.trustProxyHops || false);
app.disable("x-powered-by");
app.locals.isShuttingDown = false;

app.use(helmet());

app.use(
  cors({
    origin: env.clientUrl,
    credentials: true,
  }),
);

// Do not let browsers or shared caches retain private workspace/API data.
app.use("/api/v1", (req, res, next) => {
  res.set("Cache-Control", "no-store");
  next();
});

// Body parsing limits
app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ extended: true, limit: "100kb", parameterLimit: 100 }));

app.use(cookieParser());

// Health check
app.get("/api/v1/health", (req, res) => {
  const isConnected = mongoose.connection.readyState === 1;

  const ready = isConnected && !app.locals.isShuttingDown;
  res.status(ready ? 200 : 503).json({
    success: ready,
    message: app.locals.isShuttingDown
      ? "Server shutting down"
      : isConnected ? "WorkForge API is running" : "Database unavailable",
    database: isConnected ? "connected" : "disconnected",
    uptime: process.uptime(),
    timestamp: new Date().toISOString(),
  });
});

// Authentication routes
app.use("/api/v1/auth", authRoutes);
app.use("/api/v1/workspaces", workspaceRoutes);
app.use("/api/v1", invitationRoutes);

// Task routes
app.use(
  "/api/v1/workspaces/:workspaceId/projects/:projectId/tasks",
  taskRoutes
);
// New project routes
app.use(
  "/api/v1/workspaces/:workspaceId/projects",
  projectRoutes
);
// Unknown routes
app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: "Route not found",
  });
});

// Global error handler
app.use(errorHandler);

export default app;
