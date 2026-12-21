import mongoose from "mongoose";

import Workspace from "./workspace.model.js";
import { lockActiveUserForWrite } from "../user/user.writeGuard.js";
import WorkspaceMember from "./workspaceMember.model.js";
import Project from "../project/project.model.js";
import Task from "../task/task.model.js";
import TaskComment from "../task/comment/comment.model.js";
import TaskActivity from "../task/activity/activity.model.js";
import Invitation from "../invitation/invitation.model.js";

import ApiError from "../../utils/ApiError.js";
import {
  publishWorkspaceChanged,
  publishWorkspaceDeleted,
} from "../../realtime/socket.js";
import { WORKSPACE_ROLES } from "../../constants/roles.js";

// Create a new workspace
export const createWorkspace = async (userId, data) => {
  return mongoose.connection.transaction(
    async (session) => {
      // Serialize creation of owned workspaces against owner account deletion.
      await lockActiveUserForWrite(userId, session);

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

  await publishWorkspaceChanged(workspaceId);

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

  await publishWorkspaceChanged(workspaceId);
};


// Permanently delete an entire workspace. Personal user accounts are not touched.
export const deleteWorkspacePermanently = async ({
  workspaceId,
  requesterId,
  requesterRole,
  confirmation,
}) => {
  if (requesterRole !== WORKSPACE_ROLES.OWNER) {
    throw new ApiError(403, "Only the workspace owner can delete the workspace");
  }

  if (!mongoose.isObjectIdOrHexString(workspaceId)) {
    throw new ApiError(400, "Invalid workspace ID");
  }

  const result = await mongoose.connection.transaction(
    async (session) => {
      // Recheck the OWNER membership in this transaction.
      const ownerMembership = await WorkspaceMember.exists({
        workspaceId,
        userId: requesterId,
        role: WORKSPACE_ROLES.OWNER,
      }).session(session);

      if (!ownerMembership) {
        throw new ApiError(403, "Only the workspace owner can delete the workspace");
      }

      const workspace = await Workspace.findById(workspaceId).session(session);
      if (!workspace) {
        throw new ApiError(404, "Workspace not found");
      }

      // Enforce the exact workspace name server-side, not just in React.
      if (typeof confirmation !== "string" || confirmation !== workspace.name) {
        throw new ApiError(400, "Type the exact workspace name to confirm deletion");
      }

      // Parent write conflicts with same-transaction child creation guards.
      const removed = await Workspace.findOneAndDelete(
        { _id: workspaceId },
        { session }
      );

      if (!removed) {
        throw new ApiError(404, "Workspace not found");
      }

      const scope = { workspaceId };

      // Delete projects first. Task/comment mutations acquire their project
      // document as a write guard, so they conflict with project deletion.
      const projects = await Project.deleteMany(scope, { session });
      const comments = await TaskComment.deleteMany(scope, { session });
      const activities = await TaskActivity.deleteMany(scope, { session });
      const tasks = await Task.deleteMany(scope, { session });
      const invitations = await Invitation.deleteMany(scope, { session });
      const memberships = await WorkspaceMember.deleteMany(scope, { session });

      return {
        id: String(removed._id),
        deletedProjects: projects.deletedCount,
        deletedTasks: tasks.deletedCount,
        deletedComments: comments.deletedCount,
        deletedActivities: activities.deletedCount,
        deletedInvitations: invitations.deletedCount,
        deletedMemberships: memberships.deletedCount,
      };
    },
    {
      readConcern: { level: "snapshot" },
      writeConcern: { w: "majority" },
    }
  );

  // No room notification until all owned data and membership changes commit.
  await publishWorkspaceDeleted(workspaceId);
  return result;
};
