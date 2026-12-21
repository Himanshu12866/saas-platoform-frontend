"use client";

import { useEffect, useRef, useState } from "react";
import {
    X,
    CalendarDays,
    UserRound,
    Loader2,
    Archive,
    RotateCcw,
    Trash2,
} from "lucide-react";

import toast from "react-hot-toast";
import { taskService } from "@/services/task.service";
import { workspaceService } from "@/services/workspace.service";

import {
    TASK_STATUS_STYLES,
    TASK_PRIORITY_STYLES,
    getStatusLabel,
} from "@/constants/task";

import { formatProjectDate } from "@/constants/project";
import { useAuthStore } from "@/store/authStore";
import { useRealtimeStore } from "@/store/realtimeStore";
import TaskComments from "./TaskComments";
import TaskActivity from "./TaskActivity";
export default function TaskDetailsModal({
    workspaceId,
    projectId,
    taskId,
    currentRole,
    projectArchived = false,
    onClose,
}) {
    const dialogRef = useRef(null);
    const archivePendingRef = useRef(false);
    const mountedRef = useRef(false);

    const user = useAuthStore((state) => state.user);
    const userId = user?.id || user?._id;
    const [activeTab, setActiveTab] = useState("discussion");
    const [snapshot, setSnapshot] = useState(null);
    const [revision, setRevision] = useState(0);
    const [commentsBusy, setCommentsBusy] = useState(false);
    const [archivePending, setArchivePending] = useState(false);
    const [confirmAction, setConfirmAction] = useState(null);
    const [deletePhrase, setDeletePhrase] = useState("");
    const busy = commentsBusy || archivePending;

    const requestKey = JSON.stringify([
        workspaceId,
        projectId,
        taskId,
        userId,
        revision,
    ]);

    // Open native dialog
    useEffect(() => {
        mountedRef.current = true;
        const dialog = dialogRef.current;

        if (dialog && !dialog.open) {
            dialog.showModal();
        }

        return () => {
            mountedRef.current = false;
            dialog?.close();
        };
    }, []);

    // Fetch fresh task details
    useEffect(() => {
        let active = true;

        async function loadTask() {
            try {
                const [task, members] = await Promise.all([
                    taskService.getById(
                        workspaceId,
                        projectId,
                        taskId
                    ),

                    workspaceService.getMembers(workspaceId),
                ]);

                if (active) {
                    setSnapshot({
                        key: requestKey,
                        data: { task, members },
                    });
                }
            } catch (error) {
                if (active) {
                    setSnapshot({
                        key: requestKey,
                        error:
                            error.response?.data?.message ||
                            "Unable to load task details",
                    });
                }
            }
        }

        if (userId) {
            loadTask();
        }

        return () => {
            active = false;
        };
    }, [
        workspaceId,
        projectId,
        taskId,
        userId,
        requestKey,
    ]);

    const current =
        snapshot?.key === requestKey ? snapshot : null;

    const task = current?.data?.task;

    const assignee = current?.data?.members.find(
        (member) =>
            String(member.user?._id) ===
            String(task?.assigneeId)
    )?.user;

    const readOnly =
        projectArchived || Boolean(task?.archivedAt);

    const isArchived = Boolean(task?.archivedAt);

    // The backend routes also enforce OWNER / ADMIN permissions.
    const canManageArchive = Boolean(
        task && userId &&
        !projectArchived &&
        ["OWNER", "ADMIN"].includes(currentRole)
    );

    const canDeletePermanently =
        canManageArchive && isArchived && currentRole === "OWNER";

    const archiveAction = isArchived ? "restore" : "archive";
    const selectedAction = confirmAction?.requestKey === requestKey
        ? confirmAction.action
        : null;
    const confirmationOpen =
        selectedAction === archiveAction ||
        (selectedAction === "delete" && canDeletePermanently);
    const action = confirmationOpen ? selectedAction : archiveAction;
    const deleting = action === "delete";
    const deleteConfirmed = deletePhrase.trim() === "DELETE";

    const beginConfirmation = (nextAction) => {
        setDeletePhrase("");
        setConfirmAction({ requestKey, action: nextAction });
    };

    const handleArchiveChange = async () => {
        if (!canManageArchive || busy || archivePendingRef.current ||
            !confirmationOpen ||
            (deleting && (!canDeletePermanently || !deleteConfirmed))) {
            return;
        }

        archivePendingRef.current = true;
        setArchivePending(true);
        let succeeded = false;

        try {
            if (deleting) {
                await taskService.deletePermanently(workspaceId, projectId, taskId);
                toast.success("Task permanently deleted");
            } else if (action === "restore") {
                await taskService.restore(workspaceId, projectId, taskId);
                toast.success("Task restored successfully");
            } else {
                await taskService.archive(workspaceId, projectId, taskId);
                toast.success("Task archived successfully");
            }

            succeeded = true;
        } catch (error) {
            toast.error(
                error.response?.data?.message ||
                `Unable to ${action} task`
            );

            // Reconcile in case the task changed in another browser, or a
            // successful mutation's network response was lost.
            if (mountedRef.current) {
                setRevision((value) => value + 1);
            }
        } finally {
            // Refresh this browser even if its Socket.IO connection is offline.
            // The backend publishes to other browsers and workspace analytics.
            useRealtimeStore.getState().invalidate(workspaceId, projectId);

            archivePendingRef.current = false;
            if (mountedRef.current) {
                setArchivePending(false);
                setConfirmAction(null);
                setDeletePhrase("");

                if (succeeded) {
                    onClose();
                }
            }
        }
    };

    return (
        <dialog
            ref={dialogRef}
            onCancel={(event) => {
                event.preventDefault();

                if (!busy && !archivePendingRef.current) {
                    onClose();
                }
            }}
            className="m-auto max-h-[90vh] w-[95vw] max-w-3xl
        overflow-y-auto rounded-2xl border border-slate-700
        bg-slate-900 p-6 text-white shadow-2xl
        backdrop:bg-black/70"
        >
            {/* Modal header */}
            <div className="mb-6 flex items-start justify-between gap-4">
                <div>
                    <p className="mb-2 text-sm text-indigo-400">
                        {task?.taskKey || "Task details"}
                    </p>

                    <h2 className="text-xl font-semibold">
                        {task?.title || "Task details"}
                    </h2>
                </div>

                <button
                    type="button"
                    onClick={() => {
                        if (!busy && !archivePendingRef.current) onClose();
                    }}
                    disabled={busy}
                    aria-label="Close task details"
                    className="rounded-lg bg-slate-800 p-2
            text-slate-400 hover:bg-slate-700
            hover:text-white disabled:opacity-50"
                >
                    <X size={20} />
                </button>
            </div>

            {/* Loading */}
            {!current && (
                <div className="flex justify-center py-12">
                    <Loader2
                        size={28}
                        className="animate-spin text-indigo-400"
                    />
                </div>
            )}

            {/* Error */}
            {current?.error && (
                <div className="rounded-lg bg-red-500/10 p-4 text-red-400">
                    <p>{current.error}</p>

                    <button
                        type="button"
                        onClick={() =>
                            setRevision((value) => value + 1)
                        }
                        className="mt-2 text-sm underline"
                    >
                        Try again
                    </button>
                </div>
            )}

            {/* Task information */}
            {task && (
                <>
                    <div className="flex flex-wrap gap-3">
                        <span
                            className={`rounded-full px-3 py-1 text-xs
                ${TASK_STATUS_STYLES[task.status] || ""}`}
                        >
                            {getStatusLabel(task.status)}
                        </span>

                        <span
                            className={`rounded-full bg-slate-800
                px-3 py-1 text-xs
                ${TASK_PRIORITY_STYLES[task.priority] || ""}`}
                        >
                            {task.priority}
                        </span>

                        {task.archivedAt && (
                            <span className="rounded-full bg-red-500/10
                px-3 py-1 text-xs text-red-400"
                            >
                                Archived
                            </span>
                        )}
                    </div>

                    <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <div className="rounded-xl border border-slate-800 bg-slate-950/50 p-4">
                            <p className="flex items-center gap-2 text-sm text-slate-400">
                                <UserRound size={16} />
                                Assignee
                            </p>

                            <p className="mt-2 text-sm font-medium">
                                {assignee?.name ||
                                    (task.assigneeId
                                        ? "Former or unavailable member"
                                        : "Unassigned")}
                            </p>
                        </div>

                        <div className="rounded-xl border border-slate-800 bg-slate-950/50 p-4">
                            <p className="flex items-center gap-2 text-sm text-slate-400">
                                <CalendarDays size={16} />
                                Due date
                            </p>

                            <p className="mt-2 text-sm font-medium">
                                {task.dueDate
                                    ? formatProjectDate(task.dueDate)
                                    : "No due date"}
                            </p>
                        </div>
                    </div>

                    {/* Description */}
                    <section className="mt-6">
                        <h3 className="mb-3 font-medium text-white">
                            Description
                        </h3>

                        <p className="whitespace-pre-wrap break-words
              rounded-xl bg-slate-800/50 p-4 text-sm
              leading-relaxed text-slate-300"
                        >
                            {task.description ||
                                "No description provided."}
                        </p>
                    </section>

                    {/* Task archive / restore controls */}
                    {canManageArchive && (
                        <div className="mt-6 rounded-xl border border-slate-700 p-4">
                            {confirmationOpen ? (
                                <>
                                    <p className="text-sm font-medium">
                                        {deleting
                                            ? "Permanently delete this task?"
                                            : isArchived ? "Restore this task?" : "Archive this task?"}
                                    </p>
                                    <p className="mt-2 text-xs leading-relaxed text-slate-400">
                                        {deleting
                                            ? "This task, all its comments and its activity history will be deleted. This action cannot be undone."
                                            : isArchived
                                                ? "The task will return to the active list, Kanban board and analytics."
                                                : "The task will disappear from active tasks, the board and analytics. Its comments and activity history will be preserved."}
                                    </p>
                                    {deleting && (
                                        <label className="mt-4 block text-sm text-red-300">
                                            Type DELETE to confirm
                                            <input
                                                type="text"
                                                value={deletePhrase}
                                                onChange={(event) => setDeletePhrase(event.target.value)}
                                                disabled={busy}
                                                autoComplete="off"
                                                spellCheck={false}
                                                className="mt-2 block w-full rounded-lg border border-red-500/40 bg-slate-950 px-3 py-2 text-sm text-white outline-none focus:border-red-400 disabled:opacity-50"
                                            />
                                        </label>
                                    )}
                                    <div className="mt-4 flex flex-wrap gap-2">
                                        <button
                                            type="button"
                                            onClick={handleArchiveChange}
                                            disabled={busy || (deleting && !deleteConfirmed)}
                                            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium text-white disabled:opacity-50 ${
                                                action === "restore" ? "bg-indigo-600 hover:bg-indigo-500" : "bg-red-600 hover:bg-red-500"
                                            }`}
                                        >
                                            {archivePending ? (
                                                <>
                                                    <Loader2 size={15} className="animate-spin" />
                                                    {deleting ? "Deleting..." : isArchived ? "Restoring..." : "Archiving..."}
                                                </>
                                            ) : (
                                                deleting ? "Delete permanently" : isArchived ? "Confirm restore" : "Confirm archive"
                                            )}
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setConfirmAction(null);
                                                setDeletePhrase("");
                                            }}
                                            disabled={busy}
                                            className="rounded-lg border border-slate-700 px-4 py-2 text-sm text-slate-300 hover:bg-slate-800 disabled:opacity-50"
                                        >
                                            Cancel
                                        </button>
                                    </div>
                                </>
                            ) : (
                                <div className="flex flex-wrap gap-2">
                                    <button
                                        type="button"
                                        onClick={() => beginConfirmation(archiveAction)}
                                        disabled={busy}
                                        className={`inline-flex items-center gap-2 rounded-lg border px-4 py-2 text-sm font-medium disabled:opacity-50 ${
                                            isArchived
                                                ? "border-indigo-500/30 text-indigo-300 hover:bg-indigo-500/10"
                                                : "border-red-500/30 text-red-400 hover:bg-red-500/10"
                                        }`}
                                    >
                                        {isArchived ? <RotateCcw size={16} /> : <Archive size={16} />}
                                        {isArchived ? "Restore task" : "Archive task"}
                                    </button>
                                    {canDeletePermanently && (
                                        <button
                                            type="button"
                                            onClick={() => beginConfirmation("delete")}
                                            disabled={busy}
                                            className="inline-flex items-center gap-2 rounded-lg border border-red-500/30 px-4 py-2 text-sm font-medium text-red-400 hover:bg-red-500/10 disabled:opacity-50"
                                        >
                                            <Trash2 size={16} />
                                            Delete permanently
                                        </button>
                                    )}
                                </div>
                            )}
                        </div>
                    )}

                    {/* Task collaboration tabs */}
                    <div className="mt-8">
                        <div className="flex gap-6 border-b border-slate-700">

                            <button
                                type="button"
                                disabled={busy}
                                onClick={() => setActiveTab("discussion")}
                                className={`border-b-2 px-1 pb-3 text-sm
        font-medium transition-colors disabled:opacity-50 ${activeTab === "discussion"
                                        ? "border-indigo-500 text-indigo-400"
                                        : "border-transparent text-slate-400 hover:text-white"
                                    }`}
                            >
                                Discussion
                            </button>

                            <button
                                type="button"
                                disabled={busy}
                                onClick={() => setActiveTab("activity")}
                                className={`border-b-2 px-1 pb-3 text-sm
        font-medium transition-colors disabled:opacity-50 ${activeTab === "activity"
                                        ? "border-indigo-500 text-indigo-400"
                                        : "border-transparent text-slate-400 hover:text-white"
                                    }`}
                            >
                                Activity
                            </button>
                        </div>

                        {/* Discussion stays mounted to preserve drafts */}
                        <div hidden={activeTab !== "discussion"}>
                            <TaskComments
                                key={`${workspaceId}:${projectId}:${taskId}:${userId}`}
                                workspaceId={workspaceId}
                                projectId={projectId}
                                taskId={taskId}
                                currentRole={currentRole}
                                readOnly={readOnly || archivePending}
                                onBusyChange={setCommentsBusy}
                            />
                        </div>

                        {/* Activity loads freshly whenever opened */}
                        {activeTab === "activity" && (
                            <TaskActivity
                                key={`${workspaceId}:${projectId}:${taskId}:${userId}`}
                                workspaceId={workspaceId}
                                projectId={projectId}
                                taskId={taskId}
                            />
                        )}
                    </div>
                </>
            )}
        </dialog>
    );
}
