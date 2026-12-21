import mongoose from "mongoose";

import Task from "./task.model.js";
import TaskComment from "./comment/comment.model.js";
import TaskActivity from "./activity/activity.model.js";
import Project from "../project/project.model.js";

import WorkspaceMember from
    "../workspace/workspaceMember.model.js";

import ApiError from "../../utils/ApiError.js";

import {
    TASK_STATUS,
    TASK_STATUS_VALUES,
} from "../../constants/task.js";

import {
    WORKSPACE_ROLES,
} from "../../constants/roles.js";
import {
    recordTaskActivity,
    TASK_ACTIVITY,
} from "./activity/activity.writer.js";
import {
    publishProjectChanged,
} from "../../realtime/socket.js";

// Validate project ID and scope it to a workspace
const projectFilter = (workspaceId, projectId) => {
    if (!mongoose.isObjectIdOrHexString(projectId)) {
        throw new ApiError(400, "Invalid project ID");
    }

    return {
        _id: projectId,
        workspaceId,
    };
};

// Validate task ID and scope it to a project
const taskFilter = (workspaceId, projectId, taskId) => {
    if (!mongoose.isObjectIdOrHexString(taskId)) {
        throw new ApiError(400, "Invalid task ID");
    }

    return {
        _id: taskId,
        workspaceId,
        projectId,
    };
};

// Verify that the project belongs to this workspace
const getProject = async (
    workspaceId,
    projectId,
    session = null
) => {
    const project = await Project.findOne(
        projectFilter(workspaceId, projectId)
    )
        .session(session)
        .lean();

    if (!project) {
        throw new ApiError(404, "Project not found");
    }

    return project;
};

// Verify that an assignee is a workspace member
const validateAssignee = async (
    workspaceId,
    assigneeId,
    session
) => {
    // Null means the task is unassigned
    if (assigneeId == null) return;

    const member = await WorkspaceMember.exists({
        workspaceId,
        userId: assigneeId,
    }).session(session);

    if (!member) {
        throw new ApiError(
            400,
            "Assignee must be a member of this workspace"
        );
    }
};

// Transaction helper for all task mutations
export const withTaskMutation = async ({
  workspaceId,
  projectId,
  allocateNumber = false,
  operation,
}) => {
  const result = await mongoose.connection.transaction(
    async (session) => {
      const increments = {
        taskRevision: 1,
      };

      if (allocateNumber) {
        increments.taskCounter = 1;
      }

      const project = await Project.findOneAndUpdate(
        {
          ...projectFilter(workspaceId, projectId),
          archivedAt: null,
        },
        {
          $inc: increments,
        },
        {
          new: true,
          session,
        }
      );

      if (!project) {
        await getProject(
          workspaceId,
          projectId,
          session
        );

        throw new ApiError(
          409,
          "Restore the archived project before modifying tasks"
        );
      }

      return operation(project, session);
    },
    {
      readConcern: {
        level: "snapshot",
      },
      writeConcern: {
        w: "majority",
      },
    }
  );

  // Fire only after the transaction successfully commits.
  void publishProjectChanged(workspaceId, projectId);

  return result;
};

// Create task
export const createTask = async ({
    workspaceId,
    projectId,
    userId,
    data,
}) => {
    return withTaskMutation({
        workspaceId,
        projectId,
        allocateNumber: true,

        operation: async (project, session) => {
            await validateAssignee(
                workspaceId,
                data.assigneeId,
                session
            );

            const [task] = await Task.create(
                [
                    {
                        ...data,
                        workspaceId,
                        projectId,
                        createdBy: userId,
                        number: project.taskCounter,
                        taskKey: `${project.key}-${project.taskCounter}`,
                    },
                ],
                {
                    session,
                }
            );
            await recordTaskActivity({
                workspaceId,
                projectId,
                taskId: task._id,
                actorId: userId,
                action: TASK_ACTIVITY.TASK_CREATED,
                details: {
                    toStatus: task.status,
                    toAssigneeId: task.assigneeId,
                },
                session,
            });

            return task;
        },
    });
};

// Get all project tasks
export const getTasks = async ({
    workspaceId,
    projectId,
    query,
}) => {
    await getProject(workspaceId, projectId);

    const {
        status,
        priority,
        assigneeId,
        archived,
        page,
        limit,
    } = query;

    const filter = {
        workspaceId,
        projectId,

        archivedAt:
            archived === "true"
                ? { $ne: null }
                : null,
    };

    if (status) {
        filter.status = status;
    }

    if (priority) {
        filter.priority = priority;
    }

    if (assigneeId) {
        filter.assigneeId =
            assigneeId === "unassigned"
                ? null
                : assigneeId;
    }

    const skip = (page - 1) * limit;

    const [tasks, total] = await Promise.all([
        Task.find(filter)
            .select("-__v")
            .sort({ number: -1 })
            .skip(skip)
            .limit(limit)
            .lean(),

        Task.countDocuments(filter),
    ]);

    return {
        tasks,

        pagination: {
            total,
            page,
            limit,
            totalPages: Math.ceil(total / limit),
            hasNextPage: skip + limit < total,
        },
    };
};

// Get single task
export const getTaskById = async (
    workspaceId,
    projectId,
    taskId
) => {
    await getProject(workspaceId, projectId);

    const task = await Task.findOne(
        taskFilter(workspaceId, projectId, taskId)
    )
        .select("-__v")
        .lean();

    if (!task) {
        throw new ApiError(404, "Task not found");
    }

    return task;
};

// Update task details
const normalizeActivityValue = (value) => {
    if (value == null) return null;

    if (value instanceof Date) {
        return value.toISOString();
    }

    return String(value);
};

export const updateTask = async ({
    workspaceId,
    projectId,
    taskId,
    userId,
    data,
}) =>
    withTaskMutation({
        workspaceId,
        projectId,

        operation: async (project, session) => {
            const filter = {
                ...taskFilter(
                    workspaceId,
                    projectId,
                    taskId
                ),
                archivedAt: null,
            };

            // Get previous task values
            const previousTask = await Task.findOne(filter)
                .session(session)
                .lean();

            if (!previousTask) {
                throw new ApiError(
                    404,
                    "Task not found or is archived"
                );
            }

            if (data.assigneeId !== undefined) {
                await validateAssignee(
                    workspaceId,
                    data.assigneeId,
                    session
                );
            }

            const task = await Task.findOneAndUpdate(
                filter,
                {
                    $set: data,
                },
                {
                    new: true,
                    runValidators: true,
                    session,
                }
            );

            // Compare previous and updated values
            const changedFields = Object.keys(data).filter(
                (field) =>
                    normalizeActivityValue(previousTask[field]) !==
                    normalizeActivityValue(task[field])
            );

            if (changedFields.length > 0) {
                const details = {
                    changedFields,
                };

                if (changedFields.includes("assigneeId")) {
                    details.fromAssigneeId =
                        previousTask.assigneeId ?? null;

                    details.toAssigneeId =
                        task.assigneeId ?? null;
                }

                await recordTaskActivity({
                    workspaceId,
                    projectId,
                    taskId,
                    actorId: userId,
                    action: TASK_ACTIVITY.TASK_UPDATED,
                    details,
                    session,
                });
            }

            return task;
        },
    });

// Update task status
export const updateTaskStatus = async ({
    workspaceId,
    projectId,
    taskId,
    userId,
    requesterRole,
    status,
}) =>
    withTaskMutation({
        workspaceId,
        projectId,

        operation: async (project, session) => {
            const filter = {
                ...taskFilter(
                    workspaceId,
                    projectId,
                    taskId
                ),
                archivedAt: null,
            };

            const canManage = [
                WORKSPACE_ROLES.OWNER,
                WORKSPACE_ROLES.ADMIN,
            ].includes(requesterRole);

            if (!canManage) {
                filter.assigneeId = userId;
            }

            const existingTask = await Task.findOne(filter)
                .session(session);

            if (!existingTask) {
                throw new ApiError(
                    404,
                    "Task not found or status update not permitted"
                );
            }

            if (existingTask.status === status) {
                return existingTask;
            }

            const task = await Task.findOneAndUpdate(
                filter,
                {
                    $set: {
                        status,
                        boardPosition: null,
                    },
                },
                {
                    new: true,
                    runValidators: true,
                    session,
                }
            );
            await recordTaskActivity({
                workspaceId,
                projectId,
                taskId,
                actorId: userId,
                action: TASK_ACTIVITY.TASK_STATUS_CHANGED,
                details: {
                    fromStatus: existingTask.status,
                    toStatus: task.status,
                },
                session,
            });
            if (existingTask.status === status) {
                return existingTask;
            }
            return task;
        },
    });

// Archive or restore task
export const setTaskArchived = async ({
    workspaceId,
    projectId,
    taskId,
    userId,
    archived,
}) =>
    withTaskMutation({
        workspaceId,
        projectId,

        operation: async (project, session) => {
            const task = await Task.findOneAndUpdate(
                {
                    ...taskFilter(
                        workspaceId,
                        projectId,
                        taskId
                    ),

                    archivedAt: archived
                        ? null
                        : { $ne: null },
                },
                {
                    $set: {
                        archivedAt: archived
                            ? new Date()
                            : null,

                        boardPosition: null,
                    },
                },
                {
                    new: true,
                    session,
                }
            );

            if (!task) {
                throw new ApiError(
                    404,
                    "Task not found or already in requested archive state"
                );
            }

            await recordTaskActivity({
                workspaceId,
                projectId,
                taskId,
                actorId: userId,

                action: archived
                    ? TASK_ACTIVITY.TASK_ARCHIVED
                    : TASK_ACTIVITY.TASK_RESTORED,

                session,
            });

            return task;
        },
    });
// Permanently delete an archived task and its owned records.
export const deleteTaskPermanently = async ({
    workspaceId,
    projectId,
    taskId,
    requesterRole,
}) => {
    // Match the owner-only route; do not trust frontend button visibility.
    if (requesterRole !== WORKSPACE_ROLES.OWNER) {
        throw new ApiError(403, "Only the workspace owner can permanently delete tasks");
    }

    const scope = taskFilter(workspaceId, projectId, taskId);

    return withTaskMutation({
        workspaceId,
        projectId,
        operation: async (_project, session) => {
            // Check archive state in the same atomic delete operation.
            const task = await Task.findOneAndDelete(
                {
                    ...scope,
                    archivedAt: { $ne: null },
                },
                { session }
            );

            if (!task) {
                const existing = await Task.exists(scope).session(session);

                if (existing) {
                    throw new ApiError(409, "Archive the task before permanently deleting it");
                }

                throw new ApiError(404, "Task not found");
            }

            const childScope = {
                workspaceId,
                projectId,
                taskId: task._id,
            };

            // These operations share the transaction. If any fails, the
            // task, children and project revision are all rolled back.
            const comments = await TaskComment.deleteMany(childScope, { session });
            const activities = await TaskActivity.deleteMany(childScope, { session });

            // Historical references in other tasks' activity records are
            // intentionally retained; only this task's own records are deleted.
            return {
                id: String(task._id),
                deletedComments: comments.deletedCount,
                deletedActivities: activities.deletedCount,
            };
        },
    });
};

// Calculate project task statistics
export const getTaskSummary = async (
    workspaceId,
    projectId
) => {
    const project = await getProject(
        workspaceId,
        projectId
    );

    const results = await Task.aggregate([
        {
            $match: {
                workspaceId: project.workspaceId,
                projectId: project._id,
                archivedAt: null,
            },
        },

        {
            $group: {
                _id: "$status",
                count: { $sum: 1 },
            },
        },
    ]);

    const byStatus = Object.fromEntries(
        TASK_STATUS_VALUES.map((status) => [
            status,
            0,
        ])
    );

    for (const result of results) {
        byStatus[result._id] = result.count;
    }

    const total = Object.values(byStatus).reduce(
        (sum, count) => sum + count,
        0
    );

    const completed = byStatus[TASK_STATUS.DONE];

    const progress =
        total === 0
            ? 0
            : Math.round((completed / total) * 100);

    return {
        total,
        completed,
        remaining: total - completed,
        progress,
        byStatus,
    };
};

const MAX_BOARD_TASKS = 500;

const buildBoardSnapshot = async (project, session) => {
    const tasks = await Task.find({
        workspaceId: project.workspaceId,
        projectId: project._id,
        archivedAt: null,
    })
        .select("-__v")
        .sort({
            status: 1,
            boardPosition: 1,
            number: -1,
        })
        .limit(MAX_BOARD_TASKS + 1)
        .session(session)
        .lean();

    if (tasks.length > MAX_BOARD_TASKS) {
        throw new ApiError(
            409,
            "Board task limit exceeded. Please use the task list."
        );
    }

    return {
        revision: project.taskRevision ?? 0,
        projectArchived: Boolean(project.archivedAt),
        tasks,
    };
};

export const getTaskBoard = async (
    workspaceId,
    projectId
) => {
    return mongoose.connection.transaction(
        async (session) => {
            const project = await getProject(
                workspaceId,
                projectId,
                session
            );

            return buildBoardSnapshot(project, session);
        },
        {
            readConcern: {
                level: "snapshot",
            },
            writeConcern: {
                w: "majority",
            },
        }
    );
};


export const moveTask = async ({
    workspaceId,
    projectId,
    taskId,
    userId,
    requesterRole,
    data,
}) => {
    // Validate task ID using our existing helper
    taskFilter(workspaceId, projectId, taskId);

    const {
        status,
        beforeTaskId,
        expectedRevision,
    } = data;

    const movingId = String(taskId).toLowerCase();

    return withTaskMutation({
        workspaceId,
        projectId,

        operation: async (project, session) => {
            // withTaskMutation already increments the revision
            const previousRevision = project.taskRevision - 1;

            if (previousRevision !== expectedRevision) {
                throw new ApiError(
                    409,
                    "Board has changed. Refresh and try again."
                );
            }

            // Get the current board
            const board = await buildBoardSnapshot(
                project,
                session
            );

            const movingTask = board.tasks.find(
                (task) => String(task._id) === movingId
            );

            if (!movingTask) {
                throw new ApiError(404, "Task not found");
            }

            // Authorization
            const canManage = [
                WORKSPACE_ROLES.OWNER,
                WORKSPACE_ROLES.ADMIN,
            ].includes(requesterRole);

            const canMoveOwnTask =
                requesterRole === WORKSPACE_ROLES.MEMBER &&
                movingTask.assigneeId &&
                String(movingTask.assigneeId) === String(userId);

            if (!canManage && !canMoveOwnTask) {
                throw new ApiError(
                    404,
                    "Task not found or move not permitted"
                );
            }

            // Prevent a task from being inserted before itself
            if (
                beforeTaskId &&
                beforeTaskId.toLowerCase() === movingId
            ) {
                throw new ApiError(
                    400,
                    "Task cannot be moved before itself"
                );
            }

            // Get destination tasks, excluding the moving task
            const destinationTasks = board.tasks.filter(
                (task) =>
                    task.status === status &&
                    String(task._id) !== movingId
            );

            // Default position: bottom of the column
            let insertIndex = destinationTasks.length;

            if (beforeTaskId) {
                insertIndex = destinationTasks.findIndex(
                    (task) =>
                        String(task._id) ===
                        beforeTaskId.toLowerCase()
                );

                if (insertIndex === -1) {
                    throw new ApiError(
                        400,
                        "Invalid destination task"
                    );
                }
            }

            // Insert into the destination column
            destinationTasks.splice(
                insertIndex,
                0,
                movingTask
            );

            // Recalculate positions
            const operations = [];

            destinationTasks.forEach((task, index) => {
                const position = index + 1;

                const isMovingTask =
                    String(task._id) === movingId;

                if (
                    !isMovingTask &&
                    task.boardPosition === position
                ) {
                    return;
                }

                const filter = {
                    _id: task._id,
                    workspaceId,
                    projectId,
                    archivedAt: null,
                };

                const changes = {
                    boardPosition: position,
                };

                if (isMovingTask) {
                    changes.status = status;
                }

                operations.push({
                    updateOne: {
                        filter,
                        update: {
                            $set: changes,
                        },
                        timestamps: isMovingTask,
                    },
                });
            });

            // Execute updates in one database operation
            if (operations.length > 0) {
                await Task.bulkWrite(operations, {
                    session,
                    ordered: true,
                });
            }
            const originalColumn = board.tasks.filter(
                (task) => task.status === movingTask.status
            );

            const statusChanged = movingTask.status !== status;

            const orderChanged =
                statusChanged ||
                originalColumn.some(
                    (task, index) =>
                        String(task._id) !==
                        String(destinationTasks[index]?._id)
                );

            if (orderChanged) {
                await recordTaskActivity({
                    workspaceId,
                    projectId,
                    taskId,
                    actorId: userId,

                    action: statusChanged
                        ? TASK_ACTIVITY.TASK_STATUS_CHANGED
                        : TASK_ACTIVITY.TASK_REORDERED,

                    details: {
                        fromStatus: movingTask.status,
                        toStatus: status,
                        beforeTaskId: beforeTaskId ?? null,
                    },

                    session,
                });
            }
            // Return the updated board
            return buildBoardSnapshot(project, session);
        },
    });
};
