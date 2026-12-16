import mongoose from "mongoose";

import {
  PROJECT_STATUS,
  PROJECT_PRIORITY,
  PROJECT_STATUS_VALUES,
  PROJECT_PRIORITY_VALUES,
} from "../../constants/project.js";

const projectSchema = new mongoose.Schema(
  {
    workspaceId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Workspace",
      required: true,
      immutable: true,
    },

    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 3,
      maxlength: 100,
    },

    key: {
      type: String,
      required: true,
      uppercase: true,
      trim: true,
      match: /^[A-Z][A-Z0-9]{1,9}$/,
      immutable: true,
    },

    description: {
      type: String,
      trim: true,
      maxlength: 1000,
      default: "",
    },

    status: {
      type: String,
      enum: PROJECT_STATUS_VALUES,
      default: PROJECT_STATUS.PLANNED,
    },

    priority: {
      type: String,
      enum: PROJECT_PRIORITY_VALUES,
      default: PROJECT_PRIORITY.MEDIUM,
    },

    dueDate: {
      type: Date,
      default: null,
    },
    taskCounter: {
      type: Number,
      default: 0,
      min: 0,
    },

    taskRevision: {
      type: Number,
      default: 0,
      min: 0,
    },

    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      immutable: true,
    },

    archivedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

// Unique project key within each workspace
projectSchema.index(
  { workspaceId: 1, key: 1 },
  { unique: true }
);

// Efficient workspace project listing
projectSchema.index({
  workspaceId: 1,
  archivedAt: 1,
  createdAt: -1,
});

const Project = mongoose.model(
  "Project",
  projectSchema
);

export default Project;