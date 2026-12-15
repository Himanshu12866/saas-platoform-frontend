import Link from "next/link";

import {
  ArrowUpRight,
  CalendarDays,
  Flag,
  Archive,
} from "lucide-react";

import {
  STATUS_STYLES,
  PRIORITY_STYLES,
  formatProjectDate,
} from "@/constants/project";

export default function ProjectCard({
  workspaceId,
  project,
}) {
  return (
    <Link
      href={`/workspaces/${workspaceId}/projects/${project._id}`}
      className="group block bg-slate-900
        border border-slate-800 hover:border-indigo-500/60
        rounded-2xl p-5 transition-colors"
    >
      <div className="flex justify-between items-start gap-3">
        <div className="bg-indigo-500/15 text-indigo-300
          min-w-12 h-12 px-2 rounded-xl flex items-center
          justify-center font-bold text-sm">
          {project.key}
        </div>

        <ArrowUpRight
          size={20}
          className="text-slate-500
            group-hover:text-indigo-400 transition-colors"
        />
      </div>

      <h2 className="text-lg font-semibold mt-5 break-words">
        {project.name}
      </h2>

      <p className="text-sm text-slate-400 mt-2
        line-clamp-2 min-h-10">
        {project.description || "No description provided."}
      </p>

      <div className="flex items-center flex-wrap gap-3 mt-5">
        <span
          className={`text-xs rounded-md px-2.5 py-1.5
            ${STATUS_STYLES[project.status] || ""}`}
        >
          {project.status.replaceAll("_", " ")}
        </span>

        <span
          className={`flex items-center gap-1.5 text-xs
            ${PRIORITY_STYLES[project.priority] || ""}`}
        >
          <Flag size={13} />
          {project.priority}
        </span>

        {project.archivedAt && (
          <span className="text-xs text-slate-400
            flex items-center gap-1">
            <Archive size={13} />
            Archived
          </span>
        )}
      </div>

      <div className="border-t border-slate-800 mt-5 pt-4
        flex items-center gap-2 text-xs text-slate-400">

        <CalendarDays size={16} />

        {formatProjectDate(project.dueDate)}
      </div>
    </Link>
  );
}