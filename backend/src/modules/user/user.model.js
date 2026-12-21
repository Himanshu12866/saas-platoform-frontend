import mongoose from "mongoose";

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 50,
    },

    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },

    passwordHash: {
      type: String,
      required: true,
      select: false,
    },

    // A deleted account is an anonymized historical author, never an active identity.
    deletedAt: {
      type: Date,
      default: null,
      select: false,
    },

    // Serializes account deletion against session/ownership/membership creation.
    mutationRevision: {
      type: Number,
      default: 0,
      min: 0,
      select: false,
    },

    avatar: {
      type: String,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

const User = mongoose.model("User", userSchema);

export default User;
