import { create } from "zustand";

export const getProjectKey = (
  workspaceId,
  projectId
) =>
  `${String(workspaceId).toLowerCase()}:${String(projectId).toLowerCase()}`;

export const useRealtimeStore = create((set) => ({
  versions: {},

  invalidate: (workspaceId, projectId) => {
    const key = getProjectKey(
      workspaceId,
      projectId
    );

    set((state) => ({
      versions: {
        ...state.versions,
        [key]: (state.versions[key] || 0) + 1,
      },
    }));
  },
}));