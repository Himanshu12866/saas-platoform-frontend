import mongoose from "mongoose";
import crypto from "node:crypto";

import Invitation from "./invitation.model.js";
import { lockWorkspaceForWrite } from "../workspace/workspace.writeGuard.js";
import { lockActiveUserForWrite } from "../user/user.writeGuard.js";
import WorkspaceMember from
  "../workspace/workspaceMember.model.js";
import User from "../user/user.model.js";

import ApiError from "../../utils/ApiError.js";
import { publishWorkspaceChanged } from "../../realtime/socket.js";
import { hashToken } from "../../utils/token.js";
import { env } from "../../config/env.js";
import { WORKSPACE_ROLES } from "../../constants/roles.js";

// Create invitation
export const createInvitation = async ({
  workspaceId,
  invitedBy,
  inviterRole,
  email,
  role,
}) => {
  if (
    inviterRole === WORKSPACE_ROLES.ADMIN &&
    role !== WORKSPACE_ROLES.MEMBER
  ) {
    throw new ApiError(
      403,
      "Admins can only invite members"
    );
  }

  // Acquire the workspace's write guard before creating a child invite.
  return mongoose.connection.transaction(async (session) => {
    const invitedUser = await User.findOne({ email, deletedAt: null })
      .select("_id")
      .session(session)
      .lean();

    if (!invitedUser) {
      throw new ApiError(404, "The invited user must register first");
    }

    // Lock both identities in stable order before locking the workspace.
    // No invite may be created for/from a user whose account is deleted.
    const userIds = [...new Set([
      String(invitedBy),
      String(invitedUser._id),
    ])].sort();

    for (const userId of userIds) {
      await lockActiveUserForWrite(userId, session);
    }

    await lockWorkspaceForWrite(workspaceId, session);

    const existingMember = await WorkspaceMember.exists({
      workspaceId,
      userId: invitedUser._id,
    }).session(session);

    if (existingMember) {
      throw new ApiError(409, "User is already a workspace member");
    }

    // Remove expired invitations that TTL has not cleaned up.
    await Invitation.deleteOne({
      workspaceId,
      email,
      expiresAt: { $lte: new Date() },
    }, { session });

    const existingInvitation = await Invitation.exists({
      workspaceId,
      email,
    }).session(session);

    if (existingInvitation) {
      throw new ApiError(409, "A pending invitation already exists");
    }

    const token = crypto.randomBytes(48).toString("base64url");
    const expiresAt = new Date(Date.now() + 48 * 60 * 60 * 1000);

    const [invitation] = await Invitation.create([{
      workspaceId,
      invitedBy,
      invitedUserId: invitedUser._id,
      email,
      role,
      tokenHash: hashToken(token),
      expiresAt,
    }], { session });

    return {
      id: invitation._id,
      email: invitation.email,
      role: invitation.role,
      expiresAt: invitation.expiresAt,
      invitationLink: `${env.clientUrl}/invite#token=${token}`,
    };
  });
};

// List pending invitations
export const getInvitations = async (workspaceId) => {
  return Invitation.find({
    workspaceId,
    expiresAt: { $gt: new Date() },
  })
    .select("email role invitedBy expiresAt createdAt")
    .populate("invitedBy", "name email")
    .sort({ createdAt: -1 })
    .lean();
};

// Accept invitation
export const acceptInvitation = async (user, token) => {
  const result = await mongoose.connection.transaction(
    async (session) => {
      const activeUser = await lockActiveUserForWrite(user.id, session);
      const filter = {
        tokenHash: hashToken(token),
        invitedUserId: user.id,
        email: activeUser.email.toLowerCase(),
        expiresAt: { $gt: new Date() },
      };

      const pending = await Invitation.findOne(filter).session(session);
      if (!pending) {
        throw new ApiError(404, "Invalid, expired or unauthorized invitation");
      }

      // Lock the parent BEFORE consuming the invitation or creating a member.
      // A conflicting workspace deletion causes MongoDB to retry or reject.
      const workspace = await lockWorkspaceForWrite(pending.workspaceId, session);

      const invitation = await Invitation.findOneAndDelete({
        ...filter,
        _id: pending._id,
        workspaceId: pending.workspaceId,
        expiresAt: { $gt: new Date() },
      }, { session });

      if (!invitation) {
        throw new ApiError(404, "Invalid, expired or unauthorized invitation");
      }

      const existingMember = await WorkspaceMember.findOne({
        workspaceId: invitation.workspaceId,
        userId: user.id,
      }).session(session);

      if (existingMember) {
        throw new ApiError(
          409,
          "You are already a workspace member"
        );
      }

      await WorkspaceMember.create(
        [
          {
            workspaceId: invitation.workspaceId,
            userId: user.id,
            role: invitation.role,
          },
        ],
        { session }
      );

      return {
        workspaceId: workspace._id,
        workspaceName: workspace.name,
        role: invitation.role,
      };
    }
  );

  // Notify only after the membership transaction has committed.
  await publishWorkspaceChanged(result.workspaceId);
  return result;
};

// Reject invitation
export const rejectInvitation = async (user, token) => {
  const invitation = await Invitation.findOneAndDelete({
    tokenHash: hashToken(token),
    invitedUserId: user.id,
    email: user.email.toLowerCase(),
    expiresAt: { $gt: new Date() },
  });

  if (!invitation) {
    throw new ApiError(
      404,
      "Invalid, expired or unauthorized invitation"
    );
  }
};

// Revoke invitation
export const revokeInvitation = async ({
  workspaceId,
  invitationId,
  requesterRole,
}) => {
  if (!mongoose.isObjectIdOrHexString(invitationId)) {
    throw new ApiError(400, "Invalid invitation ID");
  }

  const filter = {
    _id: invitationId,
    workspaceId,
  };

  // Admins cannot revoke admin invitations
  if (requesterRole === WORKSPACE_ROLES.ADMIN) {
    filter.role = WORKSPACE_ROLES.MEMBER;
  }

  const invitation = await Invitation.findOneAndDelete(
    filter
  );

  if (!invitation) {
    throw new ApiError(
      404,
      "Invitation not found or action not permitted"
    );
  }
};
