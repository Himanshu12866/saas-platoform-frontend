"use client";

import { useState } from "react";
import { LayoutList, Columns3 } from "lucide-react";

import { useAuthStore } from "@/store/authStore";

import TaskManagement from "./TaskManagement";
import KanbanBoard from "./kanban/KanbanBoard";
import {
  useProjectRealtime,
} from "@/hooks/useProjectRealtime";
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
 const connected = useProjectRealtime({
  workspaceId: props.workspaceId,
  projectId: props.projectId,
});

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
            className={`flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${view === value
              ? "bg-indigo-600 text-white"
              : "text-slate-400 hover:bg-slate-800 hover:text-white"
              }`}
          >
            <Icon size={16} />
            {label}
          </button>
        ))}
        <div className="flex items-center gap-2 text-xs">
          <span
            className={`h-2.5 w-2.5 rounded-full ${connected
              ? "bg-green-500"
              : "bg-slate-500"
              }`}
          />

          <span className="text-slate-400">
            {connected
              ? "Live synchronization connected"
              : "Live synchronization offline"}
          </span>
        </div>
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