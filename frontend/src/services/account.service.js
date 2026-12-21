import api from "@/lib/api";

export const accountService = {
  deleteAccount: async ({ password, confirmation }, accessToken) => {
    const response = await api.delete("/auth/me", {
      data: { password, confirmation },
      withCredentials: true,
      // Explicitly authenticate the self-service account deletion request.
      headers: { Authorization: `Bearer ${accessToken}` },
    });

    return response.data.data;
  },
};
