import { z } from "zod";

import {
  TASK_STATUS_VALUES,
  TASK_PRIORITY_VALUES,
} from "../../constants/task.js";

const objectIdSchema = z
  .string()
  .regex(
    /^[a-fA-F0-9]{24}$/,
    "Invalid ObjectId"
  );

const dateSchema = z
  .string()
  .regex(
    /^\d{4}-\d{2}-\d{2}$/,
    "Date must be YYYY-MM-DD"
  )
  .refine((value) => {
    const date = new Date(value);

    return (
      !Number.isNaN(date.getTime()) &&
      date.toISOString().slice(0, 10) === value
    );
  }, "Invalid calendar date")
  .nullable();

const taskFields = z.object({
  title: z.string().trim().min(3).max(150),

  description: z.string().trim().max(3000),

  priority: z.enum(TASK_PRIORITY_VALUES),

  assigneeId: objectIdSchema.nullable(),

  dueDate: dateSchema,
});

export const createTaskSchema = taskFields
  .extend({
    description: taskFields.shape.description.default(""),

    priority: taskFields.shape.priority.default("MEDIUM"),

    assigneeId: objectIdSchema.nullable().default(null),

    dueDate: dateSchema.default(null),

    status: z.enum(TASK_STATUS_VALUES).default("TODO"),
  })
  .strict();

export const updateTaskSchema = taskFields
  .partial()
  .strict()
  .refine(
    (data) => Object.keys(data).length > 0,
    "At least one field must be provided"
  );

export const updateTaskStatusSchema = z
  .object({
    status: z.enum(TASK_STATUS_VALUES),
  })
  .strict();

export const listTasksSchema = z
  .object({
    status: z.enum(TASK_STATUS_VALUES).optional(),

    priority: z.enum(TASK_PRIORITY_VALUES).optional(),

    assigneeId: z
      .union([
        objectIdSchema,
        z.literal("unassigned"),
      ])
      .optional(),

    archived: z
      .enum(["true", "false"])
      .default("false"),

    page: z.coerce.number()
      .int().min(1).max(10000).default(1),

    limit: z.coerce.number()
      .int().min(1).max(50).default(20),
  })
  .strict();

export const moveTaskSchema = z
  .object({
    status: z.enum(TASK_STATUS_VALUES),

    beforeTaskId: objectIdSchema.nullable(),

    expectedRevision: z
      .number()
      .int()
      .nonnegative(),
  })
  .strict();