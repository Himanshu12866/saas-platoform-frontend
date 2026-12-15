import express from "express";

import {
  create,
  getAll,
  getOne,
  update,
  archive,
  restore,
} from "./project.controller.js";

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

const router = express.Router({
  mergeParams: true,
});

// All project routes require authentication
// and workspace membership
router.use(protect);
router.use(requireWorkspaceMember);

const manageProjects = requireWorkspaceRole(
  WORKSPACE_ROLES.OWNER,
  WORKSPACE_ROLES.ADMIN
);

// Create project
router.post(
  "/",
  manageProjects,
  create
);

// Get all projects
router.get("/", getAll);

// Get single project
router.get("/:projectId", getOne);

// Update project
router.patch(
  "/:projectId",
  manageProjects,
  update
);

// Archive project
router.patch(
  "/:projectId/archive",
  manageProjects,
  archive
);

// Restore project
router.patch(
  "/:projectId/restore",
  manageProjects,
  restore
);

export default router;