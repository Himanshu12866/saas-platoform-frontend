import mongoose from "mongoose";

import {
  TASK_STATUS_VALUES,
} from "../../../constants/task.js";

export const TASK_ACTIVITY = Object.freeze({
  TASK_CREATED: "TASK_CREATED",
  TASK_UPDATED: "TASK_UPDATED",
  TASK_STATUS_CHANGED: "TASK_STATUS_CHANGED",
  TASK_REORDERED: "TASK_REORDERED",
  TASK_ARCHIVED: "TASK_ARCHIVED",
  TASK_RESTORED: "TASK_RESTORED",
  COMMENT_CREATED: "COMMENT_CREATED",
  COMMENT_UPDATED: "COMMENT_UPDATED",
  COMMENT_DELETED: "COMMENT_DELETED",
});

const activityDetailsSchema = new mongoose.Schema(
  {
    changedFields: {
      type: [String],
      default: undefined,
    },

    fromStatus: {
      type: String,
      enum: TASK_STATUS_VALUES,
    },

    toStatus: {
      type: String,
      enum: TASK_STATUS_VALUES,
    },

    fromAssigneeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
    },

    toAssigneeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
    },

    beforeTaskId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Task",
    },

    commentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "TaskComment",
    },
  },
  {
    _id: false,
  }
);

const activitySchema = new mongoose.Schema(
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

    taskId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Task",
      required: true,
      immutable: true,
    },

    actorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      immutable: true,
    },

    action: {
      type: String,
      enum: Object.values(TASK_ACTIVITY),
      required: true,
      immutable: true,
    },

    details: {
      type: activityDetailsSchema,
      default: () => ({}),
      immutable: true,
    },
  },
  {
    timestamps: {
      createdAt: true,
      updatedAt: false,
    },
  }
);

activitySchema.index({
  workspaceId: 1,
  projectId: 1,
  taskId: 1,
  createdAt: -1,
  _id: -1,
});

const TaskActivity = mongoose.model(
  "TaskActivity",
  activitySchema
);

export default TaskActivity;