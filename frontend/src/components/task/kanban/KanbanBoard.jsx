"use client";

import {
    useEffect,
    useId,
    useRef,
    useState,
} from "react";

import {
    DndContext,
    DragOverlay,
    PointerSensor,
    KeyboardSensor,
    useSensor,
    useSensors,
    pointerWithin,
    closestCenter,
} from "@dnd-kit/core";

import { RefreshCw, LoaderCircle } from "lucide-react";
import toast from "react-hot-toast";
import TaskDetailsModal from "../TaskDetailsModal";
import { useAuthStore } from "@/store/authStore";
import { taskService } from "@/services/task.service";
import { workspaceService } from "@/services/workspace.service";
import { TASK_STATUSES } from "@/constants/task";

import TaskSummary from "../TaskSummary";
import KanbanColumn from "./KanbanColumn";
import { KanbanCardContent } from "./KanbanCard";

import {
    groupTasksByStatus,
    getBoardSummary,
    getOptimisticBoard,
} from "./kanban.utils";
import {
    useDeferredProjectRefresh,
} from "@/hooks/useProjectRealtime";
const detectCollision = (args) => {
    return args.pointerCoordinates
        ? pointerWithin(args)
        : closestCenter(args);
};

const errorMessage = (error, fallback) =>
    error.response?.data?.errors?.[0]?.message ||
    error.response?.data?.message ||
    fallback;

export default function KanbanBoard({
    workspaceId,
    projectId,
    currentRole,
    projectArchived,
    onBusyChange,
}) {
    const user = useAuthStore((state) => state.user);
    const userId = user?.id || user?._id;
    const [selectedTaskId, setSelectedTaskId] = useState(null);
    const [snapshot, setSnapshot] = useState(null);
    const [refreshVersion, setRefreshVersion] = useState(0);
    const [activeId, setActiveId] = useState(null);
    const [saving, setSaving] = useState(false);

    const pendingRef = useRef(false);
    const contextId = useId();

    const requestKey = JSON.stringify([
        workspaceId,
        projectId,
        userId,
        refreshVersion,
    ]);

    const currentSnapshot =
        snapshot?.key === requestKey ? snapshot : null;

    const board = currentSnapshot?.board;
    const members = currentSnapshot?.members || [];
    const error = currentSnapshot?.error;

    const loading = !currentSnapshot;

    // Configure drag sensors
    const sensors = useSensors(
        useSensor(PointerSensor, {
            activationConstraint: {
                distance: 8,
            },
        }),
        useSensor(KeyboardSensor)
    );

    // Fetch initial board data
    useEffect(() => {
        let active = true;

        async function loadBoard() {
            try {
                const [boardData, memberData] = await Promise.all([
                    taskService.getBoard(workspaceId, projectId),
                    workspaceService.getMembers(workspaceId),
                ]);

                if (active) {
                    setSnapshot({
                        key: requestKey,
                        board: boardData,
                        members: memberData,
                    });
                }
            } catch (error) {
                if (active) {
                    setSnapshot({
                        key: requestKey,
                        error: errorMessage(
                            error,
                            "Unable to load Kanban board"
                        ),
                    });
                }
            }
        }

        loadBoard();

        return () => {
            active = false;
        };
    }, [workspaceId, projectId, requestKey]);

    const isArchived = Boolean(
        projectArchived || board?.projectArchived
    );

    // Role-based task movement
    const canMoveTask = (task) => {
        if (isArchived || task.archivedAt || !userId) {
            return false;
        }

        if (["OWNER", "ADMIN"].includes(currentRole)) {
            return true;
        }

        return (
            currentRole === "MEMBER" &&
            String(task.assigneeId) === String(userId)
        );
    };

    const getAssigneeName = (task) => {
        if (!task.assigneeId) {
            return "Unassigned";
        }

        const member = members.find(
            (item) =>
                String(item.user?._id) ===
                String(task.assigneeId)
        );

        return member?.user?.name || "Former member";
    };

    const refreshBoard = () => {
        if (pendingRef.current || activeId) return;

        setRefreshVersion((previous) => previous + 1);
    };
    useDeferredProjectRefresh({
        workspaceId,
        projectId,

        blocked:
            saving ||
            Boolean(activeId) ||
            Boolean(selectedTaskId),

        onRefresh: refreshBoard,
    });

    const handleTaskOpen = (taskId) => {
        if (pendingRef.current || activeId) return;
        setSelectedTaskId(taskId);
    };

    const handleTaskClose = () => {
        setSelectedTaskId(null);
        refreshBoard();
    };

    // Main movement function
    const handleMove = async (
        taskId,
        status,
        beforeTaskId
    ) => {
        if (!board || pendingRef.current || isArchived) {
            return;
        }

        const task = board.tasks.find(
            (item) => item._id === taskId
        );

        if (!task || !canMoveTask(task)) {
            return;
        }

        // Preserve original state for rollback
        const previousSnapshot = currentSnapshot;

        const optimisticBoard = getOptimisticBoard(
            board,
            taskId,
            status,
            beforeTaskId
        );

        if (optimisticBoard === board) {
            return;
        }

        // Immediately block simultaneous mutations
        pendingRef.current = true;

        setSaving(true);
        onBusyChange?.(true);

        // Update UI before the API finishes
        setSnapshot({
            ...previousSnapshot,
            board: optimisticBoard,
        });

        try {
            const updatedBoard = await taskService.moveTask(
                workspaceId,
                projectId,
                taskId,
                {
                    status,
                    beforeTaskId,
                    expectedRevision: board.revision,
                }
            );

            // Replace optimistic state with server state
            setSnapshot({
                ...previousSnapshot,
                board: updatedBoard,
            });

            toast.success(`${task.taskKey} moved successfully`);
        } catch (error) {
            // Rollback to the original state
            setSnapshot(previousSnapshot);

            const isConflict = error.response?.status === 409;

            toast.error(
                isConflict
                    ? "Board changed. Synchronizing latest tasks..."
                    : errorMessage(error, "Unable to move task")
            );

            // Reconcile with the server.
            // A failed network response does not necessarily
            // mean that the database mutation failed.
            try {
                const latestBoard = await taskService.getBoard(
                    workspaceId,
                    projectId
                );

                setSnapshot({
                    ...previousSnapshot,
                    board: latestBoard,
                });
            } catch {
                setSnapshot({
                    key: requestKey,
                    error: "Unable to synchronize board. Please retry.",
                });
            }
        } finally {
            pendingRef.current = false;

            setSaving(false);
            onBusyChange?.(false);
        }
    };

    // Drag events
    const handleDragStart = ({ active }) => {
        setActiveId(String(active.id));
    };

    const handleDragEnd = ({ active, over }) => {
        setActiveId(null);

        if (!over) return;

        const destination = over.data.current;

        if (!destination?.status) return;

        void handleMove(
            String(active.id),
            destination.status,
            destination.beforeTaskId ?? null
        );
    };

    const handleDragCancel = () => {
        setActiveId(null);
    };

    if (loading) {
        return (
            <div className="flex min-h-60 items-center justify-center gap-3 text-slate-400">
                <LoaderCircle className="animate-spin" size={22} />
                Loading Kanban board...
            </div>
        );
    }

    if (error) {
        return (
            <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-5">
                <p className="text-sm text-red-400">
                    {error}
                </p>

                <button
                    type="button"
                    onClick={refreshBoard}
                    className="mt-3 rounded-lg bg-slate-800 px-4 py-2 text-sm text-white"
                >
                    Try again
                </button>
            </div>
        );
    }

    if (!board) return null;

    const columns = groupTasksByStatus(board.tasks);
    const summary = getBoardSummary(board.tasks);

    const activeTask = board.tasks.find(
        (task) => task._id === activeId
    );

    return (
        <section className="mt-6">

            {/* Live project statistics */}
            <TaskSummary summary={summary} />

            <div className="my-6 flex flex-wrap items-center justify-between gap-3">
                <div>
                    <h2 className="text-xl font-semibold text-white">
                        Kanban board
                    </h2>

                    <p className="mt-1 text-sm text-slate-400">
                        Drag tasks to update their status or order.
                    </p>
                </div>

                <button
                    type="button"
                    onClick={refreshBoard}
                    disabled={saving || Boolean(activeId)}
                    className="flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-900 px-4 py-2 text-sm text-slate-300 disabled:opacity-50"
                >
                    <RefreshCw size={15} />
                    Refresh
                </button>
            </div>

            {isArchived && (
                <div className="mb-4 rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-sm text-amber-400">
                    Restore this project to modify its tasks.
                </div>
            )}

            <div
                role="status"
                aria-live="polite"
                className="mb-4 flex items-center gap-2 text-xs text-slate-400"
            >
                {saving ? (
                    <>
                        <LoaderCircle size={14} className="animate-spin" />
                        Synchronizing board...
                    </>
                ) : (
                    <>
                        <span className="h-2 w-2 rounded-full bg-green-500" />
                        Board revision: {board.revision}
                    </>
                )}
            </div>

            <DndContext
                id={contextId}
                sensors={sensors}
                collisionDetection={detectCollision}
                onDragStart={handleDragStart}
                onDragEnd={handleDragEnd}
                onDragCancel={handleDragCancel}
            >
                <div className="overflow-x-auto pb-4">
                    <div className="grid min-w-[1120px] grid-cols-4 gap-4">
                        {TASK_STATUSES.map((status) => (
                            <KanbanColumn
                                key={status.value}
                                status={status.value}
                                label={status.label}
                                tasks={columns[status.value]}
                                locked={saving || isArchived}
                                activeId={activeId}
                                canMoveTask={canMoveTask}
                                getAssigneeName={getAssigneeName}
                                onMove={handleMove}
                                onTaskOpen={saving || activeId ? undefined : handleTaskOpen}
                            />
                        ))}
                    </div>
                </div>

                {/* Floating preview while dragging */}
                <DragOverlay dropAnimation={null}>
                    {activeTask ? (
                        <div className="cursor-grabbing">
                            <KanbanCardContent
                                task={activeTask}
                                assigneeName={getAssigneeName(activeTask)}
                            />
                        </div>
                    ) : null}
                </DragOverlay>
            </DndContext>
            {selectedTaskId && (
                <TaskDetailsModal
                    key={selectedTaskId}
                    workspaceId={workspaceId}
                    projectId={projectId}
                    taskId={selectedTaskId}
                    currentRole={currentRole}
                    projectArchived={isArchived}
                    onClose={handleTaskClose}
                />
            )}
        </section>
    );
}