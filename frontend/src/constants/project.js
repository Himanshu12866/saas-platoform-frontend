export const PROJECT_STATUSES = [
  { value: "PLANNED", label: "Planned" },
  { value: "ACTIVE", label: "Active" },
  { value: "ON_HOLD", label: "On hold" },
  { value: "COMPLETED", label: "Completed" },
];

export const PROJECT_PRIORITIES = [
  { value: "LOW", label: "Low" },
  { value: "MEDIUM", label: "Medium" },
  { value: "HIGH", label: "High" },
  { value: "URGENT", label: "Urgent" },
];

export const STATUS_STYLES = {
  PLANNED: "bg-slate-500/15 text-slate-300",
  ACTIVE: "bg-blue-500/15 text-blue-300",
  ON_HOLD: "bg-amber-500/15 text-amber-300",
  COMPLETED: "bg-green-500/15 text-green-300",
};

export const PRIORITY_STYLES = {
  LOW: "text-green-400",
  MEDIUM: "text-yellow-400",
  HIGH: "text-orange-400",
  URGENT: "text-red-400",
};

export const formatProjectDate = (value) => {
  if (!value) return "No deadline";

  return new Date(value).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
};