import asyncHandler from "../../../utils/asyncHandler.js";

import {
  createCommentSchema,
  updateCommentSchema,
  listCommentsSchema,
} from "./comment.validation.js";

import {
  createComment,
  getComments,
  updateComment,
  deleteComment,
} from "./comment.service.js";

export const create = asyncHandler(
  async (req, res) => {
    const { content } = createCommentSchema.parse(
      req.body
    );

    const comment = await createComment({
      workspaceId: req.workspace.id,
      projectId: req.params.projectId,
      taskId: req.params.taskId,
      userId: req.user.id,
      content,
    });

    res.status(201).json({
      success: true,
      message: "Comment created successfully",
      data: comment,
    });
  }
);

export const getAll = asyncHandler(
  async (req, res) => {
    const query = listCommentsSchema.parse(
      req.query
    );

    const result = await getComments({
      workspaceId: req.workspace.id,
      projectId: req.params.projectId,
      taskId: req.params.taskId,
      query,
    });

    res.status(200).json({
      success: true,
      count: result.comments.length,
      data: result.comments,
      pagination: result.pagination,
    });
  }
);

export const update = asyncHandler(
  async (req, res) => {
    const { content } = updateCommentSchema.parse(
      req.body
    );

    const comment = await updateComment({
      workspaceId: req.workspace.id,
      projectId: req.params.projectId,
      taskId: req.params.taskId,
      commentId: req.params.commentId,
      userId: req.user.id,
      content,
    });

    res.status(200).json({
      success: true,
      message: "Comment updated successfully",
      data: comment,
    });
  }
);

export const remove = asyncHandler(
  async (req, res) => {
    const data = await deleteComment({
      workspaceId: req.workspace.id,
      projectId: req.params.projectId,
      taskId: req.params.taskId,
      commentId: req.params.commentId,
      userId: req.user.id,
      requesterRole: req.workspace.role,
    });

    res.status(200).json({
      success: true,
      message: "Comment deleted successfully",
      data,
    });
  }
);