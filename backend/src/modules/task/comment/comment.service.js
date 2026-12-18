import mongoose from "mongoose";

import TaskComment from "./comment.model.js";
import Task from "../task.model.js";

import {
    getTaskById,
    withTaskMutation,
} from "../task.service.js";

import ApiError from "../../../utils/ApiError.js";

import {
    WORKSPACE_ROLES,
} from "../../../constants/roles.js";
import {
    recordTaskActivity,
    TASK_ACTIVITY,
} from "../activity/activity.writer.js";
const validateId = (id, name) => {
    if (!mongoose.isObjectIdOrHexString(id)) {
        throw new ApiError(400, `Invalid ${name} ID`);
    }
};

const commentScope = (
    workspaceId,
    projectId,
    taskId
) => ({
    workspaceId,
    projectId,
    taskId,
    deletedAt: null,
});

const withAuthor = (query, session = null) =>
    query
        .select("-__v -deletedAt -deletedBy")
        .session(session)
        .populate({
            path: "authorId",
            select: "name avatar",
            options: { session },
            ordered: true,
        })
        .lean();

const withCommentMutation = async ({
    workspaceId,
    projectId,
    taskId,
    operation,
}) => {
    validateId(taskId, "task");

    return withTaskMutation({
        workspaceId,
        projectId,

        operation: async (project, session) => {
            const task = await Task.findOne({
                _id: taskId,
                workspaceId,
                projectId,
            })
                .session(session)
                .lean();

            if (!task) {
                throw new ApiError(404, "Task not found");
            }

            if (task.archivedAt) {
                throw new ApiError(
                    409,
                    "Restore the archived task before modifying comments"
                );
            }

            return operation(session);
        },
    });
};

export const createComment = async ({
    workspaceId,
    projectId,
    taskId,
    userId,
    content,
}) =>
    withCommentMutation({
        workspaceId,
        projectId,
        taskId,

        operation: async (session) => {
            const [comment] = await TaskComment.create(
                [
                    {
                        workspaceId,
                        projectId,
                        taskId,
                        authorId: userId,
                        content,
                    },
                ],
                { session }
            );
            await recordTaskActivity({
                workspaceId,
                projectId,
                taskId,
                actorId: userId,
                action: TASK_ACTIVITY.COMMENT_CREATED,
                details: {
                    commentId: comment._id,
                },
                session,
            });

            return withAuthor(
                TaskComment.findById(comment._id),
                session
            );
        },
    });



export const getComments = async ({
    workspaceId,
    projectId,
    taskId,
    query,
}) => {
    // Verify that the requested task belongs to this project
    await getTaskById(
        workspaceId,
        projectId,
        taskId
    );

    const { page, limit } = query;
    const skip = (page - 1) * limit;

    const filter = commentScope(
        workspaceId,
        projectId,
        taskId
    );

    const [comments, total] = await Promise.all([
        withAuthor(
            TaskComment.find(filter)
                .sort({
                    createdAt: -1,
                    _id: -1,
                })
                .skip(skip)
                .limit(limit)
        ),

        TaskComment.countDocuments(filter),
    ]);

    return {
        comments,

        pagination: {
            total,
            page,
            limit,
            totalPages: Math.ceil(total / limit),
            hasNextPage: skip + limit < total,
        },
    };
};

export const updateComment = async ({
    workspaceId,
    projectId,
    taskId,
    commentId,
    userId,
    content,
}) => {
    validateId(commentId, "comment");

    return withCommentMutation({
        workspaceId,
        projectId,
        taskId,

        operation: async (session) => {
            const comment = await withAuthor(
                TaskComment.findOneAndUpdate(
                    {
                        ...commentScope(
                            workspaceId,
                            projectId,
                            taskId
                        ),
                        _id: commentId,
                        authorId: userId,
                    },
                    {
                        $set: {
                            content,
                            editedAt: new Date(),
                        },
                    },
                    {
                        new: true,
                        runValidators: true,
                    }
                ),
                session
            );

            if (!comment) {
                throw new ApiError(
                    404,
                    "Comment not found or update not permitted"
                );
            }
            await recordTaskActivity({
                workspaceId,
                projectId,
                taskId,
                actorId: userId,
                action: TASK_ACTIVITY.COMMENT_UPDATED,
                details: {
                    commentId,
                },
                session,
            });
            return comment;
        },
    });
};

export const deleteComment = async ({
    workspaceId,
    projectId,
    taskId,
    commentId,
    userId,
    requesterRole,
}) => {
    validateId(commentId, "comment");

    return withCommentMutation({
        workspaceId,
        projectId,
        taskId,

        operation: async (session) => {
            const filter = {
                ...commentScope(
                    workspaceId,
                    projectId,
                    taskId
                ),
                _id: commentId,
            };

            const canModerate = [
                WORKSPACE_ROLES.OWNER,
                WORKSPACE_ROLES.ADMIN,
            ].includes(requesterRole);

            // A regular member can only delete their own comments
            if (!canModerate) {
                filter.authorId = userId;
            }

            const result = await TaskComment.updateOne(
                filter,
                {
                    $set: {
                        deletedAt: new Date(),
                        deletedBy: userId,
                    },
                },
                { session }
            );

            if (result.matchedCount === 0) {
                throw new ApiError(
                    404,
                    "Comment not found or delete not permitted"
                );
            }
            await recordTaskActivity({
                workspaceId,
                projectId,
                taskId,
                actorId: userId,
                action: TASK_ACTIVITY.COMMENT_DELETED,
                details: {
                    commentId,
                },
                session,
            });
            return {
                id: commentId,
            };
        },
    });
};