"use client";

import {
    useEffect,
    useRef,
    useState,
} from "react";

import { io } from "socket.io-client";

import { useAuthStore } from "@/store/authStore";

import {
    useRealtimeStore,
    getProjectKey,
} from "@/store/realtimeStore";
import { useWorkspaceStore } from "@/store/workspaceStore";
export function useProjectRealtime({
    workspaceId,
    projectId,
}) {
    const accessToken = useAuthStore(
        (state) => state.accessToken
    );

    const [connected, setConnected] = useState(false);

    useEffect(() => {
        if (!accessToken || !workspaceId || !projectId) {
            return;
        }

        let disposed = false;

        const socket = io(
            process.env.NEXT_PUBLIC_SOCKET_URL,
            {
                auth: {
                    token: accessToken,
                },

                autoConnect: false,
                reconnection: true,
            }
        );

        const invalidate = () => {
            useRealtimeStore.getState().invalidate(
                workspaceId,
                projectId
            );
        };

        const handleConnect = () => {
            socket.timeout(5000).emit(
                "project:join",
                {
                    workspaceId,
                    projectId,
                },
                (error, response) => {
                    if (disposed) return;

                    if (error || !response?.success) {
                        setConnected(false);
                        // Reconcile after an offline membership or project deletion.
                        invalidate();
                        return;
                    }

                    setConnected(true);

                    // Refresh after joining or reconnecting,
                    // in case any updates were missed.
                    invalidate();
                }
            );
        };

        const handleProjectChanged = (data) => {
            if (
                String(data.workspaceId).toLowerCase() ===
                String(workspaceId).toLowerCase() &&
                String(data.projectId).toLowerCase() ===
                String(projectId).toLowerCase()
            ) {
                invalidate();
            }
        };

        const handleWorkspaceDeleted = (data) => {
            if (String(data?.workspaceId).toLowerCase() !==
                String(workspaceId).toLowerCase()) return;

            setConnected(false);
            // A full navigation clears this deleted workspace's cached state.
            window.location.replace("/dashboard");
        };

        const handleDisconnect = (reason) => {
            setConnected(false);

            // A server disconnect may indicate token expiry.
            // Refetching lets our existing Axios refresh logic
            // obtain a new access token.
            if (reason === "io server disconnect") {
                invalidate();
            }
        };

        const handleConnectError = () => {
            setConnected(false);

            if (!socket.active) {
                invalidate();
            }
        };

        socket.on("connect", handleConnect);
        socket.on("project:changed", handleProjectChanged);
        socket.on("workspace:deleted", handleWorkspaceDeleted);
        socket.on("disconnect", handleDisconnect);
        socket.on("connect_error", handleConnectError);

        socket.connect();

        return () => {
            disposed = true;

            socket.off("connect", handleConnect);

            socket.off(
                "project:changed",
                handleProjectChanged
            );

            socket.off("workspace:deleted", handleWorkspaceDeleted);
            socket.off("disconnect", handleDisconnect);

            socket.off(
                "connect_error",
                handleConnectError
            );

            socket.disconnect();

            setConnected(false);
        };
    }, [workspaceId, projectId, accessToken]);

    return connected;
}

// Subscribe to changes without interrupting active operations
export function useDeferredProjectRefresh({
    workspaceId,
    projectId,
    blocked = false,
    onRefresh,
}) {
    const key = getProjectKey(
        workspaceId,
        projectId
    );

    const version = useRealtimeStore(
        (state) => state.versions[key] || 0
    );

    const lastSeen = useRef({
        key,
        version,
    });

    useEffect(() => {
        if (lastSeen.current.key !== key) {
            lastSeen.current = {
                key,
                version,
            };

            return;
        }

        if (
            blocked ||
            lastSeen.current.version === version
        ) {
            return;
        }

        lastSeen.current.version = version;

        onRefresh();
    }, [key, version, blocked, onRefresh]);
}
