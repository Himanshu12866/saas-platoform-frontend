import asyncHandler from "../../utils/asyncHandler.js";

import {
  createInvitationSchema,
  invitationTokenSchema,
} from "./invitation.validation.js";

import {
  createInvitation,
  getInvitations,
  acceptInvitation,
  rejectInvitation,
  revokeInvitation,
} from "./invitation.service.js";

export const create = asyncHandler(async (req, res) => {
  const data = createInvitationSchema.parse(req.body);

  const invitation = await createInvitation({
    workspaceId: req.workspace.id,
    invitedBy: req.user.id,
    inviterRole: req.workspace.role,
    ...data,
  });

  res.set("Cache-Control", "no-store");

  res.status(201).json({
    success: true,
    message: "Invitation created successfully",
    data: invitation,
  });
});

export const getAll = asyncHandler(async (req, res) => {
  const invitations = await getInvitations(
    req.workspace.id
  );

  res.status(200).json({
    success: true,
    count: invitations.length,
    data: invitations,
  });
});

export const accept = asyncHandler(async (req, res) => {
  const { token } = invitationTokenSchema.parse(req.body);

  const membership = await acceptInvitation(
    req.user,
    token
  );

  res.status(200).json({
    success: true,
    message: "You have joined the workspace",
    data: membership,
  });
});

export const reject = asyncHandler(async (req, res) => {
  const { token } = invitationTokenSchema.parse(req.body);

  await rejectInvitation(req.user, token);

  res.status(200).json({
    success: true,
    message: "Invitation rejected successfully",
  });
});

export const revoke = asyncHandler(async (req, res) => {
  await revokeInvitation({
    workspaceId: req.workspace.id,
    invitationId: req.params.invitationId,
    requesterRole: req.workspace.role,
  });

  res.status(200).json({
    success: true,
    message: "Invitation revoked successfully",
  });
});