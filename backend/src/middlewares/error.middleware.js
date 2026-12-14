import { ZodError } from "zod";
import { env } from "../config/env.js";

export const errorHandler = (err, req, res, next) => {
  if (res.headersSent) {
    return next(err);
  }

  let statusCode = err.statusCode || err.status || 500;
  let message = err.message || "Internal server error";
  let errors;

  if (err instanceof ZodError) {
    statusCode = 400;
    message = "Validation failed";

    errors = err.issues.map((issue) => ({
      field: issue.path.join("."),
      message: issue.message,
    }));
  }

  if (err.code === 11000) {
    statusCode = 409;
    message = "Resource already exists";
  }

  if (statusCode >= 500) {
    console.error(err);
    message = "Internal server error";
  }

  res.status(statusCode).json({
    success: false,
    message,
    ...(errors && { errors }),

    ...(env.nodeEnv === "development" && {
      stack: err.stack,
    }),
  });
};