"use client";

import { useEffect, useState } from "react";
import { io } from "socket.io-client";
import { useAuthStore } from "@/store/authStore";
import { useWorkspaceStore } from "@/store/workspaceStore";
export function useWorkspaceRealtime({ workspaceId, onRefresh, onAccessRevoked }) {
    const accessToken = useAuthStore((state) => state.accessToken);
    const [connected, setConnected] = useState(false);

    useEffect(() => {
        if (!accessToken || !workspaceId) return;

        let disposed = false;
        let refreshTimer = null;
        const scope = String(workspaceId).toLowerCase();

        const socket = io(process.env.NEXT_PUBLIC_SOCKET_URL, {
            auth: { token: accessToken },
            autoConnect: false,
            reconnection: true,
        });

        // Coalesce bursts without waiting indefinitely for a quiet period.
        const invalidate = () => {
            if (disposed || refreshTimer !== null) return;

            refreshTimer = setTimeout(() => {
                refreshTimer = null;
                if (!disposed) onRefresh();
            }, 120);
        };

        const matchesScope = (payload) =>
            String(payload?.workspaceId ?? "").toLowerCase() === scope;

        const handleConnect = () => {
            socket.timeout(5000).emit(
                "workspace:join",
                { workspaceId },
                (error, response) => {
                    if (disposed || !socket.connected) return;
                    setConnected(!error && Boolean(response?.success));
                    // A successful join/reconnect catches missed updates.
                    // A failed join also refetches so the API can deny access.
                    invalidate();
                }
            );
        };

        const handleChanged = (payload) => {
            if (matchesScope(payload)) invalidate();
        };

        const handleRevoked = (payload) => {
            if (!matchesScope(payload)) return;
            setConnected(false);
            // Clear previously displayed data immediately, then verify via API.
            onAccessRevoked?.();
            invalidate();
        };

        const handleWorkspaceDeleted = (payload) => {
            if (!matchesScope(payload)) return;
            setConnected(false);
            onAccessRevoked?.();
            useWorkspaceStore
                .getState()
                .removeWorkspaceFromCache(workspaceId);
            window.location.replace("/dashboard");
        };

        const handleDisconnect = (reason) => {
            if (disposed) return;
            setConnected(false);
            if (reason === "io server disconnect") {
                // Reuse the application's existing Axios token refresh flow.
                invalidate();
            }
        };

        const handleConnectError = () => {
            if (disposed) return;
            setConnected(false);
            if (!socket.active) invalidate();
        };

        socket.on("connect", handleConnect);
        socket.on("workspace:changed", handleChanged);
        socket.on("workspace:access-revoked", handleRevoked);
        socket.on("workspace:deleted", handleWorkspaceDeleted);
        socket.on("disconnect", handleDisconnect);
        socket.on("connect_error", handleConnectError);
        socket.connect();

        return () => {
            disposed = true;
            if (refreshTimer !== null) clearTimeout(refreshTimer);
            socket.off("connect", handleConnect);
            socket.off("workspace:changed", handleChanged);
            socket.off("workspace:access-revoked", handleRevoked);
            socket.off("workspace:deleted", handleWorkspaceDeleted);
            socket.off("disconnect", handleDisconnect);
            socket.off("connect_error", handleConnectError);
            socket.disconnect();
            setConnected(false);
        };
    }, [workspaceId, accessToken, onRefresh, onAccessRevoked]);

    return connected;
}
