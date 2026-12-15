import mongoose from "mongoose";

import {
  WORKSPACE_ROLES,
  WORKSPACE_ROLE_VALUES,
} from "../../constants/roles.js";

const workspaceMemberSchema = new mongoose.Schema(
  {
    workspaceId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Workspace",
      required: true,
    },

    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    role: {
      type: String,
      enum: WORKSPACE_ROLE_VALUES,
      default: WORKSPACE_ROLES.MEMBER,
      required: true,
    },
  },
  {
    timestamps: true,
  }
);

// Prevent duplicate workspace memberships
workspaceMemberSchema.index(
  {
    workspaceId: 1,
    userId: 1,
  },
  {
    unique: true,
  }
);

// Optimize fetching a user's workspaces
workspaceMemberSchema.index({
  userId: 1,
  createdAt: -1,
});

const WorkspaceMember = mongoose.model(
  "WorkspaceMember",
  workspaceMemberSchema
);

export default WorkspaceMember;