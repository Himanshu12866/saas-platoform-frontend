import { z } from "zod";

export const createWorkspaceSchema = z
  .object({
    name: z.string().trim().min(2).max(80),

    description: z
      .string()
      .trim()
      .max(500)
      .optional(),
  })
  .strict();

export const updateWorkspaceSchema =
  createWorkspaceSchema
    .partial()
    .refine(
      (data) => Object.keys(data).length > 0,
      {
        message: "At least one field is required",
      }
    );