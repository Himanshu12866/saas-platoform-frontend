"use client";

import { create } from "zustand";
import authHttp from "@/lib/authHttp";

let refreshPromise = null;
let signingOut = false;

export const useAuthStore = create((set, get) => ({
  user: null,
  accessToken: null,
  status: "checking",

  clearAuth: () =>
    set({
      user: null,
      accessToken: null,
      status: "unauthenticated",
    }),

  register: async (credentials) => {
    const response = await authHttp.post(
      "/auth/register",
      credentials
    );

    return response.data;
  },

  login: async (credentials) => {
    const response = await authHttp.post(
      "/auth/login",
      credentials
    );

    const { user, accessToken } = response.data.data;

    set({
      user,
      accessToken,
      status: "authenticated",
    });

    return user;
  },

  refreshAccessToken: async () => {
    if (signingOut) {
      throw new Error("Logout in progress");
    }

    // Reuse an ongoing refresh request
    if (refreshPromise) {
      return refreshPromise;
    }

    refreshPromise = (async () => {
      try {
        const response = await authHttp.post("/auth/refresh");

        const { user, accessToken } = response.data.data;

        set({
          user,
          accessToken,
          status: "authenticated",
        });

        return accessToken;
      } catch (error) {
        if (error.response?.status === 401) {
          get().clearAuth();
        }

        throw error;
      } finally {
        refreshPromise = null;
      }
    })();

    return refreshPromise;
  },

  initializeAuth: async () => {
    if (get().status !== "checking") return;

    try {
      await get().refreshAccessToken();
    } catch (error) {
      if (error.response?.status !== 401) {
        set({ status: "error" });
      }
    }
  },

  retryInitialization: async () => {
    set({ status: "checking" });
    await get().initializeAuth();
  },

  logout: async () => {
    signingOut = true;

    try {
      // Allow any active token rotation to finish first
      if (refreshPromise) {
        await refreshPromise.catch(() => {});
      }

      await authHttp.post("/auth/logout");

      get().clearAuth();
    } finally {
      signingOut = false;
    }
  },
}));