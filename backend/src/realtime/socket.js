import { Server } from "socket.io";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";

import Project from "../modules/project/project.model.js";
import WorkspaceMember from "../modules/workspace/workspaceMember.model.js";

let io = null;

const projectRoom = (workspaceId, projectId) =>
    `workspace:${String(workspaceId).toLowerCase()}:project:${String(projectId).toLowerCase()}`;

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
    io.use((socket, next) => {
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

            socket.data.userId = decoded.sub;
            socket.data.expiresAt = decoded.exp * 1000;

            next();
        } catch {
            next(new Error("Invalid or expired access token"));
        }
    });

    io.on("connection", (socket) => {
        let joining = false;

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

        socket.on("disconnect", () => {
            clearTimeout(expiryTimer);
        });
    });

    return io;
};
export const publishProjectChanged = async (
    workspaceId,
    projectId
) => {
    if (!io) return;

    try {
        const room = projectRoom(workspaceId, projectId);

        const sockets = await io.in(room).fetchSockets();

        if (sockets.length === 0) return;

        const userIds = [
            ...new Set(
                sockets.map((socket) => socket.data.userId)
            ),
        ];

        // Recheck membership at notification time.
        const members = await WorkspaceMember.find({
            workspaceId,
            userId: {
                $in: userIds,
            },
        })
            .select("userId")
            .lean();

        const allowedUsers = new Set(
            members.map((member) => String(member.userId))
        );

        for (const socket of sockets) {
            if (
                !allowedUsers.has(String(socket.data.userId)) ||
                socket.data.expiresAt <= Date.now()
            ) {
                await socket.leave(room);
                continue;
            }

            socket.emit("project:changed", {
                workspaceId: String(workspaceId).toLowerCase(),
                projectId: String(projectId).toLowerCase(),
            });
        }
    } catch (error) {
        console.error(
            "Realtime notification failed:",
            error.message
        );
    }
};