import { z } from "zod";

export const createInvitationSchema = z
  .object({
    email: z.string().trim().email().toLowerCase(),

    role: z
      .enum(["ADMIN", "MEMBER"])
      .default("MEMBER"),
  })
  .strict();

export const invitationTokenSchema = z
  .object({
    token: z.string().regex(/^[A-Za-z0-9_-]{64}$/),
  })
  .strict();

export const updateMemberRoleSchema = z
  .object({
    role: z.enum(["ADMIN", "MEMBER"]),
  })
  .strict();