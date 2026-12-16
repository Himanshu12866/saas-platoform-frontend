export const TASK_STATUS = Object.freeze({
  TODO: "TODO",
  IN_PROGRESS: "IN_PROGRESS",
  IN_REVIEW: "IN_REVIEW",
  DONE: "DONE",
});

export const TASK_PRIORITY = Object.freeze({
  LOW: "LOW",
  MEDIUM: "MEDIUM",
  HIGH: "HIGH",
  URGENT: "URGENT",
});

export const TASK_STATUS_VALUES = Object.values(
  TASK_STATUS
);

export const TASK_PRIORITY_VALUES = Object.values(
  TASK_PRIORITY
);