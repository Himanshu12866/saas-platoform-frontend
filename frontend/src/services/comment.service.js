import api from "@/lib/api";

const baseUrl = (workspaceId, projectId, taskId) =>
  `/workspaces/${workspaceId}/projects/${projectId}/tasks/${taskId}/comments`;

export const commentService = {
  create: async (workspaceId, projectId, taskId, data) => {
    const response = await api.post(
      baseUrl(workspaceId, projectId, taskId),
      data
    );

    return response.data.data;
  },

  getAll: async (
    workspaceId,
    projectId,
    taskId,
    params = {}
  ) => {
    const response = await api.get(
      baseUrl(workspaceId, projectId, taskId),
      { params }
    );

    return {
      comments: response.data.data,
      pagination: response.data.pagination,
    };
  },

  update: async (
    workspaceId,
    projectId,
    taskId,
    commentId,
    data
  ) => {
    const response = await api.patch(
      `${baseUrl(workspaceId, projectId, taskId)}/${commentId}`,
      data
    );

    return response.data.data;
  },

  remove: async (
    workspaceId,
    projectId,
    taskId,
    commentId
  ) => {
    const response = await api.delete(
      `${baseUrl(workspaceId, projectId, taskId)}/${commentId}`
    );

    return response.data.data;
  },
};