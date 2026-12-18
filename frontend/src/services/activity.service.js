import api from "@/lib/api";

const baseUrl = (workspaceId, projectId, taskId) =>
  `/workspaces/${workspaceId}/projects/${projectId}/tasks/${taskId}/activity`;

export const activityService = {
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
      activities: response.data.data,
      pagination: response.data.pagination,
    };
  },
};