"use client";

import { useEffect, useState } from "react";
import { workspaceService } from "@/services/workspace.service";

export function useWorkspace(workspaceId, includeMembers = false) {
  const key = `${workspaceId}:${includeMembers}`;

  const [result, setResult] = useState(null);

  useEffect(() => {
    if (!workspaceId) return;

    let active = true;

    const fetchData = async () => {
      try {
        const [workspace, members] = await Promise.all([
          workspaceService.getById(workspaceId),

          includeMembers
            ? workspaceService.getMembers(workspaceId)
            : Promise.resolve([]),
        ]);

        if (active) {
          setResult({
            key,
            workspace,
            members,
            error: null,
          });
        }
      } catch (error) {
        if (active) {
          setResult({
            key,
            workspace: null,
            members: [],
            error:
              error.response?.data?.message ||
              "Unable to load workspace",
          });
        }
      }
    };

    fetchData();

    return () => {
      active = false;
    };
  }, [workspaceId, includeMembers, key]);

  const current = result?.key === key ? result : null;

  return {
    workspace: current?.workspace || null,
    members: current?.members || [],
    loading: !current,
    error: current?.error || null,
  };
}