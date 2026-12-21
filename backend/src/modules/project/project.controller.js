import asyncHandler from "../../utils/asyncHandler.js";

import {
  createProjectSchema,
  updateProjectSchema,
  listProjectsSchema,
} from "./project.validation.js";

import {
  createProject,
  getProjects,
  getProjectById,
  updateProject,
  archiveProject,
  restoreProject,
  deleteProjectPermanently,
} from "./project.service.js";

export const create = asyncHandler(async (req, res) => {
  const data = createProjectSchema.parse(req.body);

  const project = await createProject({
    workspaceId: req.workspace.id,
    userId: req.user.id,
    data,
  });

  res.status(201).json({
    success: true,
    message: "Project created successfully",
    data: project,
  });
});

export const getAll = asyncHandler(async (req, res) => {
  const query = listProjectsSchema.parse(req.query);

  const result = await getProjects(
    req.workspace.id,
    query
  );

  res.status(200).json({
    success: true,
    count: result.projects.length,
    data: result.projects,
    pagination: result.pagination,
  });
});

export const getOne = asyncHandler(async (req, res) => {
  const project = await getProjectById(
    req.workspace.id,
    req.params.projectId
  );

  res.status(200).json({
    success: true,
    data: project,
  });
});

export const update = asyncHandler(async (req, res) => {
  const data = updateProjectSchema.parse(req.body);

  const project = await updateProject(
    req.workspace.id,
    req.params.projectId,
    data
  );

  res.status(200).json({
    success: true,
    message: "Project updated successfully",
    data: project,
  });
});

export const archive = asyncHandler(async (req, res) => {
  const project = await archiveProject(
    req.workspace.id,
    req.params.projectId
  );

  res.status(200).json({
    success: true,
    message: "Project archived successfully",
    data: project,
  });
});

export const restore = asyncHandler(async (req, res) => {
  const project = await restoreProject(
    req.workspace.id,
    req.params.projectId
  );

  res.status(200).json({
    success: true,
    message: "Project restored successfully",
    data: project,
  });
});

// Permanently delete an archived project
export const remove = asyncHandler(async (req, res) => {
  const result = await deleteProjectPermanently({
    workspaceId: req.workspace.id,
    projectId: req.params.projectId,
    requesterRole: req.workspace.role,
  });

  res.status(200).json({
    success: true,
    message: "Project permanently deleted",
    data: result,
  });
});
