import mongoose from "mongoose";
import User from "./user.model.js";
import ApiError from "../../utils/ApiError.js";

// Use a real user-document write in the SAME transaction as a new
// session, owned workspace, membership or invitation. Account deletion
// writes this same document, so those operations cannot create records
// for a deleted account based on an old transaction snapshot.
export const lockActiveUserForWrite = async (
  userId,
  session,
  { includePasswordHash = false } = {}
) => {
  if (!session?.inTransaction()) {
    throw new Error("User write guard requires an active transaction");
  }

  if (!mongoose.isObjectIdOrHexString(userId)) {
    throw new ApiError(401, "Invalid user");
  }

  const query = User.findOneAndUpdate(
    { _id: userId, deletedAt: null },
    { $inc: { mutationRevision: 1 } },
    { new: true, session, timestamps: false }
  );

  if (includePasswordHash) query.select("+passwordHash");

  const user = await query.lean();

  if (!user) {
    throw new ApiError(401, "Account is no longer active");
  }

  return user;
};
