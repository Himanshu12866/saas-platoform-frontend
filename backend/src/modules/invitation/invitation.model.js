import mongoose from "mongoose";
import { WORKSPACE_ROLES } from "../../constants/roles.js";

const invitationSchema = new mongoose.Schema(
  {
    workspaceId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Workspace",
      required: true,
    },

    invitedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    invitedUserId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    email: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
    },

    role: {
      type: String,
      enum: [
        WORKSPACE_ROLES.ADMIN,
        WORKSPACE_ROLES.MEMBER,
      ],
      default: WORKSPACE_ROLES.MEMBER,
    },

    tokenHash: {
      type: String,
      required: true,
      unique: true,
      select: false,
    },

    expiresAt: {
      type: Date,
      required: true,
    },
  },
  {
    timestamps: true,
  }
);

// Prevent duplicate pending invitations
invitationSchema.index(
  { workspaceId: 1, email: 1 },
  { unique: true }
);

// Automatically delete expired invitations
invitationSchema.index(
  { expiresAt: 1 },
  { expireAfterSeconds: 0 }
);

const Invitation = mongoose.model(
  "Invitation",
  invitationSchema
);

export default Invitation;