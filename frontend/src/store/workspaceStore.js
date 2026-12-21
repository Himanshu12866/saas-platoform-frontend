"use client";

import { create } from "zustand";
import { workspaceService } from "@/services/workspace.service";

let requestVersion = 0;

export const useWorkspaceStore = create((set, get) => ({
  workspaces: [],
  ownerId: null,
  status: "idle",
  error: null,

  fetchWorkspaces: async (userId) => {
    const version = ++requestVersion;

    set({
      ownerId: userId,
      workspaces: [],
      status: "loading",
      error: null,
    });

    try {
      const workspaces = await workspaceService.getAll();

      if (version !== requestVersion) return;

      set({
        workspaces,
        status: "success",
      });
    } catch (error) {
      if (version !== requestVersion) return;

      set({
        status: "error",
        error:
          error.response?.data?.message ||
          "Unable to load workspaces",
      });
    }
  },

  createWorkspace: async (data) => {
    const ownerId = get().ownerId;

    const workspace = await workspaceService.create(data);

    if (get().ownerId === ownerId) {
      set((state) => ({
        workspaces: [
          workspace,
          ...state.workspaces.filter(
            (item) => item._id !== workspace._id
          ),
        ],
      }));
    }

    return workspace;
  },

  updateWorkspace: async (workspaceId, data) => {
    const ownerId = get().ownerId;

    const workspace = await workspaceService.update(
      workspaceId,
      data
    );

    if (get().ownerId === ownerId) {
      set((state) => ({
        workspaces: state.workspaces.map((item) =>
          item._id === workspaceId
            ? { ...item, ...workspace }
            : item
        ),
      }));
    }

    return workspace;
  },

  reset: () => {
    requestVersion++;

    set({
      workspaces: [],
      ownerId: null,
      status: "idle",
      error: null,
    });
  },
  removeWorkspaceFromCache: (workspaceId) => {
    const { ownerId, status } = get();

    // Prevent an older API response from restoring stale data.
    requestVersion++;

    set((state) => ({
      workspaces: state.workspaces.filter(
        (workspace) =>
          String(workspace._id) !== String(workspaceId)
      ),
    }));

    // Restart any interrupted workspace-list request.
    if (status === "loading" && ownerId) {
      void get().fetchWorkspaces(ownerId);
    }
  },
}));