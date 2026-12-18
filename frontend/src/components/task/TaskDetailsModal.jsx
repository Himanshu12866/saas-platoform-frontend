"use client";

import { useEffect, useRef, useState } from "react";
import {
    X,
    CalendarDays,
    UserRound,
    Loader2,
} from "lucide-react";

import { taskService } from "@/services/task.service";
import { workspaceService } from "@/services/workspace.service";

import {
    TASK_STATUS_STYLES,
    TASK_PRIORITY_STYLES,
    getStatusLabel,
} from "@/constants/task";

import { formatProjectDate } from "@/constants/project";
import { useAuthStore } from "@/store/authStore";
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

    const user = useAuthStore((state) => state.user);
    const userId = user?.id || user?._id;
    const [activeTab, setActiveTab] = useState("discussion");
    const [snapshot, setSnapshot] = useState(null);
    const [revision, setRevision] = useState(0);
    const [busy, setBusy] = useState(false);

    const requestKey = JSON.stringify([
        workspaceId,
        projectId,
        taskId,
        userId,
        revision,
    ]);

    // Open native dialog
    useEffect(() => {
        const dialog = dialogRef.current;

        if (dialog && !dialog.open) {
            dialog.showModal();
        }

        return () => {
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

    return (
        <dialog
            ref={dialogRef}
            onCancel={(event) => {
                event.preventDefault();

                if (!busy) {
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
                    onClick={onClose}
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

                    {/* Discussion */}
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
                                readOnly={readOnly}
                                onBusyChange={setBusy}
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