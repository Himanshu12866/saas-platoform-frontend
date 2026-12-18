import TaskActivity from "./activity.model.js";

import {
  getTaskById,
} from "../task.service.js";

export const getTaskActivities = async ({
  workspaceId,
  projectId,
  taskId,
  query,
}) => {
  // Verify task scope and existence
  await getTaskById(
    workspaceId,
    projectId,
    taskId
  );

  const { page, limit } = query;
  const skip = (page - 1) * limit;

  const filter = {
    workspaceId,
    projectId,
    taskId,
  };

  const [activities, total] = await Promise.all([
    TaskActivity.find(filter)
      .select("-__v")
      .populate("actorId", "name avatar")
      .populate("details.fromAssigneeId", "name")
      .populate("details.toAssigneeId", "name")
      .sort({
        createdAt: -1,
        _id: -1,
      })
      .skip(skip)
      .limit(limit)
      .lean(),

    TaskActivity.countDocuments(filter),
  ]);

  return {
    activities,

    pagination: {
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
      hasNextPage: skip + limit < total,
    },
  };
};