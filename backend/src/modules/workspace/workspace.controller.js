import asyncHandler from "../../utils/asyncHandler.js";

import {
  createWorkspaceSchema,
  updateWorkspaceSchema,
} from "./workspace.validation.js";

import {
  createWorkspace,
  getUserWorkspaces,
  getWorkspaceById,
  updateWorkspace,
  getWorkspaceMembers,
  deleteWorkspacePermanently,
} from "./workspace.service.js";
import {
  updateMemberRole,
  removeMember,
} from "./workspace.service.js";

import {
  updateMemberRoleSchema,
} from "../invitation/invitation.validation.js";

// Create workspace
export const create = asyncHandler(async (req, res) => {
  const data = createWorkspaceSchema.parse(req.body);

  const workspace = await createWorkspace(
    req.user.id,
    data
  );

  res.status(201).json({
    success: true,
    message: "Workspace created successfully",
    data: workspace,
  });
});

// List my workspaces
export const getAll = asyncHandler(async (req, res) => {
  const workspaces = await getUserWorkspaces(
    req.user.id
  );

  res.status(200).json({
    success: true,
    count: workspaces.length,
    data: workspaces,
  });
});

// Get workspace details
export const getById = asyncHandler(async (req, res) => {
  const workspace = await getWorkspaceById(
    req.workspace.id
  );

  res.status(200).json({
    success: true,
    data: {
      ...workspace,
      role: req.workspace.role,
    },
  });
});

// Update workspace details
export const update = asyncHandler(async (req, res) => {
  const data = updateWorkspaceSchema.parse(req.body);

  const workspace = await updateWorkspace(
    req.workspace.id,
    data
  );

  res.status(200).json({
    success: true,
    message: "Workspace updated successfully",
    data: {
      ...workspace,
      role: req.workspace.role,
    },
  });
});

// List team members
export const getMembers = asyncHandler(
  async (req, res) => {
    const members = await getWorkspaceMembers(
      req.workspace.id
    );

    res.status(200).json({
      success: true,
      count: members.length,
      data: members,
    });
  }
);

export const changeMemberRole = asyncHandler(
  async (req, res) => {
    const { role } = updateMemberRoleSchema.parse(
      req.body
    );

    const member = await updateMemberRole({
      workspaceId: req.workspace.id,
      memberId: req.params.memberId,
      role,
    });

    res.status(200).json({
      success: true,
      message: "Member role updated successfully",
      data: member,
    });
  }
);

export const deleteMember = asyncHandler(
  async (req, res) => {
    await removeMember({
      workspaceId: req.workspace.id,
      memberId: req.params.memberId,
      requesterId: req.user.id,
      requesterRole: req.workspace.role,
    });

    res.status(200).json({
      success: true,
      message: "Member removed successfully",
    });
  }
);

// Delete an entire workspace (owner and exact-name confirmation required)
export const remove = asyncHandler(async (req, res) => {
  const result = await deleteWorkspacePermanently({
    workspaceId: req.workspace.id,
    requesterId: req.user.id,
    requesterRole: req.workspace.role,
    confirmation: req.body?.confirmation,
  });

  res.status(200).json({
    success: true,
    message: "Workspace permanently deleted",
    data: result,
  });
});
