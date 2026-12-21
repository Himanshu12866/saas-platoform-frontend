"use client";

import { useEffect, useState } from "react";
import TaskDetailsModal from "./TaskDetailsModal";
import {
    Plus,
    Pencil,
    Archive,
    ArchiveRestore,
    Flag,
    Lock,
    ListChecks,
    LoaderCircle,
    ChevronLeft,
    ChevronRight,
} from "lucide-react";

import toast from "react-hot-toast";

import { useAuthStore } from "@/store/authStore";
import { taskService } from "@/services/task.service";
import { workspaceService } from "@/services/workspace.service";

import {
    TASK_STATUSES,
    TASK_PRIORITIES,
    TASK_STATUS_STYLES,
    TASK_PRIORITY_STYLES,
    getStatusLabel,
} from "@/constants/task";

import { formatProjectDate } from "@/constants/project";

import TaskFormModal from "./TaskFormModal";
import TaskSummary from "./TaskSummary";
import {
    useDeferredProjectRefresh,
} from "@/hooks/useProjectRealtime";
const initialFilters = {
    status: "",
    priority: "",
    assigneeId: "",
    archived: "false",
    page: 1,
};

export default function TaskManagement({
    workspaceId,
    projectId,
    projectName,
    currentRole,
    projectArchived,
}) {
    const user = useAuthStore((state) => state.user);
    const userId = user?.id || user?._id;

    const [selectedTaskId, setSelectedTaskId] = useState(null);
    const [filters, setFilters] = useState(initialFilters);
    const [revision, setRevision] = useState(0);
    const [snapshot, setSnapshot] = useState(null);

    const [modal, setModal] = useState(null);
    const [busy, setBusy] = useState(false);

    const canManage =
        ["OWNER", "ADMIN"].includes(currentRole) &&
        !projectArchived;

    const requestKey = JSON.stringify([
        workspaceId,
        projectId,
        userId,
        filters,
        revision,
    ]);

    // Fetch tasks, members and actual project statistics
    useEffect(() => {
        let active = true;

        const loadData = async () => {
            try {
                const params = {
                    archived: filters.archived,
                    page: filters.page,
                    limit: 20,

                    ...(filters.status && {
                        status: filters.status,
                    }),

                    ...(filters.priority && {
                        priority: filters.priority,
                    }),

                    ...(filters.assigneeId && {
                        assigneeId: filters.assigneeId,
                    }),
                };

                const [result, summary, members] =
                    await Promise.all([
                        taskService.getAll(
                            workspaceId,
                            projectId,
                            params
                        ),

                        taskService.getSummary(
                            workspaceId,
                            projectId
                        ),

                        workspaceService.getMembers(workspaceId),
                    ]);

                if (active) {
                    setSnapshot({
                        key: requestKey,
                        data: {
                            ...result,
                            summary,
                            members,
                        },
                    });
                }
            } catch (error) {
                if (active) {
                    setSnapshot({
                        key: requestKey,
                        error:
                            error.response?.data?.message ||
                            "Unable to load project tasks",
                    });
                }
            }
        };

        loadData();

        return () => {
            active = false;
        };
    }, [
        workspaceId,
        projectId,
        filters,
        requestKey,
    ]);

    // Never display an older request's results
    const currentSnapshot =
        snapshot?.key === requestKey
            ? snapshot
            : null;

    const data = currentSnapshot?.data;
    const error = currentSnapshot?.error;

    const loading = !currentSnapshot;

    // Reload after successful mutations
    const refresh = () => {
        setFilters((previous) => ({
            ...previous,
            page: 1,
        }));

        setRevision((previous) => previous + 1);
    };
    useDeferredProjectRefresh({
        workspaceId,
        projectId,

        blocked:
            busy ||
            Boolean(modal) ||
            Boolean(selectedTaskId),

        onRefresh: refresh,
    });

    const updateFilters = (changes) => {
        setFilters((previous) => ({
            ...previous,
            ...changes,
            page: 1,
        }));
    };

    const canChangeStatus = (task) => {
        if (projectArchived || task.archivedAt) {
            return false;
        }

        return (
            canManage ||
            (
                currentRole === "MEMBER" &&
                Boolean(userId) &&
                task.assigneeId === userId
            )
        );
    };

    // Update task status
    const handleStatusChange = async (task, status) => {
        if (
            busy ||
            !canChangeStatus(task) ||
            task.status === status
        ) {
            return;
        }

        setBusy(true);

        try {
            await taskService.updateStatus(
                workspaceId,
                projectId,
                task._id,
                status
            );

            toast.success("Task status updated");

            refresh();
        } catch (error) {
            toast.error(
                error.response?.data?.message ||
                "Unable to update task status"
            );
        } finally {
            setBusy(false);
        }
    };

    // Archive or restore task
    const handleArchive = async (task) => {
        if (busy || !canManage) return;

        const isArchived = Boolean(task.archivedAt);

        const action = isArchived ? "Restore" : "Archive";

        if (
            !window.confirm(
                `${action} ${task.taskKey}: ${task.title}?`
            )
        ) {
            return;
        }

        setBusy(true);

        try {
            if (isArchived) {
                await taskService.restore(
                    workspaceId,
                    projectId,
                    task._id
                );
            } else {
                await taskService.archive(
                    workspaceId,
                    projectId,
                    task._id
                );
            }

            toast.success(
                isArchived
                    ? "Task restored"
                    : "Task archived"
            );

            refresh();
        } catch (error) {
            toast.error(
                error.response?.data?.message ||
                "Unable to modify task"
            );
        } finally {
            setBusy(false);
        }
    };

    const controlClass = `bg-slate-900 border
    border-slate-700 rounded-lg px-3 py-2.5
    text-sm outline-none focus:border-indigo-500
    disabled:opacity-50`;

    const getAssignee = (task) =>
        data?.members.find(
            (member) =>
                member.user?._id === task.assigneeId
        )?.user;

    return (
        <section className="mt-8">
            {/* Project statistics */}
            {data && (
                <TaskSummary summary={data.summary} />
            )}

            {/* Task heading */}
            <div className="flex flex-wrap items-center
        justify-between gap-4 mt-8">

                <div>
                    <h2 className="text-2xl font-bold">
                        Project tasks
                    </h2>

                    <p className="text-sm text-slate-400 mt-2">
                        Manage, assign and track project work.
                    </p>
                </div>

                {canManage && (
                    <button
                        onClick={() => setModal({ task: null })}
                        disabled={loading || !data || busy}
                        className="flex items-center gap-2
              bg-indigo-600 hover:bg-indigo-500
              px-5 py-3 rounded-lg text-sm
              cursor-pointer disabled:opacity-50"
                    >
                        <Plus size={18} />
                        New task
                    </button>
                )}
            </div>

            {/* Archived project warning */}
            {projectArchived && (
                <p className="text-sm text-amber-300
          bg-amber-500/10 rounded-lg p-4 mt-5">

                    Restore this project to modify its tasks.
                </p>
            )}

            {/* Current and archived task tabs */}
            <div className="flex gap-6 mt-7
        border-b border-slate-800">

                {[
                    { value: "false", label: "Current tasks" },
                    { value: "true", label: "Archived tasks" },
                ].map((item) => (
                    <button
                        key={item.value}
                        disabled={busy}
                        onClick={() =>
                            updateFilters({
                                archived: item.value,
                            })
                        }
                        className={`pb-3 text-sm cursor-pointer ${filters.archived === item.value
                            ? "text-indigo-400 border-b-2 border-indigo-500"
                            : "text-slate-400"
                            }`}
                    >
                        {item.label}
                    </button>
                ))}
            </div>

            {/* Filters */}
            <div className="flex flex-wrap gap-3 mt-5">
                <select
                    aria-label="Filter by status"
                    value={filters.status}
                    disabled={busy}
                    onChange={(event) =>
                        updateFilters({
                            status: event.target.value,
                        })
                    }
                    className={controlClass}
                >
                    <option value="">All statuses</option>

                    {TASK_STATUSES.map((item) => (
                        <option
                            key={item.value}
                            value={item.value}
                        >
                            {item.label}
                        </option>
                    ))}
                </select>

                <select
                    aria-label="Filter by priority"
                    value={filters.priority}
                    disabled={busy}
                    onChange={(event) =>
                        updateFilters({
                            priority: event.target.value,
                        })
                    }
                    className={controlClass}
                >
                    <option value="">All priorities</option>

                    {TASK_PRIORITIES.map((item) => (
                        <option
                            key={item.value}
                            value={item.value}
                        >
                            {item.label}
                        </option>
                    ))}
                </select>

                <select
                    aria-label="Filter by assignee"
                    value={filters.assigneeId}
                    disabled={loading || busy || !data}
                    onChange={(event) =>
                        updateFilters({
                            assigneeId: event.target.value,
                        })
                    }
                    className={controlClass}
                >
                    <option value="">All assignees</option>

                    <option value="unassigned">
                        Unassigned
                    </option>

                    {!data &&
                        filters.assigneeId &&
                        filters.assigneeId !== "unassigned" && (
                            <option value={filters.assigneeId}>
                                Loading selected assignee...
                            </option>
                        )}

                    {data?.members
                        .filter((member) => member.user?._id)
                        .map((member) => (
                            <option
                                key={member.user._id}
                                value={member.user._id}
                            >
                                {member.user.name}
                            </option>
                        ))}
                </select>

                <button
                    disabled={busy}
                    onClick={() => setFilters(initialFilters)}
                    className="text-sm text-slate-400
            hover:text-white px-3 cursor-pointer"
                >
                    Reset filters
                </button>
            </div>

            {/* Loading state */}
            {loading && (
                <div className="flex justify-center py-16">
                    <LoaderCircle
                        size={30}
                        className="animate-spin text-indigo-400"
                    />
                </div>
            )}

            {/* Error state */}
            {error && (
                <div className="mt-6">
                    <p className="text-red-400">{error}</p>

                    <button
                        onClick={refresh}
                        className="text-indigo-400 mt-3
              cursor-pointer"
                    >
                        Try again
                    </button>
                </div>
            )}

            {/* Empty state */}
            {data && data.tasks.length === 0 && (
                <div className="border border-dashed
          border-slate-700 rounded-xl
          text-center py-14 mt-6">

                    <ListChecks
                        size={40}
                        className="text-slate-600 mx-auto"
                    />

                    <h3 className="font-medium mt-4">
                        No tasks found
                    </h3>

                    <p className="text-sm text-slate-400 mt-2">
                        Try changing your filters or create a task
                        if you have permission.
                    </p>
                </div>
            )}

            {/* Task table */}
            {data && data.tasks.length > 0 && (
                <div className="bg-slate-900 border
          border-slate-800 rounded-xl
          overflow-x-auto mt-6">

                    <table className="w-full text-left
            min-w-[900px]">

                        <thead className="bg-slate-950/50
              text-xs uppercase text-slate-400">

                            <tr>
                                <th className="p-4">Task</th>
                                <th className="p-4">Status</th>
                                <th className="p-4">Priority</th>
                                <th className="p-4">Assignee</th>
                                <th className="p-4">Due date</th>
                                <th className="p-4">Actions</th>
                            </tr>
                        </thead>

                        <tbody>
                            {data.tasks.map((task) => {
                                const assignee = getAssignee(task);

                                return (
                                    <tr
                                        key={task._id}
                                        className="border-t border-slate-800
                      hover:bg-slate-800/30"
                                    >
                                        {/* Task information */}
                                        <td className="p-4 max-w-xs">
                                            <p className="text-xs text-indigo-400">
                                                {task.taskKey}
                                            </p>

                                            <button
                                                type="button"
                                                disabled={busy}
                                                onClick={() => setSelectedTaskId(task._id)}
                                                className="text-left font-medium text-white
    hover:text-indigo-400 hover:underline
    disabled:opacity-50"
                                            >
                                                {task.title}
                                            </button>

                                            {task.description && (
                                                <details className="mt-2 text-xs
                          text-slate-400">

                                                    <summary className="cursor-pointer">
                                                        View description
                                                    </summary>

                                                    <p className="mt-2 whitespace-pre-wrap
                            break-words leading-relaxed">

                                                        {task.description}
                                                    </p>
                                                </details>
                                            )}
                                        </td>

                                        {/* Status control */}
                                        <td className="p-4">
                                            {canChangeStatus(task) ? (
                                                <select
                                                    aria-label={`Status of ${task.taskKey}`}
                                                    value={task.status}
                                                    disabled={busy}
                                                    onChange={(event) =>
                                                        handleStatusChange(
                                                            task,
                                                            event.target.value
                                                        )
                                                    }
                                                    className={`rounded-lg px-3 py-2
                            text-xs outline-none
                            cursor-pointer
                            ${TASK_STATUS_STYLES[task.status]}`}
                                                >
                                                    {TASK_STATUSES.map((item) => (
                                                        <option
                                                            key={item.value}
                                                            value={item.value}
                                                            className="bg-slate-900 text-white"
                                                        >
                                                            {item.label}
                                                        </option>
                                                    ))}
                                                </select>
                                            ) : (
                                                <span
                                                    className={`px-3 py-1.5
                            text-xs rounded-md
                            ${TASK_STATUS_STYLES[task.status]}`}
                                                >
                                                    {getStatusLabel(task.status)}
                                                </span>
                                            )}
                                        </td>

                                        {/* Priority */}
                                        <td className="p-4">
                                            <div
                                                className={`flex items-center
                          gap-2 text-xs
                          ${TASK_PRIORITY_STYLES[task.priority]}`}
                                            >
                                                <Flag size={15} />
                                                {task.priority}
                                            </div>
                                        </td>

                                        {/* Assignee */}
                                        <td className="p-4">
                                            {assignee ? (
                                                <div className="flex items-center gap-2">
                                                    <div className="w-8 h-8 rounded-full
                            bg-indigo-600 flex items-center
                            justify-center text-xs shrink-0">

                                                        {assignee.name
                                                            ?.slice(0, 2)
                                                            .toUpperCase()}
                                                    </div>

                                                    <span className="text-sm">
                                                        {assignee.name}

                                                        {task.assigneeId === userId && (
                                                            <span className="text-xs
                                text-slate-500 ml-1">
                                                                (You)
                                                            </span>
                                                        )}
                                                    </span>
                                                </div>
                                            ) : (
                                                <span className="text-xs text-slate-500">
                                                    {task.assigneeId
                                                        ? "Former or unavailable member"
                                                        : "Unassigned"}
                                                </span>
                                            )}
                                        </td>

                                        {/* Deadline */}
                                        <td className="p-4 text-xs
                      text-slate-400">

                                            {formatProjectDate(task.dueDate)}
                                        </td>

                                        {/* Management actions */}
                                        <td className="p-4">
                                            {canManage ? (
                                                <div className="flex gap-2">
                                                    {!task.archivedAt && (
                                                        <button
                                                            disabled={busy}
                                                            title="Edit task"
                                                            aria-label={`Edit ${task.taskKey}`}
                                                            onClick={() => setModal({ task })}
                                                            className="p-2 text-slate-400
                                hover:text-indigo-400
                                cursor-pointer
                                disabled:opacity-50"
                                                        >
                                                            <Pencil size={17} />
                                                        </button>
                                                    )}

                                                    <button
                                                        disabled={busy}
                                                        title={
                                                            task.archivedAt
                                                                ? "Restore task"
                                                                : "Archive task"
                                                        }
                                                        aria-label={
                                                            `${task.archivedAt ? "Restore" : "Archive"} ${task.taskKey}`
                                                        }
                                                        onClick={() => handleArchive(task)}
                                                        className="p-2 text-slate-400
                              hover:text-amber-400
                              cursor-pointer
                              disabled:opacity-50"
                                                    >
                                                        {task.archivedAt ? (
                                                            <ArchiveRestore size={18} />
                                                        ) : (
                                                            <Archive size={18} />
                                                        )}
                                                    </button>
                                                </div>
                                            ) : (
                                                <Lock
                                                    size={16}
                                                    className="text-slate-600"
                                                />
                                            )}
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </div>
            )}

            {/* Pagination */}
            {data && (
                <div className="flex flex-wrap items-center
          justify-between gap-4 mt-6">

                    <p className="text-sm text-slate-400">
                        {data.pagination.total} matching tasks
                    </p>

                    <div className="flex items-center gap-4">
                        <button
                            disabled={filters.page <= 1 || busy}
                            aria-label="Previous task page"
                            onClick={() =>
                                setFilters((previous) => ({
                                    ...previous,
                                    page: previous.page - 1,
                                }))
                            }
                            className={`${controlClass} cursor-pointer`}
                        >
                            <ChevronLeft size={17} />
                        </button>

                        <span className="text-sm text-slate-400">
                            Page {filters.page} of{" "}
                            {Math.max(data.pagination.totalPages, 1)}
                        </span>

                        <button
                            disabled={
                                !data.pagination.hasNextPage || busy
                            }
                            aria-label="Next task page"
                            onClick={() =>
                                setFilters((previous) => ({
                                    ...previous,
                                    page: previous.page + 1,
                                }))
                            }
                            className={`${controlClass} cursor-pointer`}
                        >
                            <ChevronRight size={17} />
                        </button>
                    </div>
                </div>
            )}

            {/* Create / edit task modal */}
            {modal && data && canManage && (
                <TaskFormModal
                    workspaceId={workspaceId}
                    projectId={projectId}
                    projectName={projectName}
                    members={data.members}
                    task={modal.task}
                    onClose={() => setModal(null)}
                    onSuccess={refresh}
                />
            )}

            {selectedTaskId && (
                <TaskDetailsModal
                    key={selectedTaskId}
                    workspaceId={workspaceId}
                    projectId={projectId}
                    taskId={selectedTaskId}
                    currentRole={currentRole}
                    projectArchived={projectArchived}
                    onClose={() => setSelectedTaskId(null)}
                />
            )}
        </section>
    );
}