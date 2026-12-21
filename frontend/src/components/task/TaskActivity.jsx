"use client";

import { useEffect, useState } from "react";
import {
  Plus,
  Pencil,
  ArrowRightLeft,
  ArrowUpDown,
  ArrowRight,
  Archive,
  RotateCcw,
  MessageSquare,
  Trash2,
  History,
  Loader2,
  RefreshCw,
} from "lucide-react";

import { activityService } from "@/services/activity.service";
import { useAuthStore } from "@/store/authStore";
import {
  useDeferredProjectRefresh,
} from "@/hooks/useProjectRealtime";
import {
  getStatusLabel,
  TASK_STATUS_STYLES,
} from "@/constants/task";

const ACTIVITY_CONFIG = {
  TASK_CREATED: {
    icon: Plus,
    color: "bg-green-500/15 text-green-400",
  },

  TASK_UPDATED: {
    icon: Pencil,
    color: "bg-purple-500/15 text-purple-400",
  },

  TASK_STATUS_CHANGED: {
    icon: ArrowRightLeft,
    color: "bg-blue-500/15 text-blue-400",
  },

  TASK_REORDERED: {
    icon: ArrowUpDown,
    color: "bg-indigo-500/15 text-indigo-400",
  },

  TASK_ARCHIVED: {
    icon: Archive,
    color: "bg-amber-500/15 text-amber-400",
  },

  TASK_RESTORED: {
    icon: RotateCcw,
    color: "bg-green-500/15 text-green-400",
  },

  COMMENT_CREATED: {
    icon: MessageSquare,
    color: "bg-teal-500/15 text-teal-400",
  },

  COMMENT_UPDATED: {
    icon: Pencil,
    color: "bg-slate-700 text-slate-300",
  },

  COMMENT_DELETED: {
    icon: Trash2,
    color: "bg-red-500/15 text-red-400",
  },
};

const FIELD_LABELS = {
  title: "title",
  description: "description",
  priority: "priority",
  assigneeId: "assignee",
  dueDate: "due date",
};

const getAssigneeLabel = (assignee) => {
  if (assignee == null) {
    return "Unassigned";
  }

  return assignee.name || "Unavailable member";
};

const getActivityMessage = (activity) => {
  const details = activity.details || {};

  switch (activity.action) {
    case "TASK_CREATED":
      return "created this task";

    case "TASK_UPDATED": {
      const fields = details.changedFields || [];

      const changes = [];

      if (fields.includes("assigneeId")) {
        changes.push(
          `changed the assignee from ${getAssigneeLabel(
            details.fromAssigneeId
          )} to ${getAssigneeLabel(details.toAssigneeId)}`
        );
      }

      const otherFields = fields
        .filter((field) => field !== "assigneeId")
        .map((field) => FIELD_LABELS[field] || field);

      if (otherFields.length > 0) {
        changes.push(
          `updated the ${otherFields.join(", ")}`
        );
      }

      return changes.join(" and ") || "updated the task";
    }

    case "TASK_STATUS_CHANGED":
      return "changed the task status";

    case "TASK_REORDERED":
      return `reordered this task in ${details.toStatus
        ? getStatusLabel(details.toStatus)
        : "the Kanban board"
        }`;

    case "TASK_ARCHIVED":
      return "archived this task";

    case "TASK_RESTORED":
      return "restored this task";

    case "COMMENT_CREATED":
      return "added a comment";

    case "COMMENT_UPDATED":
      return "edited a comment";

    case "COMMENT_DELETED":
      return "deleted a comment";

    default:
      return "performed an activity";
  }
};

export default function TaskActivity({
  workspaceId,
  projectId,
  taskId,
}) {
  const user = useAuthStore((state) => state.user);
  const userId = user?.id || user?._id;

  const [page, setPage] = useState(1);
  const [revision, setRevision] = useState(0);
  const [snapshot, setSnapshot] = useState(null);

  const requestKey = JSON.stringify([
    workspaceId,
    projectId,
    taskId,
    userId,
    page,
    revision,
  ]);

  // Fetch task activity history
  useEffect(() => {
    let active = true;

    async function loadActivities() {
      try {
        const result = await activityService.getAll(
          workspaceId,
          projectId,
          taskId,
          {
            page,
            limit: 20,
          }
        );

        if (active) {
          setSnapshot({
            key: requestKey,
            data: result,
          });
        }
      } catch (error) {
        if (active) {
          setSnapshot({
            key: requestKey,
            error:
              error.response?.data?.message ||
              "Unable to load activity history",
          });
        }
      }
    }

    if (userId) {
      loadActivities();
    }

    return () => {
      active = false;
    };
  }, [
    workspaceId,
    projectId,
    taskId,
    userId,
    page,
    requestKey,
  ]);

  const current =
    snapshot?.key === requestKey ? snapshot : null;

  const loading = !current;
  const activities = current?.data?.activities || [];
  const pagination = current?.data?.pagination;

  const refresh = () => {
    setPage(1);
    setRevision((value) => value + 1);
  };
  useDeferredProjectRefresh({
    workspaceId,
    projectId,
    onRefresh: refresh,
  });

  return (
    <section className="mt-6">
      {/* Header */}
      <div className="mb-6 flex items-center justify-between">
        <h3 className="flex items-center gap-2 text-lg font-semibold text-white">
          <History size={20} />
          Activity history
        </h3>

        <button
          type="button"
          onClick={refresh}
          disabled={loading}
          className="flex items-center gap-2 rounded-lg
            border border-slate-700 px-3 py-2 text-xs
            text-slate-400 hover:text-white
            disabled:opacity-50"
        >
          <RefreshCw size={14} />
          Refresh
        </button>
      </div>

      {/* Loading */}
      {loading && (
        <div className="flex justify-center py-10">
          <Loader2
            size={24}
            className="animate-spin text-indigo-400"
          />
        </div>
      )}

      {/* Error */}
      {current?.error && (
        <div className="rounded-lg bg-red-500/10 p-4 text-sm text-red-400">
          <p>{current.error}</p>

          <button
            type="button"
            onClick={refresh}
            className="mt-2 underline"
          >
            Try again
          </button>
        </div>
      )}

      {/* Empty state */}
      {!loading &&
        !current?.error &&
        activities.length === 0 && (
          <div className="rounded-xl border
            border-dashed border-slate-700 p-10
            text-center"
          >
            <History
              size={30}
              className="mx-auto mb-3 text-slate-500"
            />

            <p className="text-sm text-slate-400">
              No activity recorded yet.
            </p>
          </div>
        )}

      {/* Activity timeline */}
      <div className="space-y-0">
        {activities.map((activity, index) => {
          const config =
            ACTIVITY_CONFIG[activity.action] || {
              icon: History,
              color: "bg-slate-700 text-slate-300",
            };

          const Icon = config.icon;

          const actorName =
            activity.actorId?.name ||
            "Unavailable user";

          const details = activity.details || {};

          return (
            <div
              key={activity._id}
              className="relative flex gap-4 pb-6"
            >
              {/* Vertical timeline */}
              {index !== activities.length - 1 && (
                <div className="absolute bottom-0 left-[17px]
                  top-9 w-px bg-slate-700"
                />
              )}

              {/* Event icon */}
              <div
                className={`relative z-10 flex h-9 w-9
                  shrink-0 items-center justify-center
                  rounded-full ${config.color}`}
              >
                <Icon size={17} />
              </div>

              {/* Event details */}
              <div className="min-w-0 flex-1 pt-1">
                <p className="break-words text-sm leading-relaxed text-slate-300">
                  <span className="font-semibold text-white">
                    {actorName}
                  </span>{" "}
                  {getActivityMessage(activity)}
                </p>

                {/* Previous and new status */}
                {activity.action === "TASK_STATUS_CHANGED" && (
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    {details.fromStatus && (
                      <span
                        className={`rounded-md px-2.5 py-1 text-xs
                          ${TASK_STATUS_STYLES[
                          details.fromStatus
                          ] || "bg-slate-800 text-slate-300"
                          }`}
                      >
                        {getStatusLabel(
                          details.fromStatus
                        )}
                      </span>
                    )}

                    {details.fromStatus &&
                      details.toStatus && (
                        <ArrowRight
                          size={14}
                          className="text-slate-500"
                        />
                      )}

                    {details.toStatus && (
                      <span
                        className={`rounded-md px-2.5 py-1 text-xs
                          ${TASK_STATUS_STYLES[
                          details.toStatus
                          ] || "bg-slate-800 text-slate-300"
                          }`}
                      >
                        {getStatusLabel(
                          details.toStatus
                        )}
                      </span>
                    )}
                  </div>
                )}

                <p className="mt-2 text-xs text-slate-500">
                  {new Date(
                    activity.createdAt
                  ).toLocaleString()}
                </p>
              </div>
            </div>
          );
        })}
      </div>

      {/* Pagination */}
      {pagination && pagination.totalPages > 1 && (
        <div className="mt-4 flex items-center
          justify-between border-t border-slate-800 pt-4"
        >
          <button
            type="button"
            disabled={page <= 1}
            onClick={() =>
              setPage((value) => value - 1)
            }
            className="rounded-lg bg-slate-800 px-3 py-2
              text-xs text-white disabled:opacity-50"
          >
            Previous
          </button>

          <span className="text-xs text-slate-400">
            Page {page} of {pagination.totalPages}
          </span>

          <button
            type="button"
            disabled={!pagination.hasNextPage}
            onClick={() =>
              setPage((value) => value + 1)
            }
            className="rounded-lg bg-slate-800 px-3 py-2
              text-xs text-white disabled:opacity-50"
          >
            Next
          </button>
        </div>
      )}
    </section>
  );
}