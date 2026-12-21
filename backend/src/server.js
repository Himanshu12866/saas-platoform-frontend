import app from "./app.js";
import connectDB from "./config/db.js";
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
const startServer = async () => {
  try {
    await connectDB();
    await Promise.all([
      User.init(),
      Session.init(),
      Workspace.init(),
      WorkspaceMember.init(),
      Invitation.init(),
      Task.init(),
      Project.init(),
      TaskComment.init(),
      TaskComment.init(),
      TaskActivity.init(),
    ]);
   const server = createServer(app);

initializeSocket(server);

server.listen(env.port, () => {
  console.log(`Server running on port ${env.port}`);
});
    server.on("error", (error) => {
      console.error("HTTP server error:", error.message);
      process.exit(1);
    });
  } catch (error) {
    console.error("Failed to start server:", error.message);
    process.exit(1);
  }
};

startServer();
