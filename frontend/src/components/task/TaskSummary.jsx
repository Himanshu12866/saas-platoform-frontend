import {
  ListChecks,
  CheckCircle2,
  Clock3,
  TrendingUp,
} from "lucide-react";

import { TASK_STATUSES } from "@/constants/task";

export default function TaskSummary({ summary }) {
  const stats = [
    {
      label: "Total tasks",
      value: summary.total,
      icon: ListChecks,
      color: "text-indigo-400",
    },
    {
      label: "Completed",
      value: summary.completed,
      icon: CheckCircle2,
      color: "text-green-400",
    },
    {
      label: "Remaining",
      value: summary.remaining,
      icon: Clock3,
      color: "text-amber-400",
    },
    {
      label: "Completion",
      value: `${summary.progress}%`,
      icon: TrendingUp,
      color: "text-blue-400",
    },
  ];

  const statusColors = {
    TODO: "bg-slate-500",
    IN_PROGRESS: "bg-blue-500",
    IN_REVIEW: "bg-amber-500",
    DONE: "bg-green-500",
  };

  return (
    <section>
      <div className="grid grid-cols-2
        xl:grid-cols-4 gap-4">

        {stats.map((item) => {
          const Icon = item.icon;

          return (
            <div
              key={item.label}
              className="bg-slate-900 border
                border-slate-800 rounded-xl p-5"
            >
              <Icon
                size={22}
                className={item.color}
              />

              <p className="text-sm text-slate-400 mt-4">
                {item.label}
              </p>

              <h3 className="text-3xl font-semibold mt-2">
                {item.value}
              </h3>
            </div>
          );
        })}
      </div>

      <div className="bg-slate-900 border
        border-slate-800 rounded-xl p-5 mt-5">

        <div className="flex items-center
          justify-between gap-3">

          <h3 className="font-medium">
            Project task progress
          </h3>

          <span className="text-green-400 font-semibold">
            {summary.progress}%
          </span>
        </div>

        <div
          role="progressbar"
          aria-label="Project task completion"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={summary.progress}
          className="h-3 bg-slate-800
            rounded-full overflow-hidden mt-4"
        >
          <div
            className="h-full bg-green-500
              rounded-full transition-all duration-500"
            style={{
              width: `${summary.progress}%`,
            }}
          />
        </div>

        <div className="flex flex-wrap gap-5 mt-5">
          {TASK_STATUSES.map((item) => (
            <div
              key={item.value}
              className="flex items-center gap-2
                text-xs text-slate-400"
            >
              <span
                className={`w-2.5 h-2.5 rounded-full
                  ${statusColors[item.value]}`}
              />

              {item.label}:{" "}
              {summary.byStatus[item.value] || 0}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}