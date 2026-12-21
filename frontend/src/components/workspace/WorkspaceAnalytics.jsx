"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";

import {
  Folder,
  Users,
  ListChecks,
  CheckCircle2,
  Clock,
  TrendingUp,
  RefreshCw,
  Loader2,
} from "lucide-react";

import { workspaceService } from "@/services/workspace.service";
import { useAuthStore } from "@/store/authStore";

import { TASK_STATUSES } from "@/constants/task";
import { useWorkspaceRealtime } from "./useWorkspaceRealtime";

const STATUS_COLORS = {
  TODO: "bg-slate-500",
  IN_PROGRESS: "bg-blue-500",
  IN_REVIEW: "bg-amber-500",
  DONE: "bg-green-500",
};

export default function WorkspaceAnalytics({
  workspaceId,
}) {
  const user = useAuthStore(
    (state) => state.user
  );

  const userId = user?.id || user?._id;

  const [snapshot, setSnapshot] = useState(null);
  const [revision, setRevision] = useState(0);

  const scopeKey = JSON.stringify([workspaceId, userId]);

  const requestKey = JSON.stringify([
    workspaceId,
    userId,
    revision,
  ]);

  const refresh = useCallback(() => {
    setRevision((value) => value + 1);
  }, []);

  const clearAnalytics = useCallback(() => {
    setSnapshot(null);
  }, []);

  const connected = useWorkspaceRealtime({
    workspaceId,
    onRefresh: refresh,
    onAccessRevoked: clearAnalytics,
  });

  useEffect(() => {
    let active = true;

    async function loadAnalytics() {
      try {
        const data =
          await workspaceService.getAnalytics(
            workspaceId
          );

        if (active) {
          setSnapshot({
            scopeKey,
            key: requestKey,
            data,
          });
        }
      } catch (error) {
        if (active) {
          setSnapshot({
            scopeKey,
            key: requestKey,

            error:
              error.response?.data?.message ||
              "Unable to load analytics",
          });
        }
      }
    }

    if (workspaceId && userId) {
      loadAnalytics();
    }

    return () => {
      active = false;
    };
  }, [workspaceId, userId, requestKey, scopeKey]);

  const current =
    snapshot?.scopeKey === scopeKey
      ? snapshot
      : null;

  const refreshing = Boolean(current?.data && current.key !== requestKey);
  const loading = !current || Boolean(current.error && current.key !== requestKey);

  if (loading) {
    return (
      <div className="flex min-h-48 items-center justify-center">
        <Loader2 className="animate-spin text-indigo-400" />
      </div>
    );
  }

  if (current.error) {
    return (
      <div className="rounded-xl bg-red-500/10 p-5">
        <p className="text-red-400">
          {current.error}
        </p>

        <button
          type="button"
          onClick={refresh}
          className="mt-3 text-sm text-white underline"
        >
          Try again
        </button>
      </div>
    );
  }

  const {
    summary,
    byStatus,
    projects,
  } = current.data;

  const stats = [
    {
      label: "Active projects",
      value: summary.activeProjects,
      icon: Folder,
      color: "text-indigo-400",
      description:
        `${summary.archivedProjects} archived`,
    },

    {
      label: "Team members",
      value: summary.totalMembers,
      icon: Users,
      color: "text-purple-400",
    },

    {
      label: "Total tasks",
      value: summary.totalTasks,
      icon: ListChecks,
      color: "text-blue-400",
      description:
        `${summary.remainingTasks} remaining`,
    },

    {
      label: "Completed tasks",
      value: summary.completedTasks,
      icon: CheckCircle2,
      color: "text-green-400",
    },

    {
      label: "Overdue tasks",
      value: summary.overdueTasks,
      icon: Clock,
      color: "text-red-400",
    },

    {
      label: "Overall progress",
      value: `${summary.progress}%`,
      icon: TrendingUp,
      color: "text-amber-400",
    },
  ];

  return (
    <section className="mt-8">
      {/* Header */}
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h2 className="text-xl font-semibold text-white">
            Workspace analytics
          </h2>
          <p className="mt-2 flex items-center gap-2 text-xs text-slate-400"
            role="status" aria-live="polite">
            <span className={`h-2 w-2 rounded-full ${connected
              ? "bg-green-500" : "bg-slate-500"}`} />
            {connected ? "Live synchronization connected" : "Live synchronization offline"}
            {refreshing && <span> · Updating statistics...</span>}
          </p>
        </div>

        <button
          type="button"
          onClick={refresh}
          className="flex items-center gap-2 rounded-lg
            border border-slate-700 bg-slate-900
            px-4 py-2 text-sm text-slate-300"
        >
          <RefreshCw size={15} className={refreshing ? "animate-spin" : undefined} />
          Refresh
        </button>
      </div>

      {/* Statistics cards */}
      <div className="grid grid-cols-2 gap-4
        md:grid-cols-3 xl:grid-cols-6"
      >
        {stats.map((stat) => {
          const Icon = stat.icon;

          return (
            <article
              key={stat.label}
              className="rounded-xl border border-slate-800
                bg-slate-900 p-5"
            >
              <Icon
                size={22}
                className={stat.color}
              />

              <p className="mt-4 text-sm text-slate-400">
                {stat.label}
              </p>

              <h3 className="mt-2 text-2xl font-semibold text-white">
                {stat.value}
              </h3>

              {stat.description && (
                <p className="mt-2 text-xs text-slate-500">
                  {stat.description}
                </p>
              )}
            </article>
          );
        })}
      </div>

      {/* Analytics charts */}
      <div className="mt-6 grid grid-cols-1 gap-5 xl:grid-cols-2">

        {/* Status distribution */}
        <section className="rounded-xl border
          border-slate-800 bg-slate-900 p-6"
        >
          <h3 className="text-lg font-medium text-white">
            Task distribution
          </h3>

          <div className="mt-6 space-y-5">
            {TASK_STATUSES.map((status) => {
              const count =
                byStatus[status.value] || 0;

              const percentage =
                summary.totalTasks > 0
                  ? Math.round(
                      (count / summary.totalTasks) *
                        100
                    )
                  : 0;

              return (
                <div key={status.value}>
                  <div className="mb-2 flex justify-between text-sm">
                    <span className="text-slate-300">
                      {status.label}
                    </span>

                    <span className="text-slate-400">
                      {count} tasks ({percentage}%)
                    </span>
                  </div>

                  <div
                    className="h-3 overflow-hidden rounded-full bg-slate-800"
                    role="progressbar"
                    aria-label={status.label}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={percentage}
                  >
                    <div
                      className={`h-full rounded-full
                        transition-all
                        ${STATUS_COLORS[status.value]}`}
                      style={{
                        width: `${percentage}%`,
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Overall completion */}
        <section className="rounded-xl border
          border-slate-800 bg-slate-900 p-6"
        >
          <h3 className="text-lg font-medium text-white">
            Overall task completion
          </h3>

          <div className="flex flex-col items-center py-6">
            <div
              className="relative flex h-44 w-44
                items-center justify-center rounded-full"
              style={{
                background:
                  `conic-gradient(
                    #22c55e ${summary.progress}%,
                    #1e293b 0
                  )`,
              }}
              role="img"
              aria-label={`${summary.progress}% task completion`}
            >
              <div className="flex h-36 w-36
                flex-col items-center justify-center
                rounded-full bg-slate-900"
              >
                <span className="text-4xl font-semibold text-white">
                  {summary.progress}%
                </span>

                <span className="mt-1 text-xs text-slate-400">
                  Completed
                </span>
              </div>
            </div>

            <div className="mt-6 flex flex-wrap gap-6">
              <div>
                <p className="text-sm text-slate-400">
                  Completed
                </p>

                <p className="text-xl font-semibold text-green-400">
                  {summary.completedTasks}
                </p>
              </div>

              <div>
                <p className="text-sm text-slate-400">
                  Remaining
                </p>

                <p className="text-xl font-semibold text-white">
                  {summary.remainingTasks}
                </p>
              </div>
            </div>
          </div>
        </section>
      </div>

      {/* Project progress table */}
      <section className="mt-6 rounded-xl border
        border-slate-800 bg-slate-900 p-6"
      >
        <h3 className="text-lg font-medium text-white">
          Recent project progress
        </h3>

        {projects.length === 0 ? (
          <p className="py-8 text-center text-sm text-slate-400">
            No active projects yet.
          </p>
        ) : (
          <div className="mt-5 overflow-x-auto">
            <table className="w-full min-w-[650px] text-left">
              <thead>
                <tr className="border-b border-slate-800 text-xs text-slate-400">
                  <th className="pb-4">Project</th>
                  <th className="pb-4">Tasks</th>
                  <th className="pb-4">Completed</th>
                  <th className="pb-4">Overdue</th>
                  <th className="pb-4">Progress</th>
                </tr>
              </thead>

              <tbody>
                {projects.map((project) => (
                  <tr
                    key={project._id}
                    className="border-b border-slate-800 text-sm"
                  >
                    <td className="py-4 pr-4">
                      <Link
                        href={`/workspaces/${workspaceId}/projects/${project._id}`}
                        className="font-medium text-white hover:text-indigo-400"
                      >
                        {project.name}
                      </Link>

                      <p className="mt-1 text-xs text-slate-500">
                        {project.key}
                      </p>
                    </td>

                    <td className="py-4 text-slate-300">
                      {project.totalTasks}
                    </td>

                    <td className="py-4 text-green-400">
                      {project.completedTasks}
                    </td>

                    <td
                      className={`py-4 ${
                        project.overdueTasks > 0
                          ? "text-red-400"
                          : "text-slate-400"
                      }`}
                    >
                      {project.overdueTasks}
                    </td>

                    <td className="w-40 py-4">
                      <div className="flex items-center gap-3">
                        <div
                          className="h-2 flex-1 overflow-hidden rounded-full bg-slate-800"
                          role="progressbar"
                          aria-label={`${project.name} progress`}
                          aria-valuemin={0}
                          aria-valuemax={100}
                          aria-valuenow={project.progress}
                        >
                          <div
                            className="h-full rounded-full bg-indigo-500"
                            style={{
                              width:
                                `${project.progress}%`,
                            }}
                          />
                        </div>

                        <span className="text-xs text-slate-300">
                          {project.progress}%
                        </span>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </section>
  );
}
