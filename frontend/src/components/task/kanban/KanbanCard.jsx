"use client";

import {
    useDraggable,
    useDroppable,
} from "@dnd-kit/core";

import {
    GripVertical,
    CalendarDays,
    ArrowUp,
    ArrowDown,
    Lock,
} from "lucide-react";

import {
    TASK_STATUSES,
    TASK_PRIORITY_STYLES,
} from "@/constants/task";

import { formatProjectDate } from "@/constants/project";

export function KanbanCardContent({
    task,
    assigneeName,
    handle,
    children,
    onTaskOpen,
}) {
    return (
        <article className="rounded-xl border border-slate-700 bg-slate-900 p-4 shadow-sm">

            <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-400">
                    {task.taskKey}
                </span>

                {handle}
            </div>

            <h3 className="mt-3 break-words text-sm font-semibold text-white">
                {onTaskOpen ? (
                    <button
                        type="button"
                        onClick={(event) => {
                            event.stopPropagation();
                            onTaskOpen(task._id);
                        }}
                        className="text-left font-medium text-white hover:text-indigo-400 hover:underline"
                    >
                        {task.title}
                    </button>
                ) : (
                    task.title
                )}
            </h3>

            {task.description && (
                <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-slate-400">
                    {task.description}
                </p>
            )}

            <div className="mt-4 flex items-center justify-between gap-2">
                <span
                    className={`rounded-md bg-slate-800 px-2 py-1 text-xs font-semibold ${TASK_PRIORITY_STYLES[task.priority] || ""
                        }`}
                >
                    {task.priority}
                </span>

                <div className="flex min-w-0 items-center gap-2">
                    <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-indigo-500/20 text-xs font-semibold text-indigo-300">
                        {assigneeName?.charAt(0).toUpperCase() || "?"}
                    </div>

                    <span className="truncate text-xs text-slate-400">
                        {assigneeName || "Unassigned"}
                    </span>
                </div>
            </div>

            {task.dueDate && (
                <div className="mt-3 flex items-center gap-2 text-xs text-slate-400">
                    <CalendarDays size={13} />
                    {formatProjectDate(task.dueDate)}
                </div>
            )}

            {children}
        </article>
    );
}

export default function KanbanCard({
    task,
    assigneeName,
    canMove,
    locked,
    activeId,
    canMoveUp,
    canMoveDown,
    onMoveUp,
    onMoveDown,
    onStatusChange,
    onTaskOpen,
}) {
    const {
        attributes,
        listeners,
        setNodeRef: setDraggableRef,
        setActivatorNodeRef,
        isDragging,
    } = useDraggable({
        id: task._id,
        disabled: locked || !canMove,
    });

    const {
        setNodeRef: setDroppableRef,
        isOver,
    } = useDroppable({
        id: `before:${task._id}`,

        disabled: locked || activeId === task._id,

        data: {
            status: task.status,
            beforeTaskId: task._id,
        },
    });

    const controlsDisabled = locked || Boolean(activeId);

    return (
        <div ref={setDroppableRef} className="relative">

            {/* Insertion indicator */}
            {isOver && (
                <div className="absolute -top-1.5 left-0 right-0 h-1 rounded-full bg-indigo-400" />
            )}

            <div
                ref={setDraggableRef}
                className={isDragging ? "opacity-30" : ""}
            >
                <KanbanCardContent
                    task={task}
                    assigneeName={assigneeName}
                    onTaskOpen={onTaskOpen}
                    handle={
                        canMove ? (
                            <button
                                ref={setActivatorNodeRef}
                                type="button"
                                {...attributes}
                                {...listeners}
                                disabled={locked}
                                aria-label={`Drag ${task.taskKey}`}
                                className="touch-none cursor-grab rounded p-1 text-slate-400 hover:text-white active:cursor-grabbing disabled:cursor-not-allowed"
                            >
                                <GripVertical size={18} />
                            </button>
                        ) : (
                            <Lock size={14} className="text-slate-500" />
                        )
                    }
                >

                    {/* Alternative movement controls */}
                    {canMove && (
                        <div className="mt-4 flex items-center gap-2 border-t border-slate-800 pt-3">
                            <select
                                aria-label={`Status of ${task.taskKey}`}
                                value={task.status}
                                disabled={controlsDisabled}
                                onChange={(e) =>
                                    onStatusChange(e.target.value)
                                }
                                className="min-w-0 flex-1 rounded-md bg-slate-800 px-2 py-1.5 text-xs text-white"
                            >
                                {TASK_STATUSES.map((status) => (
                                    <option
                                        key={status.value}
                                        value={status.value}
                                    >
                                        {status.label}
                                    </option>
                                ))}
                            </select>

                            <button
                                type="button"
                                aria-label={`Move ${task.taskKey} up`}
                                title="Move up"
                                disabled={controlsDisabled || !canMoveUp}
                                onClick={onMoveUp}
                                className="rounded bg-slate-800 p-1.5 text-slate-300 hover:bg-slate-700 disabled:opacity-30"
                            >
                                <ArrowUp size={14} />
                            </button>

                            <button
                                type="button"
                                aria-label={`Move ${task.taskKey} down`}
                                title="Move down"
                                disabled={
                                    controlsDisabled || !canMoveDown
                                }
                                onClick={onMoveDown}
                                className="rounded bg-slate-800 p-1.5 text-slate-300 hover:bg-slate-700 disabled:opacity-30"
                            >
                                <ArrowDown size={14} />
                            </button>
                        </div>
                    )}

                </KanbanCardContent>
            </div>
        </div>
    );
}