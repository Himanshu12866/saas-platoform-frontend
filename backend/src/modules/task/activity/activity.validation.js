import { z } from "zod";

export const listActivitySchema = z
  .object({
    page: z.coerce
      .number()
      .int()
      .min(1)
      .max(10000)
      .default(1),

    limit: z.coerce
      .number()
      .int()
      .min(1)
      .max(50)
      .default(20),
  })
  .strict();