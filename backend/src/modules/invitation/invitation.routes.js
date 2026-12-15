import express from "express";

import {
  create,
  getAll,
  accept,
  reject,
  revoke,
} from "./invitation.controller.js";

import { protect } from
  "../../middlewares/auth.middleware.js";

import {
  requireWorkspaceMember,
  requireWorkspaceRole,
} from "../../middlewares/workspace.middleware.js";

import { WORKSPACE_ROLES } from
  "../../constants/roles.js";

const router = express.Router();

const manageInvitations = [
  protect,
  requireWorkspaceMember,
  requireWorkspaceRole(
    WORKSPACE_ROLES.OWNER,
    WORKSPACE_ROLES.ADMIN
  ),
];

router.post(
  "/workspaces/:workspaceId/invitations",
  ...manageInvitations,
  create
);

router.get(
  "/workspaces/:workspaceId/invitations",
  ...manageInvitations,
  getAll
);

router.delete(
  "/workspaces/:workspaceId/invitations/:invitationId",
  ...manageInvitations,
  revoke
);

router.post(
  "/invitations/accept",
  protect,
  accept
);

router.post(
  "/invitations/reject",
  protect,
  reject
);

export default router;