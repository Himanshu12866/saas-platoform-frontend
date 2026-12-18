import TaskActivity, {
  TASK_ACTIVITY,
} from "./activity.model.js";

export { TASK_ACTIVITY };

export const recordTaskActivity = async ({
  workspaceId,
  projectId,
  taskId,
  actorId,
  action,
  details = {},
  session,
}) => {
  if (!session?.inTransaction()) {
    throw new Error(
      "Task activity must be recorded inside a transaction"
    );
  }

  const [activity] = await TaskActivity.create(
    [
      {
        workspaceId,
        projectId,
        taskId,
        actorId,
        action,
        details,
      },
    ],
    { session }
  );

  return activity;
};