import express from "express";

import {
    create,
    getAll,
    getById,
    update,
    getMembers,
    remove,
} from "./workspace.controller.js";

import { protect } from
    "../../middlewares/auth.middleware.js";

import {
    requireWorkspaceMember,
    requireWorkspaceRole,
} from "../../middlewares/workspace.middleware.js";

import { WORKSPACE_ROLES } from
    "../../constants/roles.js";
import {
    changeMemberRole,
    deleteMember,
} from "./workspace.controller.js";
import {
    getAnalytics,
} from "./analytics/analytics.controller.js";
const router = express.Router();

// All workspace routes require authentication
router.use(protect);

// Create workspace
router.post("/", create);

// List user's workspaces
router.get("/", getAll);

// Workspace details
router.get(
    "/:workspaceId",
    requireWorkspaceMember,
    getById
);

// Update workspace
router.patch(
    "/:workspaceId",
    requireWorkspaceMember,
    requireWorkspaceRole(
        WORKSPACE_ROLES.OWNER,
        WORKSPACE_ROLES.ADMIN
    ),
    update
);

// Get workspace members
router.get(
    "/:workspaceId/members",
    requireWorkspaceMember,
    getMembers
);
router.patch(
    "/:workspaceId/members/:memberId/role",

    requireWorkspaceMember,

    requireWorkspaceRole(
        WORKSPACE_ROLES.OWNER
    ),

    changeMemberRole
);

router.delete(
    "/:workspaceId/members/:memberId",

    requireWorkspaceMember,

    requireWorkspaceRole(
        WORKSPACE_ROLES.OWNER,
        WORKSPACE_ROLES.ADMIN
    ),

    deleteMember
);
router.get(
    "/:workspaceId/analytics",
    requireWorkspaceMember,
    getAnalytics
);
// Permanently delete a workspace (owner only)
router.delete(
    "/:workspaceId",
    requireWorkspaceMember,
    requireWorkspaceRole(WORKSPACE_ROLES.OWNER),
    remove
);

export default router;
