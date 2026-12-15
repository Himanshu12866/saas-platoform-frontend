import mongoose from "mongoose";

import Workspace from "./workspace.model.js";
import WorkspaceMember from "./workspaceMember.model.js";

import ApiError from "../../utils/ApiError.js";
import { WORKSPACE_ROLES } from "../../constants/roles.js";

// Create a new workspace
export const createWorkspace = async (userId, data) => {
  return mongoose.connection.transaction(
    async (session) => {
      const [workspace] = await Workspace.create(
        [
          {
            name: data.name,
            description: data.description,
            createdBy: userId,
          },
        ],
        { session }
      );

      await WorkspaceMember.create(
        [
          {
            workspaceId: workspace._id,
            userId,
            role: WORKSPACE_ROLES.OWNER,
          },
        ],
        { session }
      );

      return {
        ...workspace.toObject(),
        role: WORKSPACE_ROLES.OWNER,
      };
    }
  );
};

// Fetch all workspaces belonging to the current user
export const getUserWorkspaces = async (userId) => {
  const memberships = await WorkspaceMember.find({
    userId,
  })
    .populate("workspaceId")
    .sort({ createdAt: -1 })
    .lean();

  return memberships
    .filter((membership) => membership.workspaceId)
    .map((membership) => ({
      ...membership.workspaceId,
      role: membership.role,
      joinedAt: membership.createdAt,
    }));
};

// Get workspace details
export const getWorkspaceById = async (workspaceId) => {
  const workspace = await Workspace.findById(
    workspaceId
  ).lean();

  if (!workspace) {
    throw new ApiError(404, "Workspace not found");
  }

  return workspace;
};

// Update workspace
export const updateWorkspace = async (
  workspaceId,
  data
) => {
  const workspace = await Workspace.findByIdAndUpdate(
    workspaceId,
    {
      $set: data,
    },
    {
      new: true,
      runValidators: true,
    }
  ).lean();

  if (!workspace) {
    throw new ApiError(404, "Workspace not found");
  }

  return workspace;
};

// Get workspace members
export const getWorkspaceMembers = async (
  workspaceId
) => {
  const members = await WorkspaceMember.find({
    workspaceId,
  })
    .populate("userId", "name email avatar")
    .sort({ createdAt: 1 })
    .lean();

  return members.map((member) => ({
    id: member._id,
    user: member.userId,
    role: member.role,
    joinedAt: member.createdAt,
  }));
};
// Change member role
export const updateMemberRole = async ({
  workspaceId,
  memberId,
  role,
}) => {
  if (!mongoose.isObjectIdOrHexString(memberId)) {
    throw new ApiError(400, "Invalid membership ID");
  }

  if (!["ADMIN", "MEMBER"].includes(role)) {
    throw new ApiError(400, "Invalid role");
  }

  const member = await WorkspaceMember.findOneAndUpdate(
    {
      _id: memberId,
      workspaceId,
      role: {
        $in: [
          WORKSPACE_ROLES.ADMIN,
          WORKSPACE_ROLES.MEMBER,
        ],
      },
    },
    {
      $set: { role },
    },
    {
      new: true,
      runValidators: true,
    }
  ).populate("userId", "name email avatar");

  if (!member) {
    throw new ApiError(
      404,
      "Member not found or role cannot be changed"
    );
  }

  return {
    id: member._id,
    user: member.userId,
    role: member.role,
    joinedAt: member.createdAt,
  };
};

// Remove workspace member
export const removeMember = async ({
  workspaceId,
  memberId,
  requesterId,
  requesterRole,
}) => {
  if (!mongoose.isObjectIdOrHexString(memberId)) {
    throw new ApiError(400, "Invalid membership ID");
  }

  const allowedTargetRoles =
    requesterRole === WORKSPACE_ROLES.OWNER
      ? [
          WORKSPACE_ROLES.ADMIN,
          WORKSPACE_ROLES.MEMBER,
        ]
      : [WORKSPACE_ROLES.MEMBER];

  const member = await WorkspaceMember.findOneAndDelete({
    _id: memberId,
    workspaceId,
    userId: { $ne: requesterId },
    role: { $in: allowedTargetRoles },
  });

  if (!member) {
    throw new ApiError(
      404,
      "Member not found or removal not permitted"
    );
  }
};