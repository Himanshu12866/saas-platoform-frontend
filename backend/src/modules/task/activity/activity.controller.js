import asyncHandler from "../../../utils/asyncHandler.js";

import {
  listActivitySchema,
} from "./activity.validation.js";

import {
  getTaskActivities,
} from "./activity.service.js";

export const getAll = asyncHandler(
  async (req, res) => {
    const result = await getTaskActivities({
      workspaceId: req.workspace.id,
      projectId: req.params.projectId,
      taskId: req.params.taskId,
      query: listActivitySchema.parse(req.query),
    });

    res.status(200).json({
      success: true,
      count: result.activities.length,
      data: result.activities,
      pagination: result.pagination,
    });
  }
);