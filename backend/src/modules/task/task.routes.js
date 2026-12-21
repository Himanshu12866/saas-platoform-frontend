import express from "express";

import {
  create,
  getAll,
  getOne,
  update,
  changeStatus,
  archive,
  restore,
  remove,
  summary,
  getBoard,
  move,
} from "./task.controller.js";

import {
  protect,
} from "../../middlewares/auth.middleware.js";

import {
  requireWorkspaceMember,
  requireWorkspaceRole,
} from "../../middlewares/workspace.middleware.js";

import {
  WORKSPACE_ROLES,
} from "../../constants/roles.js";
import commentRoutes from "./comment/comment.routes.js";
import activityRoutes from "./activity/activity.routes.js";
const router = express.Router({
  mergeParams: true,
});

// Authentication and membership required for all routes
router.use(protect);
router.use(requireWorkspaceMember);

const manageTasks = requireWorkspaceRole(
  WORKSPACE_ROLES.OWNER,
  WORKSPACE_ROLES.ADMIN
);

// Create task
router.post("/", manageTasks, create);

// Get tasks
router.get("/", getAll);

// Get summary
router.get("/summary", summary);
router.get("/board", getBoard);
// Get single task
router.get("/:taskId", getOne);

// Update task details
router.patch(
  "/:taskId",
  manageTasks,
  update
);

// Update status
router.patch(
  "/:taskId/status",
  changeStatus
);

// Archive task
router.patch(
  "/:taskId/archive",
  manageTasks,
  archive
);
// Permanently delete only an archived task (owner only)
router.delete(
  "/:taskId",
  requireWorkspaceRole(WORKSPACE_ROLES.OWNER),
  remove
);

// Comment routes
router.use("/:taskId/comments", commentRoutes);
router.use("/:taskId/activity", activityRoutes);
// Restore task
router.patch(
  "/:taskId/restore",
  manageTasks,
  restore
);
router.patch("/:taskId/move", move);
export default router;
