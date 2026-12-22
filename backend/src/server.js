import app from "./app.js";
import connectDB, { disconnectDB } from "./config/db.js";
import { env } from "./config/env.js";
import User from "./modules/user/user.model.js";
import Session from "./modules/auth/session.model.js";
import Workspace from "./modules/workspace/workspace.model.js";
import WorkspaceMember from "./modules/workspace/workspaceMember.model.js";
import Invitation from "./modules/invitation/invitation.model.js";
import Project from "./modules/project/project.model.js";
import Task from "./modules/task/task.model.js";
import TaskComment from "./modules/task/comment/comment.model.js";
import TaskActivity from "./modules/task/activity/activity.model.js";
import { createServer } from "node:http";
import { initializeSocket } from "./realtime/socket.js";

// Avoid leaking detailed connection errors into production logs.
const logFailure = (context, error) => {
  if (env.nodeEnv === "production") {
    console.error(context, error?.name || "Error", error?.code || "");
  } else {
    console.error(context, error?.message || "Unknown error");
  }
};

const startServer = async () => {
  try {
    await connectDB();

    // Keep startup index initialization: unique and TTL indexes are important
    // to the existing authentication and workspace workflows.
    await Promise.all([
      User.init(),
      Session.init(),
      Workspace.init(),
      WorkspaceMember.init(),
      Invitation.init(),
      Task.init(),
      Project.init(),
      TaskComment.init(),
      TaskActivity.init(),
    ]);

    const server = createServer(app);
    const io = initializeSocket(server);
    let shuttingDown = false;

    const shutdown = async (signal) => {
      if (shuttingDown) return;
      shuttingDown = true;
      app.locals.isShuttingDown = true;
      console.log(`${signal} received; shutting down gracefully`);

      // Bound shutdown time if an HTTP request or database operation hangs.
      const forceExit = setTimeout(() => {
        console.error("Graceful shutdown timed out");
        process.exit(1);
      }, 15000);
      forceExit.unref();

      try {
        // Socket.IO closes realtime connections AND its attached HTTP server.
        // Wait for the HTTP connections to close before disconnecting MongoDB.
        await new Promise((resolve, reject) => {
          const closing = io.close((error) => {
            if (error) reject(error);
            else resolve();
          });
          closing?.catch?.(reject);
        });
        await disconnectDB();
        clearTimeout(forceExit);
        console.log("WorkForge shutdown complete");
        process.exit(0);
      } catch (error) {
        clearTimeout(forceExit);
        logFailure("Shutdown failed:", error);
        process.exit(1);
      }
    };

    server.on("error", (error) => {
      logFailure("HTTP server error:", error);
      process.exit(1);
    });

    process.once("SIGINT", () => void shutdown("SIGINT"));
    process.once("SIGTERM", () => void shutdown("SIGTERM"));

    server.listen(env.port, () => {
      console.log(`Server running on port ${env.port}`);
    });
  } catch (error) {
    logFailure("Failed to start server:", error);
    process.exit(1);
  }
};

startServer();
