import asyncHandler from "../../../utils/asyncHandler.js";

import {
  getWorkspaceAnalytics,
} from "./analytics.service.js";

export const getAnalytics = asyncHandler(
  async (req, res) => {
    const data = await getWorkspaceAnalytics(
      req.workspace.id
    );

    res.status(200).json({
      success: true,
      data,
    });
  }
);