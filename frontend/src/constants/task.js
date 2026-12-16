export const TASK_STATUSES = [
  { value: "TODO", label: "To do" },
  { value: "IN_PROGRESS", label: "In progress" },
  { value: "IN_REVIEW", label: "In review" },
  { value: "DONE", label: "Done" },
];

export const TASK_PRIORITIES = [
  { value: "LOW", label: "Low" },
  { value: "MEDIUM", label: "Medium" },
  { value: "HIGH", label: "High" },
  { value: "URGENT", label: "Urgent" },
];

export const TASK_STATUS_STYLES = {
  TODO: "bg-slate-500/15 text-slate-300",
  IN_PROGRESS: "bg-blue-500/15 text-blue-300",
  IN_REVIEW: "bg-amber-500/15 text-amber-300",
  DONE: "bg-green-500/15 text-green-300",
};

export const TASK_PRIORITY_STYLES = {
  LOW: "text-green-400",
  MEDIUM: "text-yellow-400",
  HIGH: "text-orange-400",
  URGENT: "text-red-400",
};

export const getStatusLabel = (status) =>
  TASK_STATUSES.find(
    (item) => item.value === status
  )?.label || status;