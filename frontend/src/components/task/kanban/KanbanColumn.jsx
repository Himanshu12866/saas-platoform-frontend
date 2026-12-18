"use client";

import { useDroppable } from "@dnd-kit/core";

import KanbanCard from "./KanbanCard";

const COLUMN_COLORS = {
    TODO: "bg-slate-400",
    IN_PROGRESS: "bg-blue-500",
    IN_REVIEW: "bg-amber-500",
    DONE: "bg-green-500",
};

export default function KanbanColumn({
    status,
    label,
    tasks,
    locked,
    activeId,
    canMoveTask,
    getAssigneeName,
    onMove,
    onTaskOpen,
}) {
    const { setNodeRef, isOver } = useDroppable({
        id: `end:${status}`,

        disabled: locked,

        data: {
            status,
            beforeTaskId: null,
        },
    });

    return (
        <section className="flex min-h-[400px] min-w-0 flex-col rounded-xl border border-slate-800 bg-slate-950/60 p-3">

            {/* Column header */}
            <div className="mb-5 flex items-center justify-between px-1">
                <div className="flex items-center gap-2">
                    <span
                        className={`h-2.5 w-2.5 rounded-full ${COLUMN_COLORS[status]}`}
                    />

                    <h2 className="text-sm font-semibold text-white">
                        {label}
                    </h2>
                </div>

                <span className="rounded-full bg-slate-800 px-2.5 py-1 text-xs text-slate-300">
                    {tasks.length}
                </span>
            </div>

            {/* Task cards */}
            <div className="flex flex-col gap-3">
                {tasks.map((task, index) => (
                    <KanbanCard
                        key={task._id}
                        task={task}
                        assigneeName={getAssigneeName(task)}
                        canMove={canMoveTask(task)}
                        locked={locked}
                        activeId={activeId}
                        canMoveUp={index > 0}
                        canMoveDown={index < tasks.length - 1}
                        onTaskOpen={onTaskOpen}
                        onMoveUp={() =>
                            onMove(
                                task._id,
                                status,
                                tasks[index - 1]._id
                            )
                        }

                        onMoveDown={() =>
                            onMove(
                                task._id,
                                status,
                                tasks[index + 2]?._id || null
                            )
                        }

                        onStatusChange={(newStatus) =>
                            onMove(task._id, newStatus, null)
                        }
                    />
                ))}
            </div>

            {/* Bottom drop zone */}
            <div
                ref={setNodeRef}
                className={`mt-3 flex min-h-20 flex-1 items-center justify-center rounded-lg border border-dashed p-3 text-center transition-colors ${isOver
                    ? "border-indigo-400 bg-indigo-500/10 text-indigo-300"
                    : "border-slate-800 text-slate-500"
                    }`}
            >
                <span className="text-xs">
                    {locked
                        ? tasks.length === 0
                            ? "No tasks"
                            : ""
                        : tasks.length === 0
                            ? "Drop a task here"
                            : "Drop here to move to bottom"}
                </span>
            </div>
        </section>
    );
}