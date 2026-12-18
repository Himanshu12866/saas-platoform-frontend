"use client";

import { useState } from "react";
import { LayoutList, Columns3 } from "lucide-react";

import { useAuthStore } from "@/store/authStore";

import TaskManagement from "./TaskManagement";
import KanbanBoard from "./kanban/KanbanBoard";

export default function ProjectTaskViews(props) {
  const [view, setView] = useState("list");
  const [boardBusy, setBoardBusy] = useState(false);

  const user = useAuthStore((state) => state.user);
  const userId = user?.id || user?._id;

  const views = [
    {
      value: "list",
      label: "List view",
      icon: LayoutList,
    },
    {
      value: "board",
      label: "Board view",
      icon: Columns3,
    },
  ];

  return (
    <section className="mt-8">

      <div className="inline-flex gap-1 rounded-xl border border-slate-800 bg-slate-900 p-1">
        {views.map(({ value, label, icon: Icon }) => (
          <button
            key={value}
            type="button"
            disabled={boardBusy}
            aria-pressed={view === value}
            onClick={() => setView(value)}
            className={`flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
              view === value
                ? "bg-indigo-600 text-white"
                : "text-slate-400 hover:bg-slate-800 hover:text-white"
            }`}
          >
            <Icon size={16} />
            {label}
          </button>
        ))}
      </div>

      {view === "list" ? (
        <TaskManagement {...props} />
      ) : (
        <KanbanBoard
          key={`${props.workspaceId}:${props.projectId}:${userId}`}
          {...props}
          onBusyChange={setBoardBusy}
        />
      )}

    </section>
  );
}