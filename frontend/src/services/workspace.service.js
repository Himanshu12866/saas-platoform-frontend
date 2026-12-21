import api from "@/lib/api";

export const workspaceService = {
  getAll: async () => {
    const response = await api.get("/workspaces");
    return response.data.data;
  },

  create: async (data) => {
    const response = await api.post("/workspaces", data);
    return response.data.data;
  },

  getById: async (workspaceId) => {
    const response = await api.get(
      `/workspaces/${workspaceId}`
    );

    return response.data.data;
  },

  update: async (workspaceId, data) => {
    const response = await api.patch(
      `/workspaces/${workspaceId}`,
      data
    );

    return response.data.data;
  },

  deletePermanently: async (workspaceId, confirmation) => {
    const response = await api.delete(
      `/workspaces/${workspaceId}`,
      { data: { confirmation } }
    );

    return response.data.data;
  },

  getMembers: async (workspaceId) => {
    const response = await api.get(
      `/workspaces/${workspaceId}/members`
    );

    return response.data.data;
  },
  getAnalytics: async (workspaceId) => {
    const response = await api.get(
      `/workspaces/${workspaceId}/analytics`
    );

    return response.data.data;
  },
};
