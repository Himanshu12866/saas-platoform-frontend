import { z } from "zod";

import {
  PROJECT_STATUS_VALUES,
  PROJECT_PRIORITY_VALUES,
} from "../../constants/project.js";

const dateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Date must be YYYY-MM-DD")
  .refine((value) => {
    const date = new Date(value);

    return (
      !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value
    );
  }, "Invalid calendar date")
  .nullable();

const projectFields = z.object({
  name: z.string().trim().min(3).max(100),

  key: z
    .string()
    .trim()
    .toUpperCase()
    .regex(
      /^[A-Z][A-Z0-9]{1,9}$/,
      "Key must contain 2-10 letters or digits and start with a letter",
    ),

  description: z.string().trim().max(1000),

  status: z.enum(PROJECT_STATUS_VALUES),

  priority: z.enum(PROJECT_PRIORITY_VALUES),

  dueDate: dateSchema,
});

export const createProjectSchema = projectFields
  .extend({
    description: projectFields.shape.description.default(""),

    status: projectFields.shape.status.default("PLANNED"),

    priority: projectFields.shape.priority.default("MEDIUM"),

    dueDate: dateSchema.default(null),
  })
  .strict();

export const updateProjectSchema = projectFields
  .omit({ key: true })
  .partial()
  .strict()
  .refine(
    (data) => Object.keys(data).length > 0,
    "At least one field must be provided",
  );

export const listProjectsSchema = z
  .object({
    search: z.string().trim().max(100).optional(),

    status: z.enum(PROJECT_STATUS_VALUES).optional(),

    archived: z.enum(["true", "false"]).default("false"),

    page: z.coerce.number().int().min(1).max(10000).default(1),

    limit: z.coerce.number().int().min(1).max(50).default(10),
  })
  .strict();
