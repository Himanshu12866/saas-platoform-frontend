import mongoose from "mongoose";

import Project from "./project.model.js";
import ApiError from "../../utils/ApiError.js";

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
    const project = await Project.create({
      ...data,
      workspaceId,
      createdBy: userId,
    });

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
  return project;
};