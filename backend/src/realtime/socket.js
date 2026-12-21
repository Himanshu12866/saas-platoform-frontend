import { Server } from "socket.io";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";

import Project from "../modules/project/project.model.js";
import User from "../modules/user/user.model.js";
import WorkspaceMember from "../modules/workspace/workspaceMember.model.js";

let io = null;

const projectRoom = (workspaceId, projectId) =>
    `workspace:${String(workspaceId).toLowerCase()}:project:${String(projectId).toLowerCase()}`;

const workspaceRoom = (workspaceId) =>
    `workspace:${String(workspaceId).toLowerCase()}:analytics`;

export const initializeSocket = (httpServer) => {
    const clientOrigin =
        process.env.CLIENT_URL || "http://localhost:3000";

    const accessSecret =
        process.env.JWT_ACCESS_SECRET ||
        process.env.JWT_SECRET;

    if (!accessSecret) {
        throw new Error("JWT access token secret is missing");
    }

    io = new Server(httpServer, {
        cors: {
            origin: clientOrigin,
            methods: ["GET", "POST"],
        },

        allowRequest: (request, callback) => {
            const origin = request.headers.origin;

            callback(
                null,
                !origin || origin === clientOrigin
            );
        },
    });

    // Authenticate incoming socket connections
    io.use(async (socket, next) => {
        try {
            const token = socket.handshake.auth?.token;

            if (typeof token !== "string" || !token) {
                return next(new Error("Unauthorized"));
            }

            const decoded = jwt.verify(
                token,
                accessSecret,
                {
                    algorithms: ["HS256"],
                    issuer: "workforge",
                    audience: "workforge-api",
                }
            );

            if (
                !mongoose.isObjectIdOrHexString(decoded.sub) ||
                !Number.isFinite(decoded.exp)
            ) {
                return next(new Error("Unauthorized"));
            }

            const activeUser = await User.exists({
                _id: decoded.sub,
                deletedAt: null,
            });

            if (!activeUser) {
                return next(new Error("Account is no longer active"));
            }

            socket.data.userId = decoded.sub;
            socket.data.expiresAt = decoded.exp * 1000;

            next();
        } catch {
            next(new Error("Invalid or expired access token"));
        }
    });

    io.on("connection", (socket) => {
        let joining = false;
        let joiningWorkspace = false;

        // Disconnect when the access token expires
        const expiryTimer = setTimeout(() => {
            socket.disconnect(true);
        }, Math.max(0, socket.data.expiresAt - Date.now()));

        // Join an authorized project room
        socket.on("project:join", async (payload, acknowledge) => {
            if (typeof acknowledge !== "function") return;

            if (joining) {
                return acknowledge({
                    success: false,
                    message: "Join already in progress",
                });
            }

            joining = true;

            try {
                const { workspaceId, projectId } = payload || {};

                if (
                    !mongoose.isObjectIdOrHexString(workspaceId) ||
                    !mongoose.isObjectIdOrHexString(projectId)
                ) {
                    return acknowledge({
                        success: false,
                        message: "Invalid workspace or project ID",
                    });
                }

                const [membership, project] = await Promise.all([
                    WorkspaceMember.exists({
                        workspaceId,
                        userId: socket.data.userId,
                    }),

                    Project.exists({
                        _id: projectId,
                        workspaceId,
                    }),
                ]);

                if (!membership || !project) {
                    return acknowledge({
                        success: false,
                        message: "Project access denied",
                    });
                }

                if (
                    !socket.connected ||
                    socket.data.expiresAt <= Date.now()
                ) {
                    return acknowledge({
                        success: false,
                        message: "Connection expired",
                    });
                }

                const room = projectRoom(workspaceId, projectId);

                // Leave the previous project room, if any
                if (
                    socket.data.projectRoom &&
                    socket.data.projectRoom !== room
                ) {
                    await socket.leave(socket.data.projectRoom);
                }

                await socket.join(room);

                // If deletion committed between the initial check and join,
                // do not leave a late-arriving socket subscribed to a stale room.
                const [stillMember, stillProject] = await Promise.all([
                    WorkspaceMember.exists({ workspaceId, userId: socket.data.userId }),
                    Project.exists({ _id: projectId, workspaceId }),
                ]);

                if (!stillMember || !stillProject ||
                    !socket.connected || socket.data.expiresAt <= Date.now()) {
                    await socket.leave(room);
                    return acknowledge({
                        success: false,
                        message: "Project access denied",
                    });
                }

                socket.data.projectRoom = room;

                acknowledge({
                    success: true,
                    message: "Project room joined",
                });
            } catch {
                acknowledge({
                    success: false,
                    message: "Unable to join project room",
                });
            } finally {
                joining = false;
            }
        });

        // Join the workspace analytics room only after verifying membership.
        socket.on("workspace:join", async (payload, acknowledge) => {
            if (typeof acknowledge !== "function") return;

            if (joiningWorkspace) {
                return acknowledge({
                    success: false,
                    message: "Workspace join already in progress",
                });
            }

            joiningWorkspace = true;

            try {
                const { workspaceId } = payload || {};

                if (!mongoose.isObjectIdOrHexString(workspaceId)) {
                    return acknowledge({
                        success: false,
                        message: "Invalid workspace ID",
                    });
                }

                const membership = await WorkspaceMember.exists({
                    workspaceId,
                    userId: socket.data.userId,
                });

                if (!membership) {
                    return acknowledge({
                        success: false,
                        message: "Workspace access denied",
                    });
                }

                if (
                    !socket.connected ||
                    socket.data.expiresAt <= Date.now()
                ) {
                    return acknowledge({
                        success: false,
                        message: "Connection expired",
                    });
                }

                const room = workspaceRoom(workspaceId);

                if (
                    socket.data.workspaceRoom &&
                    socket.data.workspaceRoom !== room
                ) {
                    await socket.leave(socket.data.workspaceRoom);
                }

                await socket.join(room);

                const stillMember = await WorkspaceMember.exists({
                    workspaceId,
                    userId: socket.data.userId,
                });

                if (!stillMember || !socket.connected ||
                    socket.data.expiresAt <= Date.now()) {
                    await socket.leave(room);
                    return acknowledge({
                        success: false,
                        message: "Workspace access denied",
                    });
                }

                socket.data.workspaceRoom = room;

                acknowledge({
                    success: true,
                    message: "Workspace room joined",
                });
            } catch {
                acknowledge({
                    success: false,
                    message: "Unable to join workspace room",
                });
            } finally {
                joiningWorkspace = false;
            }
        });

        socket.on("disconnect", () => {
            clearTimeout(expiryTimer);
        });
    });

    return io;
};
// Send invalidation notifications only to current workspace members.
// The API remains the source of truth; no analytics data travels over sockets.
const notifyAuthorizedRoom = async ({
    room,
    workspaceId,
    event,
    payload,
    notifyRevoked = false,
}) => {
    if (!io) return;

    try {
        const sockets = await io.in(room).fetchSockets();
        if (sockets.length === 0) return;

        const userIds = [...new Set(
            sockets.map((socket) => String(socket.data.userId))
        )];

        const members = await WorkspaceMember.find({
            workspaceId,
            userId: { $in: userIds },
        }).select("userId").lean();

        const allowedUsers = new Set(
            members.map((member) => String(member.userId))
        );

        for (const socket of sockets) {
            const expired = socket.data.expiresAt <= Date.now();
            const allowed = allowedUsers.has(String(socket.data.userId));

            if (expired || !allowed) {
                await socket.leave(room);

                // An analytics viewer who was removed must discard stale data.
                if (!expired && !allowed && notifyRevoked) {
                    socket.emit("workspace:access-revoked", {
                        workspaceId: String(workspaceId).toLowerCase(),
                    });
                }
                continue;
            }

            socket.emit(event, payload);
        }
    } catch (error) {
        // Notification failures must not undo a successful database mutation.
        console.error("Realtime notification failed:", error.message);
    }
};

export const publishWorkspaceChanged = async (workspaceId) => {
    await notifyAuthorizedRoom({
        room: workspaceRoom(workspaceId),
        workspaceId,
        event: "workspace:changed",
        payload: {
            workspaceId: String(workspaceId).toLowerCase(),
        },
        notifyRevoked: true,
    });
};

export const publishProjectChanged = async (workspaceId, projectId) => {
    // Independently notify both audiences, even when one room is empty.
    await Promise.all([
        notifyAuthorizedRoom({
            room: projectRoom(workspaceId, projectId),
            workspaceId,
            event: "project:changed",
            payload: {
                workspaceId: String(workspaceId).toLowerCase(),
                projectId: String(projectId).toLowerCase(),
            },
        }),
        publishWorkspaceChanged(workspaceId),
    ]);
};


// Workspace deletion is a terminal access-revocation notification.
// Recipients are limited to sockets that already joined a room in this scope.
// No workspace/project data is sent, and unrelated sockets are not touched.
export const publishWorkspaceDeleted = async (workspaceId) => {
    if (!io) return;

    try {
        const id = String(workspaceId).toLowerCase();
        const prefix = `workspace:${id}:`;
        const sockets = await io.fetchSockets();

        for (const socket of sockets) {
            const rooms = [...socket.rooms].filter((room) =>
                room.startsWith(prefix)
            );

            if (!rooms.length) continue;

            if (socket.data.expiresAt > Date.now()) {
                socket.emit("workspace:deleted", { workspaceId: id });
            }

            for (const room of rooms) {
                await socket.leave(room);
            }
        }
    } catch (error) {
        console.error("Workspace deletion notification failed:", error.message);
    }
};


// Terminate active realtime connections for an account after deletion commits.
// The existing client "io server disconnect" handlers reconcile through the
// protected API; expired/revoked sessions cannot refresh access.
export const publishAccountDeleted = async (userId) => {
    if (!io) return;

    try {
        const id = String(userId);
        const sockets = await io.fetchSockets();

        for (const socket of sockets) {
            if (String(socket.data.userId) !== id) continue;
            socket.emit("account:deleted");
            socket.disconnect(true);
        }
    } catch (error) {
        console.error("Account deletion notification failed:", error.message);
    }
};
