import mongoose from "mongoose";
import { env } from "./env.js";

const connectDB = async () => {
  const connection = await mongoose.connect(env.mongoUri, {
    serverSelectionTimeoutMS: 10000,
  });

  console.log("MongoDB connected successfully");
  if (env.nodeEnv !== "production") {
    console.log(`Database: ${connection.connection.name}`);
  }
};

export const disconnectDB = async () => {
  await mongoose.disconnect();
  console.log("MongoDB disconnected");
};

export default connectDB;
