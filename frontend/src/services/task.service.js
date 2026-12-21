import api from "@/lib/api";

const baseUrl = (workspaceId, projectId) =>
  `/workspaces/${workspaceId}/projects/${projectId}/tasks`;

export const taskService = {
  create: async (workspaceId, projectId, data) => {
    const response = await api.post(
      baseUrl(workspaceId, projectId),
      data
    );

    return response.data.data;
  },

  getAll: async (workspaceId, projectId, params = {}) => {
    const response = await api.get(
      baseUrl(workspaceId, projectId),
      { params }
    );

    return {
      tasks: response.data.data,
      pagination: response.data.pagination,
    };
  },

  getById: async (workspaceId, projectId, taskId) => {
    const response = await api.get(
      `${baseUrl(workspaceId, projectId)}/${taskId}`
    );

    return response.data.data;
  },

  update: async (
    workspaceId,
    projectId,
    taskId,
    data
  ) => {
    const response = await api.patch(
      `${baseUrl(workspaceId, projectId)}/${taskId}`,
      data
    );

    return response.data.data;
  },

  updateStatus: async (
    workspaceId,
    projectId,
    taskId,
    status
  ) => {
    const response = await api.patch(
      `${baseUrl(workspaceId, projectId)}/${taskId}/status`,
      { status }
    );

    return response.data.data;
  },

  archive: async (workspaceId, projectId, taskId) => {
    const response = await api.patch(
      `${baseUrl(workspaceId, projectId)}/${taskId}/archive`
    );

    return response.data.data;
  },

  restore: async (workspaceId, projectId, taskId) => {
    const response = await api.patch(
      `${baseUrl(workspaceId, projectId)}/${taskId}/restore`
    );

    return response.data.data;
  },

  deletePermanently: async (workspaceId, projectId, taskId) => {
    const response = await api.delete(
      `${baseUrl(workspaceId, projectId)}/${taskId}`
    );

    return response.data.data;
  },

  getSummary: async (workspaceId, projectId) => {
    const response = await api.get(
      `${baseUrl(workspaceId, projectId)}/summary`
    );

    return response.data.data;
  },

  getBoard: async (workspaceId, projectId) => {
    const response = await api.get(
      `${baseUrl(workspaceId, projectId)}/board`
    );

    return response.data.data;
  },

  moveTask: async (
    workspaceId,
    projectId,
    taskId,
    data
  ) => {
    const response = await api.patch(
      `${baseUrl(workspaceId, projectId)}/${taskId}/move`,
      data
    );

    return response.data.data;
  },
};
