import bcrypt from "bcryptjs";
import crypto from "node:crypto";
import mongoose from "mongoose";

import User from "../user/user.model.js";
import Session from "./session.model.js";
import WorkspaceMember from "../workspace/workspaceMember.model.js";
import Invitation from "../invitation/invitation.model.js";
import { WORKSPACE_ROLES } from "../../constants/roles.js";
import { lockActiveUserForWrite } from "../user/user.writeGuard.js";
import {
  publishAccountDeleted,
  publishWorkspaceChanged,
} from "../../realtime/socket.js";

import ApiError from "../../utils/ApiError.js";
import { env } from "../../config/env.js";

import {
  generateAccessToken,
  generateRefreshToken,
  hashToken,
} from "../../utils/token.js";

const publicUser = (user) => ({
  id: user._id,
  name: user.name,
  email: user.email,
  avatar: user.avatar,
});

// Register user
export const registerUser = async ({
  name,
  email,
  password,
}) => {
  const existingUser = await User.findOne({ email });

  if (existingUser) {
    throw new ApiError(409, "Email already registered");
  }

  const passwordHash = await bcrypt.hash(password, 12);

  const user = await User.create({
    name,
    email,
    passwordHash,
  });

  return publicUser(user);
};

// Login user
export const loginUser = async ({ email, password }) => {
  const user = await User.findOne({ email, deletedAt: null })
    .select("+passwordHash");

  if (!user) {
    throw new ApiError(401, "Invalid email or password");
  }

  const isPasswordValid = await bcrypt.compare(
    password,
    user.passwordHash
  );

  if (!isPasswordValid) {
    throw new ApiError(401, "Invalid email or password");
  }

  const accessToken = generateAccessToken(user._id);

  const refreshToken = generateRefreshToken();

  const expiresAt = new Date(
    Date.now() +
      env.refreshTokenDays * 24 * 60 * 60 * 1000
  );

  const activeUser = await mongoose.connection.transaction(async (session) => {
    const current = await lockActiveUserForWrite(
      user._id,
      session,
      { includePasswordHash: true }
    );

    // Do not issue a session based on credentials that changed during login.
    if (current.passwordHash !== user.passwordHash) {
      throw new ApiError(401, "Invalid email or password");
    }

    await Session.create([{
      userId: current._id,
      tokenHash: hashToken(refreshToken),
      expiresAt,
    }], { session });

    return current;
  });

  return {
    user: publicUser(activeUser),
    accessToken,
    refreshToken,
    expiresAt,
  };
};

// Refresh authentication session
export const refreshSession = async (refreshToken) => {
  if (!refreshToken) {
    throw new ApiError(401, "Refresh token missing");
  }

  const newRefreshToken = generateRefreshToken();

  const session = await Session.findOneAndUpdate(
    {
      tokenHash: hashToken(refreshToken),
      expiresAt: { $gt: new Date() },
    },
    {
      $set: {
        tokenHash: hashToken(newRefreshToken),
      },
    },
    { new: true }
  );

  if (!session) {
    throw new ApiError(401, "Invalid or expired session");
  }

  const user = await User.findOne({ _id: session.userId, deletedAt: null });

  if (!user) {
    await Session.deleteOne({ _id: session._id });

    throw new ApiError(401, "User no longer exists");
  }

  return {
    accessToken: generateAccessToken(user._id),
    refreshToken: newRefreshToken,
    expiresAt: session.expiresAt,
    user: publicUser(user),
  };
};

// Logout user
export const logoutUser = async (refreshToken) => {
  if (refreshToken) {
    await Session.deleteOne({
      tokenHash: hashToken(refreshToken),
    });
  }
};

// Delete the account identity while preserving historical author references.
export const deleteAccount = async ({ userId, password, confirmation }) => {
  if (confirmation !== "DELETE") {
    throw new ApiError(400, "Type DELETE to confirm account deletion");
  }

  // Verify the password outside the transaction; recheck its hash under lock.
  const user = await User.findOne({ _id: userId, deletedAt: null })
    .select("+passwordHash");

  if (!user) {
    throw new ApiError(401, "Account is no longer active");
  }

  if (!await bcrypt.compare(password, user.passwordHash)) {
    // 403 deliberately avoids triggering the client's 401 token-refresh flow.
    throw new ApiError(403, "Incorrect current password");
  }

  // Use a random, unlinkable synthetic address to satisfy the unique email
  // index without reserving the original email or preserving personal data.
  const replacementEmail = `deleted-${crypto.randomUUID()}@deleted.invalid`;
  const replacementHash = await bcrypt.hash(crypto.randomBytes(32).toString("base64url"), 12);

  const result = await mongoose.connection.transaction(
    async (session) => {
      const current = await lockActiveUserForWrite(
        userId, session, { includePasswordHash: true }
      );

      if (current.passwordHash !== user.passwordHash) {
        throw new ApiError(409, "Credentials changed; verify your current password again");
      }

      // Creating a new owned workspace uses the same user write guard.
      const ownedWorkspace = await WorkspaceMember.exists({
        userId,
        role: WORKSPACE_ROLES.OWNER,
      }).session(session);

      if (ownedWorkspace) {
        throw new ApiError(
          409,
          "Delete all workspaces you own before deleting your account"
        );
      }

      const memberships = await WorkspaceMember.find({ userId })
        .select("workspaceId")
        .session(session)
        .lean();

      const invitations = await Invitation.deleteMany({
        $or: [
          { invitedBy: userId },
          { invitedUserId: userId },
          { email: current.email },
        ],
      }, { session });

      const removedMemberships = await WorkspaceMember.deleteMany(
        { userId },
        { session }
      );

      const sessions = await Session.deleteMany({ userId }, { session });

      const deletedUser = await User.findOneAndUpdate(
        { _id: userId, deletedAt: null },
        {
          $set: {
            name: "Deleted user",
            email: replacementEmail,
            passwordHash: replacementHash,
            avatar: null,
            deletedAt: new Date(),
          },
        },
        { new: true, session, runValidators: true }
      );

      if (!deletedUser) {
        throw new ApiError(401, "Account is no longer active");
      }

      return {
        affectedWorkspaceIds: memberships.map((member) => String(member.workspaceId)),
        deletedMemberships: removedMemberships.deletedCount,
        deletedInvitations: invitations.deletedCount,
        revokedSessions: sessions.deletedCount,
      };
    },
    {
      readConcern: { level: "snapshot" },
      writeConcern: { w: "majority" },
    }
  );

  // No deletion event or membership invalidation is published before commit.
  await publishAccountDeleted(userId);
  for (const workspaceId of new Set(result.affectedWorkspaceIds)) {
    await publishWorkspaceChanged(workspaceId);
  }

  return {
    deletedMemberships: result.deletedMemberships,
    deletedInvitations: result.deletedInvitations,
    revokedSessions: result.revokedSessions,
  };
};
