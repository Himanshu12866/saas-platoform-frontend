import mongoose from "mongoose";

import WorkspaceMember from
  "../modules/workspace/workspaceMember.model.js";

import ApiError from "../utils/ApiError.js";
import asyncHandler from "../utils/asyncHandler.js";

// Verify workspace membership
export const requireWorkspaceMember = asyncHandler(
  async (req, res, next) => {
    const { workspaceId } = req.params;

    if (!req.user?.id) {
      throw new ApiError(401, "Authentication required");
    }

    if (!mongoose.isObjectIdOrHexString(workspaceId)) {
      throw new ApiError(400, "Invalid workspace ID");
    }

    const membership = await WorkspaceMember.findOne({
      workspaceId,
      userId: req.user.id,
    }).lean();

    if (!membership) {
      throw new ApiError(404, "Workspace not found");
    }

    req.workspace = {
      id: membership.workspaceId,
      membershipId: membership._id,
      role: membership.role,
    };

    next();
  }
);

// Verify workspace-level permissions
export const requireWorkspaceRole = (...allowedRoles) => {
  return (req, res, next) => {
    if (
      !req.workspace ||
      !allowedRoles.includes(req.workspace.role)
    ) {
      return next(
        new ApiError(
          403,
          "You do not have permission to perform this action"
        )
      );
    }

    next();
  };
};