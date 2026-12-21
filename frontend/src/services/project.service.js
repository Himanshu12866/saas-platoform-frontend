import api from "@/lib/api";

const baseUrl = (workspaceId) =>
  `/workspaces/${workspaceId}/projects`;

export const projectService = {
  create: async (workspaceId, data) => {
    const response = await api.post(
      baseUrl(workspaceId),
      data
    );

    return response.data.data;
  },

  getAll: async (workspaceId, params = {}) => {
    const response = await api.get(
      baseUrl(workspaceId),
      { params }
    );

    return {
      projects: response.data.data,
      pagination: response.data.pagination,
    };
  },

  getById: async (workspaceId, projectId) => {
    const response = await api.get(
      `${baseUrl(workspaceId)}/${projectId}`
    );

    return response.data.data;
  },

  update: async (workspaceId, projectId, data) => {
    const response = await api.patch(
      `${baseUrl(workspaceId)}/${projectId}`,
      data
    );

    return response.data.data;
  },

  archive: async (workspaceId, projectId) => {
    const response = await api.patch(
      `${baseUrl(workspaceId)}/${projectId}/archive`
    );

    return response.data.data;
  },

  deletePermanently: async (workspaceId, projectId) => {
    const response = await api.delete(
      `${baseUrl(workspaceId)}/${projectId}`
    );

    return response.data.data;
  },

  restore: async (workspaceId, projectId) => {
    const response = await api.patch(
      `${baseUrl(workspaceId)}/${projectId}/restore`
    );

    return response.data.data;
  },
};
