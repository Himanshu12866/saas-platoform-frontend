import api from "@/lib/api";

export const teamService = {
  // Create invitation
  createInvitation: async (workspaceId, data) => {
    const response = await api.post(
      `/workspaces/${workspaceId}/invitations`,
      data
    );

    return response.data.data;
  },

  // Get pending invitations
  getInvitations: async (workspaceId) => {
    const response = await api.get(
      `/workspaces/${workspaceId}/invitations`
    );

    return response.data.data;
  },

  // Revoke invitation
  revokeInvitation: async (workspaceId, invitationId) => {
    await api.delete(
      `/workspaces/${workspaceId}/invitations/${invitationId}`
    );
  },

  // Accept invitation
  acceptInvitation: async (token) => {
    const response = await api.post(
      "/invitations/accept",
      { token }
    );

    return response.data.data;
  },

  // Reject invitation
  rejectInvitation: async (token) => {
    await api.post("/invitations/reject", { token });
  },

  // Update member role
  updateRole: async (workspaceId, memberId, role) => {
    const response = await api.patch(
      `/workspaces/${workspaceId}/members/${memberId}/role`,
      { role }
    );

    return response.data.data;
  },

  // Remove member
  removeMember: async (workspaceId, memberId) => {
    await api.delete(
      `/workspaces/${workspaceId}/members/${memberId}`
    );
  },
};