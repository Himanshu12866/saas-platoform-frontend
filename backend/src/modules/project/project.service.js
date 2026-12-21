import mongoose from "mongoose";

import Project from "./project.model.js";
import { lockWorkspaceForWrite } from "../workspace/workspace.writeGuard.js";
import Task from "../task/task.model.js";
import TaskComment from "../task/comment/comment.model.js";
import TaskActivity from "../task/activity/activity.model.js";
import { WORKSPACE_ROLES } from "../../constants/roles.js";
import ApiError from "../../utils/ApiError.js";
import { publishProjectChanged } from "../../realtime/socket.js";

// Validate ID and enforce tenant isolation
const projectFilter = (workspaceId, projectId) => {
  if (!mongoose.isObjectIdOrHexString(projectId)) {
    throw new ApiError(400, "Invalid project ID");
  }

  return {
    _id: projectId,
    workspaceId,
  };
};

// Create project
export const createProject = async ({
  workspaceId,
  userId,
  data,
}) => {
  try {
    const project = await mongoose.connection.transaction(
      async (session) => {
        await lockWorkspaceForWrite(workspaceId, session);

        const [createdProject] = await Project.create(
          [{
            ...data,
            workspaceId,
            createdBy: userId,
          }],
          { session }
        );

        return createdProject;
      }
    );

    await publishProjectChanged(workspaceId, project._id);
    return project;
  } catch (error) {
    if (error.code === 11000) {
      throw new ApiError(
        409,
        "A project with this key already exists in this workspace"
      );
    }

    throw error;
  }
};

// Get workspace projects
export const getProjects = async (
  workspaceId,
  { status, archived, page, limit, search  }
) => {
  const filter = {
    workspaceId,

    archivedAt:
      archived === "true"
        ? { $ne: null }
        : null,
  };

  if (status) {
    filter.status = status;
  }

  if (search) {
    const escapedSearch = search.replace(
      /[.*+?^${}()|[\]\\]/g,
      "\\$&"
    );

    filter.$or = [
      {
        name: {
          $regex: escapedSearch,
          $options: "i",
        },
      },
      {
        key: {
          $regex: escapedSearch,
          $options: "i",
        },
      },
    ];
  }

  const skip = (page - 1) * limit;

  const [projects, total] = await Promise.all([
    Project.find(filter)
      .select("-__v")
      .sort({ createdAt: -1, _id: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),

    Project.countDocuments(filter),
  ]);

  return {
    projects,

    pagination: {
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
      hasNextPage: skip + limit < total,
    },
  };
};

// Get a single project
export const getProjectById = async (
  workspaceId,
  projectId
) => {
  const project = await Project.findOne(
    projectFilter(workspaceId, projectId)
  )
    .select("-__v")
    .lean();

  if (!project) {
    throw new ApiError(404, "Project not found");
  }

  return project;
};

// Update project
export const updateProject = async (
  workspaceId,
  projectId,
  data
) => {
  const project = await Project.findOneAndUpdate(
    {
      ...projectFilter(workspaceId, projectId),
      archivedAt: null,
    },
    {
      $set: data,
    },
    {
      new: true,
      runValidators: true,
    }
  );

  if (!project) {
    throw new ApiError(
      404,
      "Project not found or is archived"
    );
  }

  await publishProjectChanged(workspaceId, project._id);
  return project;
};

// Archive project
export const archiveProject = async (
  workspaceId,
  projectId
) => {
  const project = await Project.findOneAndUpdate(
    {
      ...projectFilter(workspaceId, projectId),
      archivedAt: null,
    },
    {
      $set: {
        archivedAt: new Date(),
      },
    },
    {
      new: true,
    }
  );

  if (!project) {
    throw new ApiError(
      404,
      "Project not found or already archived"
    );
  }

  await publishProjectChanged(workspaceId, project._id);
  return project;
};

// Restore archived project
export const restoreProject = async (
  workspaceId,
  projectId
) => {
  const project = await Project.findOneAndUpdate(
    {
      ...projectFilter(workspaceId, projectId),
      archivedAt: { $ne: null },
    },
    {
      $set: {
        archivedAt: null,
      },
    },
    {
      new: true,
    }
  );

  if (!project) {
    throw new ApiError(
      404,
      "Archived project not found"
    );
  }
  await publishProjectChanged(workspaceId, project._id);
  return project;
};


// Permanently delete an archived project and all its owned task records.
export const deleteProjectPermanently = async ({
  workspaceId,
  projectId,
  requesterRole,
}) => {
  if (requesterRole !== WORKSPACE_ROLES.OWNER) {
    throw new ApiError(403, "Only the workspace owner can permanently delete projects");
  }

  const scope = projectFilter(workspaceId, projectId);

  const result = await mongoose.connection.transaction(
    async (session) => {
      // The archive condition is part of the delete operation, so a
      // concurrently restored project cannot silently be deleted.
      const project = await Project.findOneAndDelete(
        {
          ...scope,
          archivedAt: { $ne: null },
        },
        { session }
      );

      if (!project) {
        const existing = await Project.exists(scope).session(session);

        if (existing) {
          throw new ApiError(409, "Archive the project before permanently deleting it");
        }

        throw new ApiError(404, "Project not found");
      }

      const childScope = {
        workspaceId,
        projectId: project._id,
      };

      // All task mutations already acquire the project document inside
      // their transaction and reject archived projects. Archive-first
      // deletion uses that same project document as the serialization point.
      const comments = await TaskComment.deleteMany(childScope, { session });
      const activities = await TaskActivity.deleteMany(childScope, { session });
      const tasks = await Task.deleteMany(childScope, { session });

      return {
        id: String(project._id),
        deletedTasks: tasks.deletedCount,
        deletedComments: comments.deletedCount,
        deletedActivities: activities.deletedCount,
      };
    },
    {
      readConcern: { level: "snapshot" },
      writeConcern: { w: "majority" },
    }
  );

  // Notify project and workspace subscribers only after commit.
  await publishProjectChanged(workspaceId, projectId);

  return result;
};
