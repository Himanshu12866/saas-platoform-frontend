import mongoose from "mongoose";

import Project from "../../project/project.model.js";
import Task from "../../task/task.model.js";
import WorkspaceMember from "../workspaceMember.model.js";

const emptyTaskStats = {
  total: 0,
  todo: 0,
  inProgress: 0,
  inReview: 0,
  done: 0,
  overdue: 0,
};

const countStatus = (status) => ({
  $sum: {
    $cond: [
      { $eq: ["$status", status] },
      1,
      0,
    ],
  },
});

const calculateProgress = (completed, total) =>
  total > 0
    ? Math.round((completed / total) * 100)
    : 0;

export const getWorkspaceAnalytics = async (
  workspaceId
) => {
  const id = new mongoose.Types.ObjectId(workspaceId);

  // Due dates are treated as calendar dates in UTC.
  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);

  return mongoose.connection.transaction(
    async (session) => {
      const [result] = await Project.aggregate([
        // Only active projects from this workspace
        {
          $match: {
            workspaceId: id,
            archivedAt: null,
          },
        },

        // Retrieve task statistics for each project
        {
          $lookup: {
            from: Task.collection.name,

            localField: "_id",
            foreignField: "projectId",

            pipeline: [
              {
                $match: {
                  workspaceId: id,
                  archivedAt: null,
                },
              },

              {
                $group: {
                  _id: null,

                  total: { $sum: 1 },

                  todo: countStatus("TODO"),

                  inProgress:
                    countStatus("IN_PROGRESS"),

                  inReview:
                    countStatus("IN_REVIEW"),

                  done: countStatus("DONE"),

                  overdue: {
                    $sum: {
                      $cond: [
                        {
                          $and: [
                            {
                              $ne: [
                                "$status",
                                "DONE",
                              ],
                            },
                            {
                              $ne: [
                                {
                                  $ifNull: [
                                    "$dueDate",
                                    null,
                                  ],
                                },
                                null,
                              ],
                            },
                            {
                              $lt: [
                                "$dueDate",
                                today,
                              ],
                            },
                          ],
                        },
                        1,
                        0,
                      ],
                    },
                  },
                },
              },
            ],

            as: "taskStats",
          },
        },

        // Handle projects without any tasks
        {
          $set: {
            taskStats: {
              $ifNull: [
                {
                  $arrayElemAt: [
                    "$taskStats",
                    0,
                  ],
                },
                emptyTaskStats,
              ],
            },
          },
        },

        // Generate summary and project analytics
        {
          $facet: {
            summary: [
              {
                $group: {
                  _id: null,

                  activeProjects: {
                    $sum: 1,
                  },

                  totalTasks: {
                    $sum: "$taskStats.total",
                  },

                  completedTasks: {
                    $sum: "$taskStats.done",
                  },

                  overdueTasks: {
                    $sum: "$taskStats.overdue",
                  },

                  todo: {
                    $sum: "$taskStats.todo",
                  },

                  inProgress: {
                    $sum: "$taskStats.inProgress",
                  },

                  inReview: {
                    $sum: "$taskStats.inReview",
                  },

                  done: {
                    $sum: "$taskStats.done",
                  },
                },
              },
            ],

            projects: [
              {
                $sort: {
                  updatedAt: -1,
                  _id: -1,
                },
              },

              {
                $limit: 10,
              },

              {
                $project: {
                  name: 1,
                  key: 1,
                  taskStats: 1,
                },
              },
            ],
          },
        },
      ]).session(session);

      const summary = result?.summary?.[0] || {};

      const archivedProjects =
        await Project.countDocuments({
          workspaceId: id,
          archivedAt: { $ne: null },
        }).session(session);

      const totalMembers =
        await WorkspaceMember.countDocuments({
          workspaceId: id,
        }).session(session);

      const activeProjects =
        summary.activeProjects || 0;

      const totalTasks =
        summary.totalTasks || 0;

      const completedTasks =
        summary.completedTasks || 0;

      return {
        summary: {
          totalProjects:
            activeProjects + archivedProjects,

          activeProjects,
          archivedProjects,
          totalMembers,
          totalTasks,
          completedTasks,

          remainingTasks:
            totalTasks - completedTasks,

          overdueTasks:
            summary.overdueTasks || 0,

          progress: calculateProgress(
            completedTasks,
            totalTasks
          ),
        },

        byStatus: {
          TODO: summary.todo || 0,

          IN_PROGRESS:
            summary.inProgress || 0,

          IN_REVIEW:
            summary.inReview || 0,

          DONE: summary.done || 0,
        },

        projects: (result?.projects || []).map(
          (project) => ({
            _id: project._id,
            name: project.name,
            key: project.key,

            totalTasks:
              project.taskStats.total,

            completedTasks:
              project.taskStats.done,

            overdueTasks:
              project.taskStats.overdue,

            progress: calculateProgress(
              project.taskStats.done,
              project.taskStats.total
            ),
          })
        ),
      };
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