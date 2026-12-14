import mongoose from "mongoose";
import { env } from "./env.js";

const connectDB = async () => {
  const connection = await mongoose.connect(env.mongoUri, {
    serverSelectionTimeoutMS: 10000,
  });

  console.log("MongoDB connected successfully");
  console.log(`Database: ${connection.connection.name}`);
};

export default connectDB;