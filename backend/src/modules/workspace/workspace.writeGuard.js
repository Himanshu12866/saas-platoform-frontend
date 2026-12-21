import mongoose from "mongoose";
import Workspace from "./workspace.model.js";
import ApiError from "../../utils/ApiError.js";

// Must be called in the SAME transaction as the child creation.
// A real write to the parent prevents a stale snapshot from creating an
// orphaned project/invitation/membership after the workspace is deleted.
export const lockWorkspaceForWrite = async (workspaceId, session) => {
  if (!session?.inTransaction()) {
    throw new Error("Workspace write guard requires an active transaction");
  }

  if (!mongoose.isObjectIdOrHexString(workspaceId)) {
    throw new ApiError(400, "Invalid workspace ID");
  }

  const workspace = await Workspace.findOneAndUpdate(
    { _id: workspaceId },
    { $inc: { mutationRevision: 1 } },
    {
      new: true,
      session,
      timestamps: false,
    }
  ).lean();

  if (!workspace) {
    throw new ApiError(404, "Workspace not found");
  }

  return workspace;
};
