import mongoose from "mongoose";

import {
  TASK_STATUS,
  TASK_PRIORITY,
  TASK_STATUS_VALUES,
  TASK_PRIORITY_VALUES,
} from "../../constants/task.js";

const taskSchema = new mongoose.Schema(
  {
    workspaceId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Workspace",
      required: true,
      immutable: true,
    },

    projectId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Project",
      required: true,
      immutable: true,
    },

    number: {
      type: Number,
      required: true,
      min: 1,
      immutable: true,
    },

    taskKey: {
      type: String,
      required: true,
      immutable: true,
    },

    title: {
      type: String,
      required: true,
      trim: true,
      minlength: 3,
      maxlength: 150,
    },

    description: {
      type: String,
      trim: true,
      maxlength: 3000,
      default: "",
    },

    status: {
      type: String,
      enum: TASK_STATUS_VALUES,
      default: TASK_STATUS.TODO,
    },

    priority: {
      type: String,
      enum: TASK_PRIORITY_VALUES,
      default: TASK_PRIORITY.MEDIUM,
    },

    assigneeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },

    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      immutable: true,
    },

    dueDate: {
      type: Date,
      default: null,
    },
    boardPosition: {
      type: Number,
      default: null,
      min: 1,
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

// Prevent duplicate task numbers within a project
taskSchema.index(
  {
    workspaceId: 1,
    projectId: 1,
    number: 1,
  },
  {
    unique: true,
  }
);

// Efficient project task listing
taskSchema.index({
  workspaceId: 1,
  projectId: 1,
  archivedAt: 1,
  number: -1,
});

// Efficient status-based filtering
taskSchema.index({
  workspaceId: 1,
  projectId: 1,
  archivedAt: 1,
  status: 1,
  boardPosition: 1,
  number: -1,
});

const Task = mongoose.model("Task", taskSchema);

export default Task;