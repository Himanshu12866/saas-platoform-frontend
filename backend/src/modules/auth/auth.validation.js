import { z } from "zod";

export const registerSchema = z.object({
  name: z.string().trim().min(2).max(50),

  email: z.string().trim().email().toLowerCase(),

  password: z
    .string()
    .min(12, "Password must contain at least 12 characters")
    .refine(
      (value) => Buffer.byteLength(value, "utf8") <= 72,
      "Password exceeds bcrypt's 72-byte limit"
    ),
});

export const loginSchema = z.object({
  email: z.string().trim().email().toLowerCase(),

  password: z
    .string()
    .min(1)
    .refine(
      (value) => Buffer.byteLength(value, "utf8") <= 72,
      "Invalid password"
    ),
});

export const deleteAccountSchema = z.object({
  password: loginSchema.shape.password,
  confirmation: z.literal("DELETE"),
});
