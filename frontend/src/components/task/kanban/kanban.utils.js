import { TASK_STATUSES } from "@/constants/task";

export const groupTasksByStatus = (tasks) => {
  const columns = Object.fromEntries(
    TASK_STATUSES.map(({ value }) => [value, []])
  );

  tasks.forEach((task) => {
    if (columns[task.status]) {
      columns[task.status].push(task);
    }
  });

  return columns;
};

export const getBoardSummary = (tasks) => {
  const columns = groupTasksByStatus(tasks);

  const byStatus = Object.fromEntries(
    Object.entries(columns).map(
      ([status, items]) => [status, items.length]
    )
  );

  const total = tasks.length;
  const completed = byStatus.DONE;

  return {
    total,
    completed,
    remaining: total - completed,
    progress:
      total === 0
        ? 0
        : Math.round((completed / total) * 100),
    byStatus,
  };
};

export const getOptimisticBoard = (
  board,
  taskId,
  status,
  beforeTaskId
) => {
  const movingTask = board.tasks.find(
    (task) => task._id === taskId
  );

  const columns = groupTasksByStatus(board.tasks);

  if (
    !movingTask ||
    !columns[status] ||
    beforeTaskId === taskId
  ) {
    return board;
  }

  const originalOrder = columns[status].map(
    (task) => task._id
  );

  // Remove task from its original column
  columns[movingTask.status] = columns[
    movingTask.status
  ].filter((task) => task._id !== taskId);

  const destination = columns[status];

  // By default, insert at the bottom
  const index =
    beforeTaskId === null
      ? destination.length
      : destination.findIndex(
          (task) => task._id === beforeTaskId
        );

  if (index === -1) {
    return board;
  }

  // Insert into the destination column
  destination.splice(index, 0, {
    ...movingTask,
    status,
  });

  // Avoid unnecessary API requests
  const unchanged =
    movingTask.status === status &&
    originalOrder.every(
      (id, i) => id === destination[i]?._id
    );

  if (unchanged) {
    return board;
  }

  // Recalculate destination positions
  columns[status] = destination.map(
    (task, index) => ({
      ...task,
      boardPosition: index + 1,
    })
  );

  return {
    ...board,
    tasks: TASK_STATUSES.flatMap(
      ({ value }) => columns[value]
    ),
  };
};