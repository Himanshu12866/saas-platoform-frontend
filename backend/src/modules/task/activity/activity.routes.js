import express from "express";

import {
  getAll,
} from "./activity.controller.js";

const router = express.Router({
  mergeParams: true,
});

router.get("/", getAll);

export default router;