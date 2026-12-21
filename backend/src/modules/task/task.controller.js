import asyncHandler from "../../utils/asyncHandler.js";

import {
  createTaskSchema,
  updateTaskSchema,
  updateTaskStatusSchema,
  listTasksSchema,
} from "./task.validation.js";

import {
  createTask,
  getTasks,
  getTaskById,
  updateTask,
  updateTaskStatus,
  setTaskArchived,
  deleteTaskPermanently,
  getTaskSummary,
} from "./task.service.js";
import { moveTaskSchema } from "./task.validation.js";

import {
  getTaskBoard,
  moveTask,
} from "./task.service.js";
// Create task
export const create = asyncHandler(async (req, res) => {
  const data = createTaskSchema.parse(req.body);

  const task = await createTask({
    workspaceId: req.workspace.id,
    projectId: req.params.projectId,
    userId: req.user.id,
    data,
  });

  res.status(201).json({
    success: true,
    message: "Task created successfully",
    data: task,
  });
});

// Get all tasks
export const getAll = asyncHandler(async (req, res) => {
  const query = listTasksSchema.parse(req.query);

  const result = await getTasks({
    workspaceId: req.workspace.id,
    projectId: req.params.projectId,
    query,
  });

  res.status(200).json({
    success: true,
    count: result.tasks.length,
    data: result.tasks,
    pagination: result.pagination,
  });
});

// Get single task
export const getOne = asyncHandler(async (req, res) => {
  const task = await getTaskById(
    req.workspace.id,
    req.params.projectId,
    req.params.taskId
  );

  res.status(200).json({
    success: true,
    data: task,
  });
});

// Update task details
export const update = asyncHandler(async (req, res) => {
  const data = updateTaskSchema.parse(req.body);

  const task = await updateTask({
    workspaceId: req.workspace.id,
    projectId: req.params.projectId,
    taskId: req.params.taskId,
    userId: req.user.id,
    data: updateTaskSchema.parse(req.body),
  });

  res.status(200).json({
    success: true,
    message: "Task updated successfully",
    data: task,
  });
});

// Update task status
export const changeStatus = asyncHandler(
  async (req, res) => {
    const { status } =
      updateTaskStatusSchema.parse(req.body);

    const task = await updateTaskStatus({
      workspaceId: req.workspace.id,
      projectId: req.params.projectId,
      taskId: req.params.taskId,
      userId: req.user.id,
      requesterRole: req.workspace.role,
      status,
    });

    res.status(200).json({
      success: true,
      message: "Task status updated successfully",
      data: task,
    });
  }
);

// Archive task
export const archive = asyncHandler(async (req, res) => {
  const task = await setTaskArchived({
    workspaceId: req.workspace.id,
    projectId: req.params.projectId,
    taskId: req.params.taskId,
    userId: req.user.id,
    archived: true,
  });

  res.status(200).json({
    success: true,
    message: "Task archived successfully",
    data: task,
  });
});

// Restore task
export const restore = asyncHandler(async (req, res) => {
  const task = await setTaskArchived({
    workspaceId: req.workspace.id,
    projectId: req.params.projectId,
    taskId: req.params.taskId,
    userId: req.user.id,
    archived: false,
  });

  res.status(200).json({
    success: true,
    message: "Task restored successfully",
    data: task,
  });
});

// Permanently delete an archived task
export const remove = asyncHandler(async (req, res) => {
  const result = await deleteTaskPermanently({
    workspaceId: req.workspace.id,
    projectId: req.params.projectId,
    taskId: req.params.taskId,
    requesterRole: req.workspace.role,
  });

  res.status(200).json({
    success: true,
    message: "Task permanently deleted",
    data: result,
  });
});

// Get task statistics
export const summary = asyncHandler(async (req, res) => {
  const data = await getTaskSummary(
    req.workspace.id,
    req.params.projectId
  );

  res.status(200).json({
    success: true,
    data,
  });
});
// GET board controller
export const getBoard = asyncHandler(
  async (req, res) => {
    const data = await getTaskBoard(
      req.workspace.id,
      req.params.projectId
    );

    res.status(200).json({
      success: true,
      data,
    });
  }
);

// PATCH move controller

export const move = asyncHandler(
  async (req, res) => {
    const data = moveTaskSchema.parse(req.body);
    const board = await moveTask({
      workspaceId: req.workspace.id,
      projectId: req.params.projectId,
      taskId: req.params.taskId,
      userId: req.user.id,
      requesterRole: req.workspace.role,
      data,
    });

    res.status(200).json({
      success: true,
      message: "Task moved successfully",
      data: board,
    });
  }
);
